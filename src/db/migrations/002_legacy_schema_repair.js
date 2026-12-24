async function getColumns(conn, table) {
  const [rows] = await conn.query(
    `SELECT COLUMN_NAME, IS_NULLABLE, COLUMN_DEFAULT
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [table],
  );
  return new Map(rows.map((row) => [row.COLUMN_NAME, row]));
}

async function addColumnIfMissing(conn, columns, table, column, definition) {
  if (columns.has(column)) return false;
  await conn.query(
    `ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`,
  );
  columns.set(column, { COLUMN_NAME: column });
  return true;
}

async function ensureIndex(conn, table, indexName, definition) {
  const [rows] = await conn.query(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [table, indexName],
  );
  if (rows.length === 0) {
    await conn.query(`ALTER TABLE \`${table}\` ADD INDEX \`${indexName}\` (${definition})`);
  }
}

async function up(conn) {
  const poColumns = await getColumns(conn, "purchase_orders");
  for (const required of ["buyer", "po_number", "style_code", "ex_fty_date", "status"]) {
    if (!poColumns.has(required)) {
      throw new Error(
        `Schema purchase_orders tidak kompatibel: kolom ${required} tidak ditemukan.`,
      );
    }
  }

  await addColumnIfMissing(conn, poColumns, "purchase_orders", "total_qty", "int(11) NOT NULL DEFAULT 0");
  await addColumnIfMissing(conn, poColumns, "purchase_orders", "created_at", "timestamp NOT NULL DEFAULT current_timestamp()");
  await addColumnIfMissing(conn, poColumns, "purchase_orders", "inspection_internal_by", "varchar(100) DEFAULT NULL");
  await addColumnIfMissing(conn, poColumns, "purchase_orders", "inspection_internal_at", "datetime DEFAULT NULL");
  await addColumnIfMissing(conn, poColumns, "purchase_orders", "inspection_external_by", "varchar(100) DEFAULT NULL");
  await addColumnIfMissing(conn, poColumns, "purchase_orders", "inspection_external_at", "datetime DEFAULT NULL");
  await addColumnIfMissing(conn, poColumns, "purchase_orders", "revised_ex_fty_date", "date DEFAULT NULL");
  await addColumnIfMissing(conn, poColumns, "purchase_orders", "shipment_note", "text DEFAULT NULL");
  await addColumnIfMissing(conn, poColumns, "purchase_orders", "buyer_logo", "varchar(255) DEFAULT NULL");
  const addedQtyIn = await addColumnIfMissing(conn, poColumns, "purchase_orders", "qty_in", "int(11) NOT NULL DEFAULT 0");
  await addColumnIfMissing(conn, poColumns, "purchase_orders", "qty_out", "int(11) NOT NULL DEFAULT 0");
  await addColumnIfMissing(conn, poColumns, "purchase_orders", "shipped_at", "datetime DEFAULT NULL");
  await addColumnIfMissing(conn, poColumns, "purchase_orders", "shipped_by", "varchar(100) DEFAULT NULL");

  const statusColumn = poColumns.get("status");
  if (
    statusColumn &&
    statusColumn.COLUMN_DEFAULT !== null &&
    statusColumn.COLUMN_DEFAULT !== "Pending"
  ) {
    await conn.query(
      "ALTER TABLE purchase_orders MODIFY COLUMN status varchar(50) NOT NULL DEFAULT 'Pending'",
    );
  }

  const usersColumns = await getColumns(conn, "users");
  const addedFullName = await addColumnIfMissing(conn, usersColumns, "users", "full_name", "varchar(100) DEFAULT NULL");
  await addColumnIfMissing(conn, usersColumns, "users", "created_at", "timestamp NOT NULL DEFAULT current_timestamp()");
  if (addedFullName && usersColumns.has("fullname")) {
    await conn.query(
      "UPDATE users SET full_name = fullname WHERE full_name IS NULL",
    );
  }
  if (usersColumns.has("fullname") && usersColumns.get("fullname").IS_NULLABLE === "NO") {
    await conn.query(
      "ALTER TABLE users MODIFY COLUMN fullname varchar(100) DEFAULT NULL",
    );
  }

  const buyerColumns = await getColumns(conn, "buyers");
  await addColumnIfMissing(conn, buyerColumns, "buyers", "name", "varchar(255) NOT NULL DEFAULT ''");
  await addColumnIfMissing(conn, buyerColumns, "buyers", "created_at", "timestamp NOT NULL DEFAULT current_timestamp()");
  await conn.query(
    "UPDATE buyers SET name = buyer_name WHERE name IS NULL OR name = ''",
  );

  const colorColumns = await getColumns(conn, "po_colors");
  await addColumnIfMissing(conn, colorColumns, "po_colors", "total_qty", "int(11) NOT NULL DEFAULT 0");
  await addColumnIfMissing(conn, colorColumns, "po_colors", "carton_qty", "int(11) NOT NULL DEFAULT 0");
  await addColumnIfMissing(conn, colorColumns, "po_colors", "rack_location", "varchar(50) NOT NULL DEFAULT ''");
  await addColumnIfMissing(conn, colorColumns, "po_colors", "helper_name", "varchar(100) NOT NULL DEFAULT ''");
  await conn.query("UPDATE po_colors SET total_qty = 0 WHERE total_qty IS NULL");
  await conn.query("UPDATE po_colors SET carton_qty = 0 WHERE carton_qty IS NULL");
  await conn.query("UPDATE po_colors SET rack_location = '' WHERE rack_location IS NULL");
  await conn.query("UPDATE po_colors SET helper_name = '' WHERE helper_name IS NULL");

  const movementColumns = await getColumns(conn, "carton_movements");
  await addColumnIfMissing(conn, movementColumns, "carton_movements", "recorded_at", "timestamp NOT NULL DEFAULT current_timestamp()");
  await addColumnIfMissing(conn, movementColumns, "carton_movements", "color_id", "int(11) DEFAULT NULL");
  await addColumnIfMissing(conn, movementColumns, "carton_movements", "voided_at", "datetime DEFAULT NULL");
  await addColumnIfMissing(conn, movementColumns, "carton_movements", "voided_by", "varchar(100) DEFAULT NULL");
  await addColumnIfMissing(conn, movementColumns, "carton_movements", "void_reason", "text DEFAULT NULL");
  await ensureIndex(conn, "carton_movements", "idx_color_id", "`color_id`");

  if (addedQtyIn) {
    await conn.query(`
      UPDATE purchase_orders po
      JOIN (
        SELECT po_id, SUM(carton_qty) AS total
        FROM po_colors
        WHERE po_id IS NOT NULL
        GROUP BY po_id
      ) c ON c.po_id = po.id
      SET po.qty_in = c.total
      WHERE po.qty_in = 0
    `);
  }

  await conn.query(
    "UPDATE IGNORE buyers SET buyer_name = 'Outerknown' WHERE LOWER(buyer_name) = 'oterknown'",
  );
  await conn.query(
    "UPDATE IGNORE buyers SET buyer_name = 'Tommy Bahama' WHERE LOWER(buyer_name) = 'tomy bahama'",
  );
  await conn.query(
    "UPDATE purchase_orders SET buyer = 'Outerknown' WHERE LOWER(buyer) = 'oterknown'",
  );
  await conn.query(
    "UPDATE purchase_orders SET buyer = 'Tommy Bahama' WHERE LOWER(buyer) = 'tomy bahama'",
  );
  await conn.query(
    "UPDATE buyers SET name = buyer_name WHERE name IS NULL OR name = '' OR name <> buyer_name",
  );
}

module.exports = { up };