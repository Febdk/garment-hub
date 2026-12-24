const test = require("node:test");
const assert = require("node:assert/strict");

const testDbBase = process.env.TEST_DB_NAME;
const integrationEnabled = Boolean(
  testDbBase &&
    /^[A-Za-z0-9_]+$/.test(testDbBase) &&
    /_test$/i.test(testDbBase),
);

if (integrationEnabled) {
  process.env.NODE_ENV = "test";
  process.env.DB_NAME = `${testDbBase}_legacy_${process.pid}`;
  if (process.env.TEST_DB_HOST) process.env.DB_HOST = process.env.TEST_DB_HOST;
  if (process.env.TEST_DB_PORT) process.env.DB_PORT = process.env.TEST_DB_PORT;
  if (process.env.TEST_DB_USER) process.env.DB_USER = process.env.TEST_DB_USER;
  if (process.env.TEST_DB_PASS !== undefined) {
    process.env.DB_PASS = process.env.TEST_DB_PASS;
  }
}

test(
  "integration MySQL: migration memperbaiki schema legacy tanpa menghapus data",
  {
    skip: integrationEnabled
      ? false
      : "Set TEST_DB_NAME (harus berakhiran _test) untuk menjalankan test migration legacy.",
  },
  async (t) => {
    const mysql = require("mysql2/promise");
    const env = require("../../src/config/env");
    const quietLogger = { log() {}, warn() {}, error() {} };
    const legacyDb = env.db.database;

    const admin = await mysql.createConnection({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      ssl: env.db.ssl,
    });

    t.after(async () => {
      await admin
        .query(`DROP DATABASE IF EXISTS \`${legacyDb}\``)
        .catch(() => {});
      await admin.end().catch(() => {});
    });

    await admin.query(`DROP DATABASE IF EXISTS \`${legacyDb}\``);
    await admin.query(
      `CREATE DATABASE \`${legacyDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`,
    );

    const conn = await mysql.createConnection({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      database: legacyDb,
      ssl: env.db.ssl,
      multipleStatements: true,
    });
    t.after(() => conn.end().catch(() => {}));

    await conn.query(`
      CREATE TABLE users (
        id int(11) NOT NULL AUTO_INCREMENT,
        username varchar(50) NOT NULL,
        password varchar(100) NOT NULL,
        role enum('admin','helper') NOT NULL DEFAULT 'helper',
        fullname varchar(100) NOT NULL,
        PRIMARY KEY (id),
        UNIQUE KEY username (username)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

      CREATE TABLE buyers (
        id int(11) NOT NULL AUTO_INCREMENT,
        buyer_name varchar(100) NOT NULL,
        logo_url varchar(255) DEFAULT NULL,
        created_at timestamp NOT NULL DEFAULT current_timestamp(),
        PRIMARY KEY (id),
        UNIQUE KEY buyer_name (buyer_name)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

      CREATE TABLE purchase_orders (
        id int(11) NOT NULL AUTO_INCREMENT,
        buyer varchar(100) NOT NULL,
        po_number varchar(100) NOT NULL,
        style_code varchar(100) NOT NULL,
        color_code varchar(100) DEFAULT NULL,
        total_qty int(11) NOT NULL DEFAULT 0,
        ex_fty_date date NOT NULL,
        status varchar(50) NOT NULL DEFAULT 'Pending (Belum Dicek)',
        created_at timestamp NOT NULL DEFAULT current_timestamp(),
        inspection_internal_by varchar(100) DEFAULT NULL,
        inspection_internal_at datetime DEFAULT NULL,
        inspection_external_by varchar(100) DEFAULT NULL,
        inspection_external_at datetime DEFAULT NULL,
        revised_ex_fty_date date DEFAULT NULL,
        shipment_note text DEFAULT NULL,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

      CREATE TABLE po_colors (
        id int(11) NOT NULL AUTO_INCREMENT,
        po_id int(11) NOT NULL,
        color_code varchar(50) NOT NULL,
        total_qty int(11) DEFAULT NULL,
        carton_qty int(11) DEFAULT NULL,
        rack_location varchar(50) DEFAULT NULL,
        helper_name varchar(100) DEFAULT NULL,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

      CREATE TABLE carton_movements (
        id int(11) NOT NULL AUTO_INCREMENT,
        po_id int(11) NOT NULL,
        type enum('IN','OUT') NOT NULL,
        quantity int(11) NOT NULL,
        reason varchar(100) DEFAULT NULL,
        notes text DEFAULT NULL,
        recorded_by int(11) DEFAULT NULL,
        recorded_at timestamp NOT NULL DEFAULT current_timestamp(),
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

      INSERT INTO users (id, username, password, role, fullname)
      VALUES (7, 'legacy_admin', 'hash', 'admin', 'Legacy User');

      INSERT INTO buyers (id, buyer_name, logo_url)
      VALUES (1, 'oterknown', 'https://example.com/logo.png');

      INSERT INTO purchase_orders
        (id, buyer, po_number, style_code, ex_fty_date, status)
      VALUES (10, 'oterknown', 'LEGACY-001', 'ST-LEGACY', '2030-01-01', 'Pending');

      INSERT INTO po_colors
        (id, po_id, color_code, total_qty, carton_qty, rack_location, helper_name)
      VALUES
        (20, 10, 'RED', NULL, 7, NULL, NULL),
        (21, 10, 'BLUE', 3, NULL, NULL, NULL);
    `);

    const { runMigrations } = require("../../src/db/migrate");
    const firstRun = await runMigrations({ logger: quietLogger });
    assert.equal(firstRun.appliedCount, 2);

    const secondRun = await runMigrations({ logger: quietLogger });
    assert.equal(secondRun.appliedCount, 0);

    const [tables] = await conn.query("SHOW TABLES");
    const tableNames = new Set(Object.values(tables).flatMap((row) => Object.values(row)));
    assert.ok(tableNames.has("qty_verification_requests"));
    assert.ok(tableNames.has("audit_logs"));
    assert.ok(tableNames.has("schema_migrations"));

    const [poRows] = await conn.query(
      "SELECT buyer, qty_in, qty_out, shipped_at, shipped_by, buyer_logo FROM purchase_orders WHERE id = 10",
    );
    assert.equal(poRows[0].buyer, "Outerknown");
    assert.equal(Number(poRows[0].qty_in), 7);
    assert.equal(Number(poRows[0].qty_out), 0);
    assert.equal(poRows[0].shipped_at, null);
    assert.equal(poRows[0].shipped_by, null);
    assert.equal(poRows[0].buyer_logo, null);

    const [buyerRows] = await conn.query(
      "SELECT buyer_name, name FROM buyers WHERE id = 1",
    );
    assert.equal(buyerRows[0].buyer_name, "Outerknown");
    assert.equal(buyerRows[0].name, "Outerknown");

    const [userRows] = await conn.query(
      "SELECT full_name, created_at FROM users WHERE id = 7",
    );
    assert.equal(userRows[0].full_name, "Legacy User");
    assert.ok(userRows[0].created_at);

    const [colorRows] = await conn.query(
      "SELECT total_qty, carton_qty, rack_location, helper_name FROM po_colors WHERE id = 20",
    );
    assert.equal(Number(colorRows[0].total_qty), 0);
    assert.equal(Number(colorRows[0].carton_qty), 7);
    assert.equal(colorRows[0].rack_location, "");
    assert.equal(colorRows[0].helper_name, "");

    const [movementColumns] = await conn.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'carton_movements'`,
    );
    const movementColumnSet = new Set(
      movementColumns.map((row) => row.COLUMN_NAME),
    );
    for (const name of ["color_id", "voided_at", "voided_by", "void_reason"]) {
      assert.ok(movementColumnSet.has(name), `kolom ${name} harus tersedia`);
    }
  },
);