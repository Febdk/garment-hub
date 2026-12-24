const { db } = require("../db/pool");

async function findPOForUpdate(poId, executor = db) {
  const [rows] = await executor.query(
    "SELECT id FROM purchase_orders WHERE id = ? FOR UPDATE",
    [poId],
  );
  return rows[0] || null;
}

async function findColorForUpdate(colorId, poId, executor = db) {
  const [rows] = await executor.query(
    "SELECT id, color_code, carton_qty FROM po_colors WHERE id = ? AND po_id = ? FOR UPDATE",
    [colorId, poId],
  );
  return rows[0] || null;
}

async function incrementQtyIn(poId, qty, executor = db) {
  await executor.query(
    "UPDATE purchase_orders SET qty_in = qty_in + ? WHERE id = ?",
    [qty, poId],
  );
}

async function incrementQtyOut(poId, qty, executor = db) {
  await executor.query(
    "UPDATE purchase_orders SET qty_out = qty_out + ? WHERE id = ?",
    [qty, poId],
  );
}

async function incrementColorCarton(colorId, qty, executor = db) {
  await executor.query(
    "UPDATE po_colors SET carton_qty = carton_qty + ? WHERE id = ?",
    [qty, colorId],
  );
}

async function decrementColorCarton(colorId, qty, executor = db) {
  await executor.query(
    "UPDATE po_colors SET carton_qty = GREATEST(0, carton_qty - ?) WHERE id = ?",
    [qty, colorId],
  );
}

async function insertMovement(data, executor = db) {
  await executor.query(
    "INSERT INTO carton_movements (po_id, type, quantity, reason, notes, recorded_by, color_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [
      data.po_id,
      data.type,
      data.quantity,
      data.reason,
      data.notes || "",
      data.recorded_by || null,
      data.color_id || null,
    ],
  );
}

async function listMovementsByPo(poId, executor = db) {
  const [rows] = await executor.query(
    `SELECT c.*, u.username as recorded_by_name, pc.color_code
     FROM carton_movements c
     LEFT JOIN users u ON c.recorded_by = u.id
     LEFT JOIN po_colors pc ON pc.id = c.color_id
     WHERE c.po_id = ?
     ORDER BY c.id DESC`,
    [poId],
  );
  return rows;
}

async function findMovementForUpdate(id, executor = db) {
  const [rows] = await executor.query(
    "SELECT * FROM carton_movements WHERE id = ? FOR UPDATE",
    [id],
  );
  return rows[0] || null;
}

async function updateMovement(id, data, executor = db) {
  await executor.query(
    "UPDATE carton_movements SET quantity = ?, reason = ?, notes = ? WHERE id = ?",
    [data.quantity, data.reason, data.notes, id],
  );
}

async function voidMovement(id, actorName, reason, executor = db) {
  await executor.query(
    "UPDATE carton_movements SET voided_at = NOW(), voided_by = ?, void_reason = ? WHERE id = ?",
    [actorName, reason, id],
  );
}

async function findTransferColorsForUpdate(fromColorId, toColorId, executor = db) {
  const [rows] = await executor.query(
    `SELECT pc.id, pc.po_id, pc.color_code, pc.carton_qty, pc.rack_location,
            po.po_number
     FROM po_colors pc
     INNER JOIN purchase_orders po ON po.id = pc.po_id
     WHERE pc.id IN (?, ?) FOR UPDATE`,
    [fromColorId, toColorId],
  );
  return rows;
}

async function decrementPOQuantityIn(poId, qty, executor = db) {
  await executor.query(
    "UPDATE purchase_orders SET qty_in = GREATEST(0, qty_in - ?) WHERE id = ?",
    [qty, poId],
  );
}

async function incrementPOQuantityIn(poId, qty, executor = db) {
  await executor.query(
    "UPDATE purchase_orders SET qty_in = qty_in + ? WHERE id = ?",
    [qty, poId],
  );
}

async function setRackIfEmpty(colorId, rack, executor = db) {
  await executor.query("UPDATE po_colors SET rack_location = ? WHERE id = ?", [
    rack,
    colorId,
  ]);
}

async function adjustPurchaseOrderQtyIn(poId, delta, executor = db) {
  await executor.query(
    "UPDATE purchase_orders SET qty_in = GREATEST(0, qty_in + ?) WHERE id = ?",
    [delta, poId],
  );
}

async function adjustPurchaseOrderQtyOut(poId, delta, executor = db) {
  await executor.query(
    "UPDATE purchase_orders SET qty_out = GREATEST(0, qty_out + ?) WHERE id = ?",
    [delta, poId],
  );
}

async function adjustColorCartonAdd(colorId, delta, executor = db) {
  await executor.query(
    "UPDATE po_colors SET carton_qty = GREATEST(0, carton_qty + ?) WHERE id = ?",
    [delta, colorId],
  );
}

async function adjustColorCartonSubtract(colorId, delta, executor = db) {
  await executor.query(
    "UPDATE po_colors SET carton_qty = GREATEST(0, carton_qty - ?) WHERE id = ?",
    [delta, colorId],
  );
}

async function listLedger(filters = {}, executor = db) {
  const where = [];
  const params = [];

  if (filters.from) {
    where.push("DATE(c.recorded_at) >= ?");
    params.push(filters.from);
  }
  if (filters.to) {
    where.push("DATE(c.recorded_at) <= ?");
    params.push(filters.to);
  }
  if (filters.po_id) {
    where.push("c.po_id = ?");
    params.push(filters.po_id);
  }

  const [rows] = await executor.query(
    `SELECT c.id, c.po_id, c.type, c.quantity, c.reason, c.notes,
            c.recorded_at, c.voided_at, c.void_reason,
            u.username AS recorded_by_name,
            pc.color_code,
            po.po_number, po.buyer, po.style_code
     FROM carton_movements c
     LEFT JOIN users u ON c.recorded_by = u.id
     LEFT JOIN po_colors pc ON pc.id = c.color_id
     LEFT JOIN purchase_orders po ON po.id = c.po_id
     ${where.length ? "WHERE " + where.join(" AND ") : ""}
     ORDER BY c.recorded_at DESC, c.id DESC`,
    params,
  );
  return rows;
}

module.exports = {
  findPOForUpdate,
  findColorForUpdate,
  incrementQtyIn,
  incrementQtyOut,
  incrementColorCarton,
  decrementColorCarton,
  insertMovement,
  listMovementsByPo,
  findMovementForUpdate,
  updateMovement,
  voidMovement,
  findTransferColorsForUpdate,
  decrementPOQuantityIn,
  incrementPOQuantityIn,
  setRackIfEmpty,
  adjustPurchaseOrderQtyIn,
  adjustPurchaseOrderQtyOut,
  adjustColorCartonAdd,
  adjustColorCartonSubtract,
  listLedger,
};