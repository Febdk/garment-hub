const { db } = require("../db/pool");
const { formatDateTime } = require("../utils/helpers");

async function listAllWithColors(executor = db) {
  const [pos] = await executor.query(
    "SELECT * FROM purchase_orders ORDER BY id DESC",
  );
  if (pos.length === 0) return [];

  const [colors] = await executor.query("SELECT * FROM po_colors");
  const [buyerRows] = await executor.query(
    "SELECT buyer_name AS name, logo_url AS logo FROM buyers",
  );
  const buyerMap = {};
  buyerRows.forEach((buyer) => {
    buyerMap[buyer.name] = buyer.logo;
  });

  return pos.map((po) => {
    po.colors = colors.filter((color) => color.po_id === po.id);
    po.buyer_logo = po.buyer_logo || buyerMap[po.buyer] || null;
    return po;
  });
}

async function getStats(executor = db) {
  const queryPO = `SELECT COUNT(*) as total_po,
                   SUM(CASE WHEN status = 'Ready to Ship' THEN 1 ELSE 0 END) as ready_to_ship,
                   SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) as pending_count,
                   SUM(CASE WHEN status NOT IN ('Shipped / Exported', 'Archived')
                             AND (
                               status IN ('Inspection Internal', 'Inspection External')
                               OR DATEDIFF(COALESCE(revised_ex_fty_date, ex_fty_date), CURDATE()) <= 2
                             )
                        THEN 1 ELSE 0 END) as critical_count,
                   SUM(CASE WHEN revised_ex_fty_date IS NOT NULL THEN 1 ELSE 0 END) as revised_shipment_count,
                   SUM(COALESCE(qty_in, 0)) as total_in_cartons,
                   SUM(COALESCE(qty_out, 0)) as total_out_cartons,
                   SUM(CASE WHEN status = 'Shipped / Exported' AND DATE(shipped_at) = CURDATE() THEN 1 ELSE 0 END) as shipped_today_count
                   FROM purchase_orders`;
  const queryColors = `SELECT SUM(total_qty) as total_target_cartons, SUM(carton_qty) as total_actual_cartons FROM po_colors`;

  const [poStats] = await executor.query(queryPO);
  const [colorStats] = await executor.query(queryColors);

  return {
    total_po: poStats[0].total_po || 0,
    ready_to_ship: poStats[0].ready_to_ship || 0,
    pending_count: poStats[0].pending_count || 0,
    critical_count: poStats[0].critical_count || 0,
    revised_shipment_count: poStats[0].revised_shipment_count || 0,
    total_in_cartons: Number(poStats[0].total_in_cartons) || 0,
    total_out_cartons: Number(poStats[0].total_out_cartons) || 0,
    shipped_today_count: Number(poStats[0].shipped_today_count) || 0,
    total_target_cartons: colorStats[0].total_target_cartons || 0,
    total_actual_cartons: colorStats[0].total_actual_cartons || 0,
  };
}

async function findById(id, executor = db, { forUpdate = false } = {}) {
  const [rows] = await executor.query(
    `SELECT id, po_number, status FROM purchase_orders WHERE id = ?${forUpdate ? " FOR UPDATE" : ""}`,
    [id],
  );
  return rows[0] || null;
}

async function findIdsByNumbers(numbers, executor = db) {
  if (!numbers || numbers.length === 0) return [];
  const [rows] = await executor.query(
    "SELECT po_number FROM purchase_orders WHERE po_number IN (?)",
    [numbers],
  );
  return rows.map((row) => row.po_number);
}

async function createHeader(data, executor = db) {
  const [result] = await executor.query(
    `INSERT INTO purchase_orders (buyer, po_number, style_code, ex_fty_date, buyer_logo, status) VALUES (?, ?, ?, ?, ?, 'Pending')`,
    [
      data.buyer,
      data.po_number,
      data.style_code,
      data.ex_fty_date,
      data.buyer_logo,
    ],
  );
  return result;
}

async function insertColors(poId, colors, executor = db) {
  if (!Array.isArray(colors) || colors.length === 0) return;
  const colorValues = colors.map((color) => [
    poId,
    color.color_code,
    color.total_qty,
    color.carton_qty,
    color.rack_location,
    color.helper_name,
  ]);
  await executor.query(
    `INSERT INTO po_colors (po_id, color_code, total_qty, carton_qty, rack_location, helper_name) VALUES ?`,
    [colorValues],
  );
}

async function insertColor(poId, color, executor = db) {
  const [result] = await executor.query(
    `INSERT INTO po_colors (po_id, color_code, total_qty, carton_qty, rack_location, helper_name) VALUES (?, ?, ?, ?, ?, ?)`,
    [
      poId,
      color.color_code,
      color.total_qty,
      color.carton_qty,
      color.rack_location,
      color.helper_name,
    ],
  );
  return result;
}

async function updateColor(colorId, poId, color, executor = db) {
  await executor.query(
    `UPDATE po_colors
     SET color_code = ?, total_qty = ?, carton_qty = ?, rack_location = ?, helper_name = ?
     WHERE id = ? AND po_id = ?`,
    [
      color.color_code,
      color.total_qty,
      color.carton_qty,
      color.rack_location,
      color.helper_name,
      colorId,
      poId,
    ],
  );
}

async function deleteColor(colorId, poId, executor = db) {
  await executor.query("DELETE FROM po_colors WHERE id = ? AND po_id = ?", [
    colorId,
    poId,
  ]);
}

async function getColors(poId, executor = db, { forUpdate = false } = {}) {
  const [rows] = await executor.query(
    `SELECT id, color_code, total_qty, carton_qty, rack_location, helper_name
     FROM po_colors WHERE po_id = ?${forUpdate ? " FOR UPDATE" : ""}`,
    [poId],
  );
  return rows;
}

async function getColorById(colorId, executor = db, { forUpdate = false } = {}) {
  const [rows] = await executor.query(
    `SELECT id, po_id, color_code, total_qty, carton_qty, rack_location, helper_name
     FROM po_colors WHERE id = ?${forUpdate ? " FOR UPDATE" : ""}`,
    [colorId],
  );
  return rows[0] || null;
}

async function updateHeader(id, data, actor, executor = db) {
  const nextStatus = data.status;
  const [result] = await executor.query(
    `UPDATE purchase_orders SET
      buyer = ?, po_number = ?, style_code = ?, ex_fty_date = ?, status = ?, buyer_logo = ?,
      inspection_internal_by = ?, inspection_internal_at = ?,
      inspection_external_by = ?, inspection_external_at = ?,
      revised_ex_fty_date = ?, shipment_note = ?,
      shipped_at = CASE WHEN ? = 'Shipped / Exported' THEN COALESCE(shipped_at, NOW()) WHEN ? = 'Archived' THEN shipped_at ELSE NULL END,
      shipped_by = CASE WHEN ? = 'Shipped / Exported' THEN COALESCE(shipped_by, ?) WHEN ? = 'Archived' THEN shipped_by ELSE NULL END
      WHERE id = ?`,
    [
      data.buyer,
      data.po_number,
      data.style_code,
      data.ex_fty_date,
      nextStatus,
      data.buyer_logo,
      data.inspection_internal_by,
      formatDateTime(data.inspection_internal_at),
      data.inspection_external_by,
      formatDateTime(data.inspection_external_at),
      data.revised_ex_fty_date,
      data.shipment_note,
      nextStatus,
      nextStatus,
      nextStatus,
      actor,
      nextStatus,
      id,
    ],
  );
  return result;
}

async function updateStatus(id, data, actor, executor = db) {
  const nextStatus = data.status;
  let query = "UPDATE purchase_orders SET status = ?";
  const params = [nextStatus];

  if (nextStatus === "Inspection Internal") {
    query += ", inspection_internal_by = ?, inspection_internal_at = COALESCE(?, NOW())";
    params.push(
      data.inspector_name || "Tim Inspection Internal",
      formatDateTime(data.inspection_datetime),
    );
  } else if (nextStatus === "Inspection External") {
    query += ", inspection_external_by = ?, inspection_external_at = COALESCE(?, NOW())";
    params.push(
      data.inspector_name || "Tim Auditor External",
      formatDateTime(data.inspection_datetime),
    );
  }

  if (nextStatus === "Shipped / Exported") {
    query +=
      ", shipped_at = COALESCE(shipped_at, NOW()), shipped_by = COALESCE(shipped_by, ?)";
    params.push(actor);
  } else if (nextStatus !== "Archived") {
    query += ", shipped_at = NULL, shipped_by = NULL";
  }

  if (data.revised_ex_fty_date) {
    query += ", revised_ex_fty_date = ?, shipment_note = ?";
    params.push(
      data.revised_ex_fty_date,
      data.shipment_note || "Shipment Dadakan",
    );
  }

  query += " WHERE id = ?";
  params.push(id);
  const [result] = await executor.query(query, params);
  return result;
}

async function updateColorPlacement(colorId, data, executor = db) {
  const [result] = await executor.query(
    `UPDATE po_colors
     SET carton_qty = COALESCE(?, carton_qty),
         rack_location = ?,
         helper_name = ?
     WHERE id = ?`,
    [data.carton_qty, data.rack_location, data.helper_name, colorId],
  );
  return result;
}

async function deletePO(id, executor = db) {
  const [result] = await executor.query(
    "DELETE FROM purchase_orders WHERE id = ?",
    [id],
  );
  return result;
}

async function findByIdsForUpdate(ids, executor = db) {
  const [rows] = await executor.query(
    "SELECT id, po_number, status FROM purchase_orders WHERE id IN (?) FOR UPDATE",
    [ids],
  );
  return rows;
}

async function bulkSetStatus(ids, status, actor, executor = db) {
  let query = "UPDATE purchase_orders SET status = ?";
  const params = [status];

  if (status === "Inspection Internal") {
    query +=
      ", inspection_internal_by = COALESCE(inspection_internal_by, 'Tim Inspection Internal'), inspection_internal_at = COALESCE(inspection_internal_at, NOW())";
  } else if (status === "Inspection External") {
    query +=
      ", inspection_external_by = COALESCE(inspection_external_by, 'Tim Auditor External'), inspection_external_at = COALESCE(inspection_external_at, NOW())";
  }

  if (status === "Shipped / Exported") {
    query +=
      ", shipped_at = COALESCE(shipped_at, NOW()), shipped_by = COALESCE(shipped_by, ?)";
    params.push(actor);
  } else if (status !== "Archived") {
    query += ", shipped_at = NULL, shipped_by = NULL";
  }

  query += " WHERE id IN (?)";
  params.push(ids);
  const [result] = await executor.query(query, params);
  return result;
}

async function deleteByIds(ids, executor = db) {
  const [result] = await executor.query(
    "DELETE FROM purchase_orders WHERE id IN (?)",
    [ids],
  );
  return result;
}

module.exports = {
  listAllWithColors,
  getStats,
  findById,
  findIdsByNumbers,
  createHeader,
  insertColors,
  insertColor,
  updateColor,
  deleteColor,
  getColors,
  getColorById,
  updateHeader,
  updateStatus,
  updateColorPlacement,
  deletePO,
  findByIdsForUpdate,
  bulkSetStatus,
  deleteByIds,
};