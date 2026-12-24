const { db } = require("../db/pool");
const HttpError = require("../errors/HttpError");
const cartonRepository = require("../repositories/cartonRepository");
const auditService = require("./audit.service");
const { actorName, clean } = require("../utils/helpers");

async function applyMovementEffect(conn, mv, direction, qty) {
  const delta = Number(qty) * direction;
  if (!delta) return;

  const isTransferCorrection =
    mv.reason === "Koreksi Pindah PO" || mv.reason === "Koreksi Pindah Warna";
  const isSamePoCorrection = mv.reason === "Koreksi Pindah Warna";

  if (isSamePoCorrection) {
    if (mv.color_id) {
      await conn.query(
        mv.type === "OUT"
          ? "UPDATE po_colors SET carton_qty = GREATEST(0, carton_qty - ?) WHERE id = ?"
          : "UPDATE po_colors SET carton_qty = GREATEST(0, carton_qty + ?) WHERE id = ?",
        [delta, mv.color_id],
      );
    }
    return;
  }

  if (isTransferCorrection && mv.type === "OUT") {
    await conn.query(
      "UPDATE purchase_orders SET qty_in = GREATEST(0, qty_in - ?) WHERE id = ?",
      [delta, mv.po_id],
    );
    if (mv.color_id) {
      await conn.query(
        "UPDATE po_colors SET carton_qty = GREATEST(0, carton_qty - ?) WHERE id = ?",
        [delta, mv.color_id],
      );
    }
    return;
  }

  if (isTransferCorrection && mv.type === "IN") {
    await conn.query(
      "UPDATE purchase_orders SET qty_in = GREATEST(0, qty_in + ?) WHERE id = ?",
      [delta, mv.po_id],
    );
    if (mv.color_id) {
      await conn.query(
        "UPDATE po_colors SET carton_qty = GREATEST(0, carton_qty + ?) WHERE id = ?",
        [delta, mv.color_id],
      );
    }
    return;
  }

  if (mv.type === "IN") {
    await conn.query(
      "UPDATE purchase_orders SET qty_in = GREATEST(0, qty_in + ?) WHERE id = ?",
      [delta, mv.po_id],
    );
    if (mv.color_id) {
      await conn.query(
        "UPDATE po_colors SET carton_qty = GREATEST(0, carton_qty + ?) WHERE id = ?",
        [delta, mv.color_id],
      );
    }
    return;
  }

  await conn.query(
    "UPDATE purchase_orders SET qty_out = GREATEST(0, qty_out + ?) WHERE id = ?",
    [delta, mv.po_id],
  );
  if (mv.color_id) {
    await conn.query(
      "UPDATE po_colors SET carton_qty = GREATEST(0, carton_qty - ?) WHERE id = ?",
      [delta, mv.color_id],
    );
  }
}

async function recordIn(payload, user) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const po = await cartonRepository.findPOForUpdate(payload.po_id, conn);
    if (!po) throw HttpError.notFound("PO tidak ditemukan.");

    let colorCode = null;
    if (payload.color_id) {
      const color = await cartonRepository.findColorForUpdate(
        payload.color_id,
        payload.po_id,
        conn,
      );
      if (!color) {
        throw HttpError.badRequest(
          "Warna (color) yang dipilih tidak milik PO ini. Periksa kembali.",
        );
      }
      colorCode = color.color_code;
    }

    await cartonRepository.incrementQtyIn(payload.po_id, payload.quantity, conn);
    if (payload.color_id) {
      await cartonRepository.incrementColorCarton(
        payload.color_id,
        payload.quantity,
        conn,
      );
    }

    await cartonRepository.insertMovement(
      {
        po_id: payload.po_id,
        type: "IN",
        quantity: payload.quantity,
        reason: "Karton Masuk",
        notes: payload.notes || "",
        recorded_by: user.id,
        color_id: payload.color_id || null,
      },
      conn,
    );

    await conn.commit();

    await auditService.recordLog(
      user.username,
      "CARTON_IN",
      `Mencatat ${payload.quantity} karton masuk untuk PO ID #${payload.po_id}${payload.color_id ? ` (Color ID #${payload.color_id})` : ""}`,
    );

    return {
      success: true,
      message: `${payload.quantity} karton masuk ${colorCode ? `(COL ${colorCode}) ` : ""}berhasil dicatat.`,
    };
  } catch (err) {
    await conn.rollback().catch(() => {});
    if (err instanceof HttpError) throw err;
    console.error("Error carton in:", err);
    throw new HttpError(
      500,
      "Gagal mencatat karton masuk. Data tidak tersimpan.",
    );
  } finally {
    conn.release();
  }
}

async function recordOut(payload, user) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const po = await cartonRepository.findPOForUpdate(payload.po_id, conn);
    if (!po) throw HttpError.notFound("PO tidak ditemukan.");

    let colorCode = null;
    if (payload.color_id) {
      const color = await cartonRepository.findColorForUpdate(
        payload.color_id,
        payload.po_id,
        conn,
      );
      if (!color) {
        throw HttpError.badRequest(
          "Warna (color) yang dipilih tidak milik PO ini. Periksa kembali.",
        );
      }
      const physicalStock = Number(color.carton_qty) || 0;
      if (physicalStock < payload.quantity) {
        throw HttpError.badRequest(
          `Fisik warna ${color.color_code} hanya ${physicalStock} karton, tidak cukup untuk keluar ${payload.quantity} karton.`,
        );
      }
      colorCode = color.color_code;
    }

    await cartonRepository.incrementQtyOut(payload.po_id, payload.quantity, conn);
    if (payload.color_id) {
      await cartonRepository.decrementColorCarton(
        payload.color_id,
        payload.quantity,
        conn,
      );
    }

    await cartonRepository.insertMovement(
      {
        po_id: payload.po_id,
        type: "OUT",
        quantity: payload.quantity,
        reason: payload.reason,
        notes: payload.notes || "",
        recorded_by: user.id,
        color_id: payload.color_id || null,
      },
      conn,
    );

    await conn.commit();

    await auditService.recordLog(
      user.username,
      "CARTON_OUT",
      `Mencatat ${payload.quantity} karton keluar ke Finishing PA3 untuk PO ID #${payload.po_id}${payload.color_id ? ` (Color ID #${payload.color_id})` : ""}`,
    );

    return {
      success: true,
      message: `${payload.quantity} karton keluar ${colorCode ? `(COL ${colorCode}) ` : ""}berhasil dicatat.`,
    };
  } catch (err) {
    await conn.rollback().catch(() => {});
    if (err instanceof HttpError) throw err;
    console.error("Error carton out:", err);
    throw new HttpError(
      500,
      "Gagal mencatat karton keluar. Data tidak tersimpan.",
    );
  } finally {
    conn.release();
  }
}

async function getMovements(poId) {
  return cartonRepository.listMovementsByPo(poId);
}

async function transferCartons(payload, user) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const colorRows = await cartonRepository.findTransferColorsForUpdate(
      payload.from_color_id,
      payload.to_color_id,
      conn,
    );
    const fromColor = colorRows.find(
      (color) => String(color.id) === String(payload.from_color_id),
    );
    const toColor = colorRows.find(
      (color) => String(color.id) === String(payload.to_color_id),
    );

    if (!fromColor || !toColor) {
      throw HttpError.notFound("Data warna tidak ditemukan.");
    }
    if (Number(fromColor.carton_qty) < payload.quantity) {
      throw HttpError.badRequest(
        `Fisik warna ${fromColor.color_code} hanya ${fromColor.carton_qty} karton, tidak cukup untuk dipindah ${payload.quantity}.`,
      );
    }

    await cartonRepository.decrementColorCarton(
      fromColor.id,
      payload.quantity,
      conn,
    );
    await cartonRepository.incrementColorCarton(
      toColor.id,
      payload.quantity,
      conn,
    );

    const isSamePO = String(fromColor.po_id) === String(toColor.po_id);
    if (!isSamePO) {
      await cartonRepository.decrementPOQuantityIn(
        fromColor.po_id,
        payload.quantity,
        conn,
      );
      await cartonRepository.incrementPOQuantityIn(
        toColor.po_id,
        payload.quantity,
        conn,
      );
    }

    const rack = clean(payload.rack_location) || fromColor.rack_location || "";
    if (rack && !toColor.rack_location) {
      await cartonRepository.setRackIfEmpty(toColor.id, rack, conn);
    }

    const movementReason = isSamePO
      ? "Koreksi Pindah Warna"
      : "Koreksi Pindah PO";
    const noteText =
      clean(payload.notes) ||
      (isSamePO
        ? `Pindah karton salah warna: ${fromColor.po_number} (COL ${fromColor.color_code}) -> COL ${toColor.color_code}`
        : `Pindah karton salah PO: ${fromColor.po_number} (COL ${fromColor.color_code}) -> ${toColor.po_number} (COL ${toColor.color_code})`);

    await cartonRepository.insertMovement(
      {
        po_id: fromColor.po_id,
        type: "OUT",
        quantity: payload.quantity,
        reason: movementReason,
        notes: noteText,
        recorded_by: user.id,
        color_id: fromColor.id,
      },
      conn,
    );
    await cartonRepository.insertMovement(
      {
        po_id: toColor.po_id,
        type: "IN",
        quantity: payload.quantity,
        reason: movementReason,
        notes: noteText,
        recorded_by: user.id,
        color_id: toColor.id,
      },
      conn,
    );

    await conn.commit();

    await auditService.recordLog(
      user.username,
      "CARTON_TRANSFER",
      isSamePO
        ? `Pindah ${payload.quantity} karton salah warna di ${fromColor.po_number}: COL ${fromColor.color_code} -> COL ${toColor.color_code}`
        : `Pindah ${payload.quantity} karton dari ${fromColor.po_number} COL ${fromColor.color_code} ke ${toColor.po_number} COL ${toColor.color_code}`,
    );

    return {
      success: true,
      message: isSamePO
        ? `${payload.quantity} karton dipindahkan ke warna COL ${toColor.color_code} pada PO ${fromColor.po_number} yang sama.`
        : `${payload.quantity} karton dipindahkan dari ${fromColor.po_number} (COL ${fromColor.color_code}) ke ${toColor.po_number} (COL ${toColor.color_code}).`,
    };
  } catch (err) {
    await conn.rollback().catch(() => {});
    if (err instanceof HttpError) throw err;
    console.error("Error transfer cartons:", err);
    throw new HttpError(500, "Terjadi kesalahan pada server. Silakan coba lagi.");
  } finally {
    conn.release();
  }
}

async function correctMovement(movementId, payload, user) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const movement = await cartonRepository.findMovementForUpdate(
      movementId,
      conn,
    );
    if (!movement) {
      throw HttpError.notFound("Catatan karton tidak ditemukan.");
    }
    if (movement.voided_at) {
      throw HttpError.badRequest(
        "Catatan ini sudah dibatalkan, tidak bisa dikoreksi.",
      );
    }

    const previousQty = Number(movement.quantity);
    const diff = payload.quantity - previousQty;
    if (diff !== 0) {
      await applyMovementEffect(conn, movement, 1, diff);
    }

    await cartonRepository.updateMovement(
      movementId,
      {
        quantity: payload.quantity,
        reason: payload.reason || movement.reason,
        notes: payload.notes !== undefined ? payload.notes : movement.notes,
      },
      conn,
    );

    await conn.commit();

    await auditService.recordLog(
      user.username,
      "CARTON_CORRECT",
      `Koreksi mutasi karton #${movementId} (${movement.type}) PO ID #${movement.po_id}: ${movement.quantity} -> ${payload.quantity} karton`,
    );

    return {
      success: true,
      message:
        `Catatan karton dikoreksi: ${movement.quantity} menjadi ${payload.quantity} karton.` +
        (movement.color_id
          ? ""
          : " Catatan ini tidak memiliki data warna, sesuaikan Fisik Rak lewat tombol Set Rak."),
    };
  } catch (err) {
    await conn.rollback().catch(() => {});
    if (err instanceof HttpError) throw err;
    console.error("Error correct carton movement:", err);
    throw new HttpError(500, "Terjadi kesalahan pada server. Silakan coba lagi.");
  } finally {
    conn.release();
  }
}

async function voidMovement(movementId, voidReason, user) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const movement = await cartonRepository.findMovementForUpdate(
      movementId,
      conn,
    );
    if (!movement) {
      throw HttpError.notFound("Catatan karton tidak ditemukan.");
    }
    if (movement.voided_at) {
      throw HttpError.badRequest(
        "Catatan karton ini sudah dibatalkan sebelumnya.",
      );
    }

    await applyMovementEffect(conn, movement, -1, movement.quantity);
    await cartonRepository.voidMovement(
      movementId,
      user.username,
      voidReason,
      conn,
    );

    await conn.commit();

    await auditService.recordLog(
      user.username,
      "CARTON_VOID",
      `Membatalkan mutasi karton #${movementId} (${movement.type} ${movement.quantity} ktn) PO ID #${movement.po_id}. Alasan: ${voidReason}`,
    );

    return {
      success: true,
      message:
        `Catatan ${movement.type} sebanyak ${movement.quantity} karton dibatalkan dan stok sistem dikembalikan.` +
        (movement.color_id
          ? ""
          : " Catatan ini tidak memiliki data warna, sesuaikan Fisik Rak lewat tombol Set Rak."),
    };
  } catch (err) {
    await conn.rollback().catch(() => {});
    if (err instanceof HttpError) throw err;
    console.error("Error void carton movement:", err);
    throw new HttpError(500, "Terjadi kesalahan pada server. Silakan coba lagi.");
  } finally {
    conn.release();
  }
}

async function getLedger(filters) {
  return cartonRepository.listLedger(filters);
}

module.exports = {
  recordIn,
  recordOut,
  getMovements,
  transferCartons,
  correctMovement,
  voidMovement,
  getLedger,
  applyMovementEffect,
};