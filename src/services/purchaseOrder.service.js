const { db } = require("../db/pool");
const HttpError = require("../errors/HttpError");
const purchaseOrderRepository = require("../repositories/purchaseOrderRepository");
const buyerRepository = require("../repositories/buyerRepository");
const qtyVerificationRepository = require("../repositories/qtyVerificationRepository");
const auditService = require("./audit.service");
const {
  actorName,
  clean,
  normalizeText,
  toNonNegativeInteger,
} = require("../utils/helpers");

async function withTransaction(work) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    conn.release();
  }
}

async function getAllPOs() {
  return purchaseOrderRepository.listAllWithColors();
}

async function getStats() {
  return purchaseOrderRepository.getStats();
}

async function resolveLogo(buyerLogo, buyer, executor = db) {
  if (buyerLogo) return buyerLogo;
  return buyerRepository.findLogoByName(buyer, executor);
}

async function createPO(payload, user) {
  const logoUrl = await resolveLogo(payload.buyer_logo, payload.buyer);
  const colors = payload.colors || [];

  const poId = await withTransaction(async (conn) => {
    const result = await purchaseOrderRepository.createHeader(
      {
        buyer: payload.buyer,
        po_number: payload.po_number,
        style_code: payload.style_code,
        ex_fty_date: payload.ex_fty_date,
        buyer_logo: logoUrl,
      },
      conn,
    );
    const insertedId = result.insertId;
    await purchaseOrderRepository.insertColors(insertedId, colors, conn);
    return insertedId;
  });

  if (colors.length > 0) {
    await auditService.recordLog(
      user.username,
      "CREATE_PO",
      `Membuat PO #${payload.po_number} (Buyer: ${payload.buyer}, Style: ${payload.style_code})`,
    );
    return {
      message: "PO & Breakdown Warna Berhasil Disimpan!",
      id: poId,
    };
  }

  await auditService.recordLog(
    user.username,
    "CREATE_PO",
    `Membuat PO #${payload.po_number} tanpa warna`,
  );
  return { message: "PO Berhasil Disimpan tanpa warna!", id: poId };
}

function normalizeBulkColors(rawColors) {
  if (!Array.isArray(rawColors)) return [];
  return rawColors
    .filter((color) => color && clean(color.color_code))
    .map((color) => ({
      color_code: clean(color.color_code),
      total_qty: toNonNegativeInteger(color.total_qty, 0),
      carton_qty: toNonNegativeInteger(color.carton_qty, 0),
      rack_location: normalizeText(color.rack_location),
      helper_name: normalizeText(color.helper_name),
    }));
}

async function bulkCreatePO(rows, user) {
  const incomingNumbers = [
    ...new Set(rows.map((row) => clean(row && row.po_number)).filter(Boolean)),
  ];
  const existingNumbers = await purchaseOrderRepository.findIdsByNumbers(
    incomingNumbers,
  );
  const existingSet = new Set(existingNumbers);
  const seenInBatch = new Set();
  const success = [];
  const skipped = [];

  const conn = await db.getConnection();
  try {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i] || {};
      const rowNum = i + 2;
      const buyer = clean(row.buyer);
      const poNumber = clean(row.po_number);
      const styleCode = clean(row.style_code);
      const exFtyDate = clean(row.ex_fty_date);

      if (!buyer || !poNumber || !styleCode || !exFtyDate) {
        skipped.push({
          row: rowNum,
          po_number: poNumber || "(kosong)",
          reason:
            "Field wajib ada yang kosong (buyer/po_number/style_code/ex_fty_date)",
        });
        continue;
      }
      if (existingSet.has(poNumber)) {
        skipped.push({
          row: rowNum,
          po_number: poNumber,
          reason: "PO Number sudah ada di database",
        });
        continue;
      }
      if (seenInBatch.has(poNumber)) {
        skipped.push({
          row: rowNum,
          po_number: poNumber,
          reason: "PO Number duplikat di dalam file yang sama",
        });
        continue;
      }
      seenInBatch.add(poNumber);

      try {
        const logoUrl = await resolveLogo(clean(row.buyer_logo), buyer, conn);
        const colors = normalizeBulkColors(row.colors);

        await conn.beginTransaction();
        const result = await purchaseOrderRepository.createHeader(
          {
            buyer,
            po_number: poNumber,
            style_code: styleCode,
            ex_fty_date: exFtyDate,
            buyer_logo: logoUrl,
          },
          conn,
        );
        const poId = result.insertId;
        await purchaseOrderRepository.insertColors(poId, colors, conn);
        await conn.commit();

        success.push({ row: rowNum, po_number: poNumber, id: poId });
      } catch (rowErr) {
        await conn.rollback().catch(() => {});
        console.error(
          `[POST /api/po/bulk] Gagal insert baris ${rowNum} (${poNumber}):`,
          rowErr,
        );
        skipped.push({
          row: rowNum,
          po_number: poNumber,
          reason: "Gagal disimpan ke database — cek log server",
        });
      }
    }
  } finally {
    conn.release();
  }

  if (success.length > 0) {
    await auditService.recordLog(
      user.username,
      "BULK_CREATE_PO",
      `Bulk import: ${success.length} PO berhasil, ${skipped.length} dilewati.`,
    );
  }

  return {
    message: `${success.length} PO berhasil diimpor, ${skipped.length} dilewati.`,
    success_count: success.length,
    skipped_count: skipped.length,
    skipped,
  };
}

async function syncColors(conn, poId, oldColors, incomingColors) {
  const oldById = new Map(oldColors.map((color) => [String(color.id), color]));
  const oldByCode = new Map(
    oldColors.map((color) => [
      normalizeText(color.color_code).toLowerCase(),
      color,
    ]),
  );
  const usedOldIds = new Set();

  for (const color of incomingColors) {
    let existing = null;
    if (color.id && oldById.has(String(color.id))) {
      existing = oldById.get(String(color.id));
    } else {
      const byCode = oldByCode.get(color.color_code.toLowerCase());
      if (byCode && !usedOldIds.has(String(byCode.id))) existing = byCode;
    }

    if (existing && !usedOldIds.has(String(existing.id))) {
      await purchaseOrderRepository.updateColor(existing.id, poId, color, conn);
      usedOldIds.add(String(existing.id));
    } else {
      const result = await purchaseOrderRepository.insertColor(poId, color, conn);
      usedOldIds.add(String(result.insertId));
    }
  }

  for (const oldColor of oldColors) {
    if (!usedOldIds.has(String(oldColor.id))) {
      await purchaseOrderRepository.deleteColor(oldColor.id, poId, conn);
    }
  }
}

async function syncVerificationQueue(conn, poId, oldColors, colors, actor) {
  const newColorMap = new Map(
    colors.map((color) => [
      normalizeText(color.color_code).toLowerCase(),
      Number(color.total_qty) || 0,
    ]),
  );
  const oldColorMap = new Map(
    oldColors.map((color) => [
      normalizeText(color.color_code).toLowerCase(),
      {
        qty: Number(color.total_qty) || 0,
        carton: Number(color.carton_qty) || 0,
      },
    ]),
  );
  const totalNewQty = colors.reduce(
    (sum, color) => sum + (Number(color.total_qty) || 0),
    0,
  );

  const pendingRequests =
    await qtyVerificationRepository.listPendingForPO(poId, conn);
  const resolvedColorKeys = new Set();

  for (const pending of pendingRequests) {
    const key = normalizeText(pending.color_code).toLowerCase();
    const newTarget =
      key && newColorMap.has(key) ? newColorMap.get(key) : totalNewQty;
    if (key) resolvedColorKeys.add(key);

    await qtyVerificationRepository.resolvePendingFromEdit(
      pending.id,
      { newTarget, actorName: actor },
      conn,
    );
  }

  for (const color of colors) {
    const code = normalizeText(color.color_code);
    const key = code.toLowerCase();
    if (!key || resolvedColorKeys.has(key)) continue;

    const previous = oldColorMap.get(key);
    const nextQty = Number(color.total_qty) || 0;
    if (previous && previous.qty !== nextQty) {
      const existingAlert = await qtyVerificationRepository.findUpdatedAlert(
        poId,
        key,
        conn,
      );
      if (existingAlert) {
        await qtyVerificationRepository.updateAdminAlert(
          existingAlert.id,
          { nextQty, actorName: actor },
          conn,
        );
      } else {
        await qtyVerificationRepository.insertAdminAlert(
          {
            poId,
            code,
            actorName: actor,
            prevCarton: previous.carton,
            prevQty: previous.qty,
            nextQty,
          },
          conn,
        );
      }
    }
  }
}

async function editPO(id, payload, user) {
  const actor = actorName(user);

  await withTransaction(async (conn) => {
    const existing = await purchaseOrderRepository.findById(id, conn, {
      forUpdate: true,
    });
    if (!existing) throw HttpError.notFound("PO tidak ditemukan.");

    const oldColors = await purchaseOrderRepository.getColors(id, conn, {
      forUpdate: true,
    });

    await purchaseOrderRepository.updateHeader(
      id,
      {
        ...payload,
        status: payload.status || "Pending",
      },
      actor,
      conn,
    );

    if (payload.colors !== undefined) {
      await syncColors(conn, id, oldColors, payload.colors);
      await syncVerificationQueue(conn, id, oldColors, payload.colors, actor);
    }
  });

  await auditService.recordLog(
    user.username,
    "UPDATE_PO",
    `Memperbarui PO #${payload.po_number} ID #${id}`,
  );
  return { message: "Data PO Berhasil Diperbarui!" };
}

async function updateStatus(id, payload, user) {
  const currentPO = await purchaseOrderRepository.findById(id);
  if (!currentPO) throw HttpError.notFound("PO tidak ditemukan.");

  const userRole = String((user && user.role) || "").toLowerCase();
  if (userRole !== "admin") {
    if (
      payload.status !== "Shipped / Exported" ||
      currentPO.status !== "Ready to Ship"
    ) {
      throw HttpError.forbidden(
        "Helper hanya dapat konfirmasi Done Shipment pada PO berstatus Ready to Ship.",
      );
    }
  }

  await purchaseOrderRepository.updateStatus(
    id,
    payload,
    actorName(user),
  );

  const logAction =
    payload.status === "Shipped / Exported" &&
    currentPO.status === "Ready to Ship"
      ? "DONE_SHIPMENT"
      : "UPDATE_STATUS";

  await auditService.recordLog(
    user.username,
    logAction,
    payload.status === "Shipped / Exported"
      ? `Konfirmasi Done Shipment PO #${currentPO.po_number} (ID #${id}) -> Shipped`
      : `Update status PO ID #${id} -> ${payload.status}`,
  );

  return {
    message:
      payload.status === "Shipped / Exported"
        ? "Done Shipment berhasil dikonfirmasi! PO masuk ke data Shipped."
        : "Status Milestone & Detail Inspeksi Berhasil Diupdate!",
  };
}

async function updateColorPlacement(payload, user) {
  if (
    payload.carton_qty !== null &&
    (!Number.isFinite(payload.carton_qty) || payload.carton_qty < 0)
  ) {
    throw HttpError.badRequest("Qty fisik karton tidak valid.");
  }
  const cartonQty =
    payload.carton_qty === null ? null : Math.trunc(payload.carton_qty);

  const existingColor = await purchaseOrderRepository.getColorById(
    payload.color_id,
  );
  if (!existingColor) {
    throw HttpError.notFound("Data warna tidak ditemukan.");
  }

  await purchaseOrderRepository.updateColorPlacement(payload.color_id, {
    carton_qty: cartonQty,
    rack_location: payload.rack_location,
    helper_name: payload.helper_name,
  });

  const updatedColor = await purchaseOrderRepository.getColorById(
    payload.color_id,
  );

  await auditService.recordLog(
    user.username,
    "RACK_PLACEMENT",
    `Update rak warna ID #${payload.color_id} -> ${updatedColor.rack_location} (${updatedColor.carton_qty} Karton)`,
  );

  return { message: "Posisi Rak Warna Berhasil Diupdate!" };
}

async function deletePO(id, user) {
  const result = await purchaseOrderRepository.deletePO(id);
  if (result.affectedRows === 0) {
    throw HttpError.notFound("PO tidak ditemukan.");
  }
  await auditService.recordLog(
    user.username,
    "DELETE_PO",
    `Menghapus PO ID #${id}`,
  );
  return { message: "PO Berhasil Dihapus!" };
}

function summarizePOs(rows) {
  const summary = rows
    .slice(0, 10)
    .map((row) => row.po_number)
    .join(", ");
  const extra =
    rows.length > 10 ? ` (+${rows.length - 10} lainnya)` : "";
  return `${summary}${extra}`;
}

async function bulkUpdateStatus(ids, status, user) {
  const existingRows = await withTransaction(async (conn) => {
    const rows = await purchaseOrderRepository.findByIdsForUpdate(ids, conn);
    if (rows.length === 0) throw HttpError.notFound("PO tidak ditemukan.");
    const targetIds = rows.map((row) => row.id);
    await purchaseOrderRepository.bulkSetStatus(
      targetIds,
      status,
      actorName(user),
      conn,
    );
    return rows;
  });

  const poSummary = summarizePOs(existingRows);
  await auditService.recordLog(
    user.username,
    "BULK_UPDATE_STATUS",
    `Ubah status massal ${existingRows.length} PO -> ${status} (${poSummary})`,
  );

  return {
    success: true,
    updated: existingRows.length,
    message: `${existingRows.length} PO berhasil diubah menjadi ${status}.`,
  };
}

async function bulkDeletePOs(ids, user) {
  const existingRows = await withTransaction(async (conn) => {
    const rows = await purchaseOrderRepository.findByIdsForUpdate(ids, conn);
    if (rows.length === 0) throw HttpError.notFound("PO tidak ditemukan.");
    const targetIds = rows.map((row) => row.id);
    await purchaseOrderRepository.deleteByIds(targetIds, conn);
    return rows;
  });

  const poSummary = summarizePOs(existingRows);
  await auditService.recordLog(
    user.username,
    "BULK_DELETE_PO",
    `Hapus massal ${existingRows.length} PO (${poSummary})`,
  );

  return {
    success: true,
    deleted: existingRows.length,
    message: `${existingRows.length} PO berhasil dihapus permanen.`,
  };
}

module.exports = {
  getAllPOs,
  getStats,
  createPO,
  bulkCreatePO,
  editPO,
  updateStatus,
  updateColorPlacement,
  deletePO,
  bulkUpdateStatus,
  bulkDeletePOs,
  syncColors,
};