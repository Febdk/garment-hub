const test = require("node:test");
const assert = require("node:assert/strict");
const { applyMovementEffect } = require("../../src/services/carton.service");

function createFakeConnection() {
  const calls = [];
  return {
    calls,
    async query(sql, params = []) {
      calls.push({ sql, params });
      return [{}];
    },
  };
}

test("applyMovementEffect: karton masuk menambah qty_in dan stok warna", async () => {
  const conn = createFakeConnection();
  await applyMovementEffect(
    conn,
    { type: "IN", po_id: 7, color_id: 11, reason: "Karton Masuk" },
    1,
    5,
  );

  assert.equal(conn.calls.length, 2);
  assert.match(conn.calls[0].sql, /qty_in = GREATEST\(0, qty_in \+ \?\)/);
  assert.deepEqual(conn.calls[0].params, [5, 7]);
  assert.match(conn.calls[1].sql, /carton_qty = GREATEST\(0, carton_qty \+ \?\)/);
  assert.deepEqual(conn.calls[1].params, [5, 11]);
});

test("applyMovementEffect: void karton masuk membalik qty_in dan stok warna", async () => {
  const conn = createFakeConnection();
  await applyMovementEffect(
    conn,
    { type: "IN", po_id: 7, color_id: 11, reason: "Karton Masuk" },
    -1,
    5,
  );

  assert.deepEqual(conn.calls[0].params, [-5, 7]);
  assert.deepEqual(conn.calls[1].params, [-5, 11]);
});

test("applyMovementEffect: karton keluar mengurangi stok fisik dan menambah qty_out", async () => {
  const conn = createFakeConnection();
  await applyMovementEffect(
    conn,
    { type: "OUT", po_id: 7, color_id: 11, reason: "Kirim ke Finishing (PA3)" },
    1,
    3,
  );

  assert.match(conn.calls[0].sql, /qty_out = GREATEST\(0, qty_out \+ \?\)/);
  assert.deepEqual(conn.calls[0].params, [3, 7]);
  assert.match(conn.calls[1].sql, /carton_qty = GREATEST\(0, carton_qty - \?\)/);
  assert.deepEqual(conn.calls[1].params, [3, 11]);
});

test("applyMovementEffect: void karton keluar mengembalikan stok fisik", async () => {
  const conn = createFakeConnection();
  await applyMovementEffect(
    conn,
    { type: "OUT", po_id: 7, color_id: 11, reason: "Kirim ke Finishing (PA3)" },
    -1,
    3,
  );

  assert.deepEqual(conn.calls[0].params, [-3, 7]);
  assert.match(conn.calls[1].sql, /carton_qty - \?/);
  assert.deepEqual(conn.calls[1].params, [-3, 11]);
});

test("applyMovementEffect: pindah warna dalam PO sama hanya menyentuh stok warna", async () => {
  const conn = createFakeConnection();
  await applyMovementEffect(
    conn,
    {
      type: "OUT",
      po_id: 7,
      color_id: 11,
      reason: "Koreksi Pindah Warna",
    },
    -1,
    2,
  );

  assert.equal(conn.calls.length, 1);
  assert.match(conn.calls[0].sql, /^UPDATE po_colors/);
  assert.match(conn.calls[0].sql, /carton_qty = GREATEST\(0, carton_qty - \?\)/);
  assert.deepEqual(conn.calls[0].params, [-2, 11]);
});

test("applyMovementEffect: pembatalan leg OUT pindah PO mengembalikan qty_in PO asal", async () => {
  const conn = createFakeConnection();
  await applyMovementEffect(
    conn,
    {
      type: "OUT",
      po_id: 21,
      color_id: 33,
      reason: "Koreksi Pindah PO",
    },
    -1,
    4,
  );

  assert.equal(conn.calls.length, 2);
  assert.match(conn.calls[0].sql, /qty_in = GREATEST\(0, qty_in - \?\)/);
  assert.deepEqual(conn.calls[0].params, [-4, 21]);
  assert.match(conn.calls[1].sql, /carton_qty = GREATEST\(0, carton_qty - \?\)/);
  assert.deepEqual(conn.calls[1].params, [-4, 33]);
});

test("applyMovementEffect: pembatalan leg IN pindah PO mengurangi qty_in PO tujuan", async () => {
  const conn = createFakeConnection();
  await applyMovementEffect(
    conn,
    {
      type: "IN",
      po_id: 22,
      color_id: 44,
      reason: "Koreksi Pindah PO",
    },
    -1,
    4,
  );

  assert.match(conn.calls[0].sql, /qty_in = GREATEST\(0, qty_in \+ \?\)/);
  assert.deepEqual(conn.calls[0].params, [-4, 22]);
  assert.match(conn.calls[1].sql, /carton_qty = GREATEST\(0, carton_qty \+ \?\)/);
  assert.deepEqual(conn.calls[1].params, [-4, 44]);
});

test("applyMovementEffect: delta nol tidak mengeksekusi query", async () => {
  const conn = createFakeConnection();
  await applyMovementEffect(
    conn,
    { type: "IN", po_id: 1, color_id: 1, reason: "Karton Masuk" },
    1,
    0,
  );
  assert.equal(conn.calls.length, 0);
});