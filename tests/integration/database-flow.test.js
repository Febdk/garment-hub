const test = require("node:test");
const assert = require("node:assert/strict");

const testDbName = process.env.TEST_DB_NAME;
const integrationEnabled = Boolean(
  testDbName && /^[A-Za-z0-9_]+$/.test(testDbName) && /_test$/i.test(testDbName),
);

if (integrationEnabled) {
  process.env.NODE_ENV = "test";
  process.env.DB_NAME = testDbName;
  if (process.env.TEST_DB_HOST) process.env.DB_HOST = process.env.TEST_DB_HOST;
  if (process.env.TEST_DB_PORT) process.env.DB_PORT = process.env.TEST_DB_PORT;
  if (process.env.TEST_DB_USER) process.env.DB_USER = process.env.TEST_DB_USER;
  if (process.env.TEST_DB_PASS !== undefined) {
    process.env.DB_PASS = process.env.TEST_DB_PASS;
  }
}

const {
  startTestServer,
  closeTestServer,
  request,
} = require("../helpers/http");

test(
  "integration MySQL: PO, karton masuk/keluar, edit warna, transfer, void, dan role",
  {
    skip: integrationEnabled
      ? false
      : "Set TEST_DB_NAME (harus berakhiran _test) untuk menjalankan integration test MySQL.",
  },
  async (t) => {
    const mysql = require("mysql2/promise");
    const env = require("../../src/config/env");
    const quietLogger = { log() {}, warn() {}, error() {} };

    const adminConnection = await mysql.createConnection({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      ssl: env.db.ssl,
    });
    try {
      await adminConnection.query(
        `CREATE DATABASE IF NOT EXISTS \`${env.db.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`,
      );
    } finally {
      await adminConnection.end();
    }

    const { runMigrations } = require("../../src/db/migrate");
    const migrationResult = await runMigrations({ logger: quietLogger });
    assert.ok(migrationResult.total >= 2);

    const { db, closePool } = require("../../src/db/pool");
    const cleanupConnection = await db.getConnection();
    try {
      await cleanupConnection.query("SET FOREIGN_KEY_CHECKS = 0");
      for (const table of [
        "audit_logs",
        "qty_verification_requests",
        "carton_movements",
        "po_colors",
        "purchase_orders",
        "buyers",
        "users",
      ]) {
        await cleanupConnection.query(`TRUNCATE TABLE \`${table}\``);
      }
      await cleanupConnection.query("SET FOREIGN_KEY_CHECKS = 1");
    } finally {
      cleanupConnection.release();
    }

    const seedDefaultAccounts = require("../../src/db/seeds/defaultAccounts");
    await seedDefaultAccounts({ database: db, logger: quietLogger });

    const { createApp } = require("../../src/app");
    const app = createApp({ database: db, appEnv: env });
    const { server, baseUrl } = await startTestServer(app);

    t.after(async () => {
      await closeTestServer(server);
      await closePool();
    });

    async function api(path, options) {
      return request(baseUrl, path, options);
    }

    async function getPO(token, poId) {
      const response = await api("/api/data", { token });
      assert.equal(response.status, 200);
      return response.data.find((po) => po.id === poId);
    }

    const adminLogin = await api("/api/login", {
      method: "POST",
      body: { username: "admin", password: env.seed.adminPassword },
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;

    const helperLogin = await api("/api/login", {
      method: "POST",
      body: { username: "helper", password: env.seed.helperPassword },
    });
    assert.equal(helperLogin.status, 200);
    const helperToken = helperLogin.data.token;

    const created = await api("/api/po", {
      method: "POST",
      token: adminToken,
      body: {
        buyer: "Test Buyer",
        po_number: "PO-INTEGRATION-001",
        style_code: "ST-INT-1",
        ex_fty_date: "2030-01-15",
        colors: [
          { color_code: "RED", total_qty: 10 },
          { color_code: "BLUE", total_qty: 15 },
        ],
      },
    });
    assert.equal(created.status, 200);
    assert.match(created.data.message, /Breakdown Warna Berhasil Disimpan/);
    const poId = created.data.id;

    let po = await getPO(adminToken, poId);
    assert.equal(po.colors.length, 2);
    const initialRed = po.colors.find((color) => color.color_code === "RED");
    const initialBlue = po.colors.find((color) => color.color_code === "BLUE");
    assert.ok(initialRed.id);
    assert.ok(initialBlue.id);

    await t.test("karton masuk menambah stok PO dan warna", async () => {
      const response = await api("/api/cartons/in", {
        method: "POST",
        token: helperToken,
        body: {
          po_id: poId,
          color_id: initialRed.id,
          quantity: 10,
          notes: "uji masuk",
        },
      });
      assert.equal(response.status, 200);
      assert.equal(response.data.success, true);

      po = await getPO(adminToken, poId);
      assert.equal(Number(po.qty_in), 10);
      assert.equal(
        Number(po.colors.find((color) => color.id === initialRed.id).carton_qty),
        10,
      );
    });

    await t.test("karton keluar ditolak jika stok fisik tidak cukup", async () => {
      const response = await api("/api/cartons/out", {
        method: "POST",
        token: helperToken,
        body: {
          po_id: poId,
          color_id: initialRed.id,
          quantity: 99,
        },
      });
      assert.equal(response.status, 400);
      assert.match(response.data.error, /tidak cukup/);

      po = await getPO(adminToken, poId);
      assert.equal(Number(po.qty_out), 0);
      assert.equal(
        Number(po.colors.find((color) => color.id === initialRed.id).carton_qty),
        10,
      );
    });

    await t.test("karton keluar valid mengurangi stok fisik", async () => {
      const response = await api("/api/cartons/out", {
        method: "POST",
        token: helperToken,
        body: {
          po_id: poId,
          color_id: initialRed.id,
          quantity: 4,
          notes: "uji keluar",
        },
      });
      assert.equal(response.status, 200);

      po = await getPO(adminToken, poId);
      assert.equal(Number(po.qty_out), 4);
      assert.equal(
        Number(po.colors.find((color) => color.id === initialRed.id).carton_qty),
        6,
      );
    });

    await t.test("edit PO mempertahankan ID warna dan riwayat mutasi", async () => {
      const editPayload = {
        buyer: po.buyer,
        po_number: po.po_number,
        style_code: po.style_code,
        ex_fty_date: String(po.ex_fty_date).slice(0, 10),
        status: po.status,
        buyer_logo: po.buyer_logo,
        inspection_internal_by: po.inspection_internal_by,
        inspection_internal_at: po.inspection_internal_at,
        inspection_external_by: po.inspection_external_by,
        inspection_external_at: po.inspection_external_at,
        revised_ex_fty_date: po.revised_ex_fty_date
          ? String(po.revised_ex_fty_date).slice(0, 10)
          : null,
        shipment_note: po.shipment_note,
        colors: po.colors.map((color) => ({
          ...color,
          total_qty: color.color_code === "RED" ? 12 : color.total_qty,
        })),
      };

      const response = await api(`/api/po/${poId}`, {
        method: "PUT",
        token: adminToken,
        body: editPayload,
      });
      assert.equal(response.status, 200);

      po = await getPO(adminToken, poId);
      const editedRed = po.colors.find((color) => color.color_code === "RED");
      const editedBlue = po.colors.find((color) => color.color_code === "BLUE");
      assert.equal(editedRed.id, initialRed.id);
      assert.equal(editedBlue.id, initialBlue.id);
      assert.equal(Number(editedRed.total_qty), 12);
      assert.equal(Number(editedRed.carton_qty), 6);

      const movements = await api(`/api/po/${poId}/movements`, {
        token: adminToken,
      });
      assert.equal(movements.status, 200);
      assert.ok(movements.data.length >= 2);
      assert.ok(
        movements.data.every(
          (movement) =>
            movement.color_code === "RED" &&
            movement.reason !== "Koreksi Pindah Warna",
        ),
      );
    });

    await t.test("revisi target qty membuat antrean verifikasi dan Helper dapat acknowledge", async () => {
      const list = await api("/api/qty-verifications", {
        token: helperToken,
      });
      assert.equal(list.status, 200);
      const alert = list.data.find(
        (item) =>
          item.po_id === poId &&
          item.color_code === "RED" &&
          item.status === "updated_by_admin",
      );
      assert.ok(alert);
      assert.equal(Number(alert.target_qty_before), 10);
      assert.equal(Number(alert.target_qty_after), 12);

      const acknowledged = await api(
        `/api/qty-verifications/${alert.id}/acknowledge`,
        { method: "PUT", token: helperToken },
      );
      assert.equal(acknowledged.status, 200);

      const afterAck = await api("/api/qty-verifications", {
        token: helperToken,
      });
      assert.equal(
        afterAck.data.some((item) => item.id === alert.id),
        false,
      );
    });

    await t.test("transfer warna dalam PO yang sama tidak mengubah qty_in PO", async () => {
      const response = await api("/api/cartons/transfer", {
        method: "POST",
        token: adminToken,
        body: {
          from_color_id: initialRed.id,
          to_color_id: initialBlue.id,
          quantity: 2,
          notes: "uji transfer warna",
        },
      });
      assert.equal(response.status, 200);

      po = await getPO(adminToken, poId);
      assert.equal(Number(po.qty_in), 10);
      assert.equal(
        Number(po.colors.find((color) => color.id === initialRed.id).carton_qty),
        4,
      );
      assert.equal(
        Number(po.colors.find((color) => color.id === initialBlue.id).carton_qty),
        2,
      );
    });

    await t.test("void mutasi OUT mengembalikan stok fisik dan qty_out", async () => {
      const movements = await api(`/api/po/${poId}/movements`, {
        token: adminToken,
      });
      const outMovement = movements.data.find(
        (movement) =>
          movement.type === "OUT" &&
          Number(movement.quantity) === 4 &&
          movement.reason === "Kirim ke Finishing (PA3)",
      );
      assert.ok(outMovement);

      const response = await api(`/api/cartons/${outMovement.id}/void`, {
        method: "POST",
        token: adminToken,
        body: { reason: "uji void" },
      });
      assert.equal(response.status, 200);

      po = await getPO(adminToken, poId);
      assert.equal(Number(po.qty_in), 10);
      assert.equal(Number(po.qty_out), 0);
      assert.equal(
        Number(po.colors.find((color) => color.id === initialRed.id).carton_qty),
        8,
      );
      assert.equal(
        Number(po.colors.find((color) => color.id === initialBlue.id).carton_qty),
        2,
      );
    });

    await t.test("pembatasan role Helper untuk shipment dan endpoint Admin", async () => {
      const forbiddenAdmin = await api("/api/users", { token: helperToken });
      assert.equal(forbiddenAdmin.status, 403);

      const ready = await api(`/api/po/${poId}/status`, {
        method: "PUT",
        token: adminToken,
        body: { status: "Ready to Ship" },
      });
      assert.equal(ready.status, 200);

      const invalidHelperStatus = await api(`/api/po/${poId}/status`, {
        method: "PUT",
        token: helperToken,
        body: { status: "Pending" },
      });
      assert.equal(invalidHelperStatus.status, 403);
      assert.match(invalidHelperStatus.data.error, /Done Shipment/);

      const doneShipment = await api(`/api/po/${poId}/status`, {
        method: "PUT",
        token: helperToken,
        body: { status: "Shipped / Exported" },
      });
      assert.equal(doneShipment.status, 200);

      po = await getPO(adminToken, poId);
      assert.equal(po.status, "Shipped / Exported");
      assert.ok(po.shipped_at);
      assert.equal(po.shipped_by, "Helper Boy Warehouse");
    });
  },
);