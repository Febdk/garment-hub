const { db } = require("../db/pool");

async function listOpen(executor = db) {
  const [rows] = await executor.query(
    `SELECT q.*,
            po.po_number,
            po.buyer,
            po.style_code,
            po.status AS po_status,
            po.ex_fty_date,
            po.revised_ex_fty_date
     FROM qty_verification_requests q
     INNER JOIN purchase_orders po ON po.id = q.po_id
     WHERE q.status IN ('pending_admin', 'updated_by_admin')
     ORDER BY FIELD(q.status, 'pending_admin', 'updated_by_admin'), q.created_at DESC`,
  );
  return rows;
}

async function findPO(poId, executor = db) {
  const [rows] = await executor.query(
    "SELECT id, po_number FROM purchase_orders WHERE id = ?",
    [poId],
  );
  return rows[0] || null;
}

async function findColorForPO(colorId, poId, executor = db) {
  const [rows] = await executor.query(
    "SELECT id, color_code, total_qty, carton_qty FROM po_colors WHERE id = ? AND po_id = ?",
    [colorId, poId],
  );
  return rows[0] || null;
}

async function sumColorsForPO(poId, executor = db) {
  const [rows] = await executor.query(
    "SELECT COALESCE(SUM(total_qty), 0) AS target_sum, COALESCE(SUM(carton_qty), 0) AS phys_sum FROM po_colors WHERE po_id = ?",
    [poId],
  );
  return {
    targetSum: Number(rows[0] && rows[0].target_sum) || 0,
    physicalSum: Number(rows[0] && rows[0].phys_sum) || 0,
  };
}

async function findPendingByColor(poId, colorCode, executor = db) {
  const [rows] = await executor.query(
    `SELECT id FROM qty_verification_requests
     WHERE po_id = ? AND COALESCE(color_code, '') = COALESCE(?, '') AND status = 'pending_admin'
     LIMIT 1`,
    [poId, colorCode],
  );
  return rows[0] || null;
}

async function updateSnapshot(id, data, executor = db) {
  await executor.query(
    `UPDATE qty_verification_requests
     SET request_note = ?, physical_qty_snapshot = ?, target_qty_before = ?, requested_by = ?, created_at = NOW()
     WHERE id = ?`,
    [
      data.note,
      data.physicalSnap,
      data.targetBefore,
      data.actorName,
      id,
    ],
  );
}

async function insertRequest(data, executor = db) {
  const [result] = await executor.query(
    `INSERT INTO qty_verification_requests
     (po_id, color_id, color_code, status, requested_by, request_note, physical_qty_snapshot, target_qty_before)
     VALUES (?, ?, ?, 'pending_admin', ?, ?, ?, ?)`,
    [
      data.po_id,
      data.color_id,
      data.color_code,
      data.actorName,
      data.note,
      data.physicalSnap,
      data.targetBefore,
    ],
  );
  return result;
}

async function findWithPo(id, executor = db) {
  const [rows] = await executor.query(
    `SELECT q.*, po.po_number FROM qty_verification_requests q
     INNER JOIN purchase_orders po ON po.id = q.po_id
     WHERE q.id = ?`,
    [id],
  );
  return rows[0] || null;
}

async function resolve(id, data, executor = db) {
  await executor.query(
    `UPDATE qty_verification_requests
     SET status = 'updated_by_admin',
         target_qty_after = COALESCE(?, target_qty_before),
         resolved_by = ?,
         resolution_note = ?,
         resolved_at = NOW()
     WHERE id = ?`,
    [data.targetQtyAfter, data.actorName, data.note, id],
  );
}

async function acknowledge(id, actorName, executor = db) {
  await executor.query(
    `UPDATE qty_verification_requests
     SET status = 'acknowledged',
         acknowledged_by = ?,
         acknowledged_at = NOW()
     WHERE id = ?`,
    [actorName, id],
  );
}

async function listPendingForPO(poId, executor = db) {
  const [rows] = await executor.query(
    `SELECT id, color_code, target_qty_before FROM qty_verification_requests
     WHERE po_id = ? AND status = 'pending_admin'`,
    [poId],
  );
  return rows;
}

async function resolvePendingFromEdit(id, data, executor = db) {
  await executor.query(
    `UPDATE qty_verification_requests
     SET status = 'updated_by_admin',
         target_qty_after = ?,
         resolved_by = ?,
         resolution_note = COALESCE(resolution_note, 'Qty target diperbarui/dikonfirmasi Admin'),
         resolved_at = NOW()
     WHERE id = ?`,
    [data.newTarget, data.actorName, id],
  );
}

async function findUpdatedAlert(poId, colorKey, executor = db) {
  const [rows] = await executor.query(
    `SELECT id FROM qty_verification_requests
     WHERE po_id = ? AND LOWER(COALESCE(color_code, '')) = ? AND status = 'updated_by_admin'
     LIMIT 1`,
    [poId, colorKey],
  );
  return rows[0] || null;
}

async function updateAdminAlert(id, data, executor = db) {
  await executor.query(
    `UPDATE qty_verification_requests
     SET target_qty_after = ?,
         resolved_by = ?,
         resolution_note = 'Admin merevisi qty target final',
         resolved_at = NOW()
     WHERE id = ?`,
    [data.nextQty, data.actorName, id],
  );
}

async function insertAdminAlert(data, executor = db) {
  await executor.query(
    `INSERT INTO qty_verification_requests
     (po_id, color_code, status, requested_by, request_note, physical_qty_snapshot, target_qty_before, target_qty_after, resolved_by, resolution_note, resolved_at)
     VALUES (?, ?, 'updated_by_admin', ?, ?, ?, ?, ?, ?, ?, NOW())`,
    [
      data.poId,
      data.code,
      data.actorName,
      "Revisi qty target oleh Admin",
      data.prevCarton,
      data.prevQty,
      data.nextQty,
      data.actorName,
      "Admin merevisi qty target final",
    ],
  );
}

module.exports = {
  listOpen,
  findPO,
  findColorForPO,
  sumColorsForPO,
  findPendingByColor,
  updateSnapshot,
  insertRequest,
  findWithPo,
  resolve,
  acknowledge,
  listPendingForPO,
  resolvePendingFromEdit,
  findUpdatedAlert,
  updateAdminAlert,
  insertAdminAlert,
};