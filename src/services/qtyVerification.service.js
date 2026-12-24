const HttpError = require("../errors/HttpError");
const qtyRepository = require("../repositories/qtyVerificationRepository");
const auditService = require("./audit.service");
const { actorName } = require("../utils/helpers");

async function listOpen() {
  return qtyRepository.listOpen();
}

async function requestVerification({ po_id, color_id, note }, user) {
  const po = await qtyRepository.findPO(po_id);
  if (!po) throw HttpError.notFound("PO tidak ditemukan.");

  let colorCode = null;
  let targetBefore = 0;
  let physicalSnap = 0;

  if (color_id) {
    const color = await qtyRepository.findColorForPO(color_id, po_id);
    if (!color) {
      throw HttpError.badRequest("Warna yang dipilih tidak ditemukan pada PO ini.");
    }
    colorCode = color.color_code;
    targetBefore = Number(color.total_qty) || 0;
    physicalSnap = Number(color.carton_qty) || 0;
  } else {
    const sums = await qtyRepository.sumColorsForPO(po_id);
    targetBefore = sums.targetSum;
    physicalSnap = sums.physicalSum;
  }

  const actor = actorName(user);
  const cleanNote = note || "Mohon verifikasi qty target final untuk PO ini";

  const existingPending = await qtyRepository.findPendingByColor(po_id, colorCode);
  if (existingPending) {
    await qtyRepository.updateSnapshot(existingPending.id, {
      note: cleanNote,
      physicalSnap,
      targetBefore,
      actorName: actor,
    });
    await auditService.recordLog(
      user.username,
      "REQUEST_QTY_VERIFY",
      `Memperbarui permintaan verifikasi qty PO #${po.po_number}${colorCode ? ` (Col ${colorCode})` : ""}`,
    );
    return {
      id: existingPending.id,
      message: "Permintaan verifikasi qty sudah diperbarui untuk Admin.",
    };
  }

  const result = await qtyRepository.insertRequest({
    po_id,
    color_id: color_id || null,
    color_code: colorCode,
    actorName: actor,
    note: cleanNote,
    physicalSnap,
    targetBefore,
  });

  await auditService.recordLog(
    user.username,
    "REQUEST_QTY_VERIFY",
    `Minta verifikasi qty PO #${po.po_number}${colorCode ? ` (Col ${colorCode})` : ""} — Target: ${targetBefore}, Fisik: ${physicalSnap}`,
  );

  return {
    id: result.insertId,
    message: `Permintaan verifikasi qty PO ${po.po_number} berhasil dikirim ke Admin.`,
  };
}

async function resolveVerification(id, { resolution_note, target_qty_after }, user) {
  const reqRow = await qtyRepository.findWithPo(id);
  if (!reqRow) throw HttpError.notFound("Permintaan tidak ditemukan.");

  const actor = actorName(user);
  await qtyRepository.resolve(id, {
    targetQtyAfter: target_qty_after,
    actorName: actor,
    note: resolution_note || "Qty target sudah diverifikasi Admin",
  });

  await auditService.recordLog(
    user.username,
    "RESOLVE_QTY_VERIFY",
    `Verifikasi qty PO #${reqRow.po_number}${reqRow.color_code ? ` (Col ${reqRow.color_code})` : ""} selesai ditinjau Admin`,
  );

  return {
    message: "Verifikasi qty selesai dan diteruskan ke Helper untuk konfirmasi.",
  };
}

async function acknowledgeVerification(id, user) {
  const reqRow = await qtyRepository.findWithPo(id);
  if (!reqRow) throw HttpError.notFound("Notifikasi tidak ditemukan.");

  const actor = actorName(user);
  await qtyRepository.acknowledge(id, actor);
  await auditService.recordLog(
    user.username,
    "ACK_QTY_VERIFY",
    `Helper mengkonfirmasi perubahan qty PO #${reqRow.po_number}${reqRow.color_code ? ` (Col ${reqRow.color_code})` : ""}`,
  );

  return { message: "Perubahan qty telah dikonfirmasi sudah dicek." };
}

module.exports = {
  listOpen,
  requestVerification,
  resolveVerification,
  acknowledgeVerification,
};