const test = require("node:test");
const assert = require("node:assert/strict");
const HttpError = require("../../src/errors/HttpError");
const {
  validateCreatePO,
  validateBulkCreatePO,
  validateStatusUpdate,
  validateBulkStatus,
  validatePlacement,
} = require("../../src/validators/purchaseOrder.validator");
const {
  validateCartonIn,
  validateCartonOut,
  validateCartonTransfer,
  validateMovementCorrection,
} = require("../../src/validators/carton.validator");
const { validateResolve } = require("../../src/validators/qtyVerification.validator");

function assertBadRequest(fn, messagePart) {
  assert.throws(fn, (err) => {
    assert.ok(err instanceof HttpError);
    assert.equal(err.status, 400);
    if (messagePart) assert.match(err.message, messagePart);
    return true;
  });
}

test("validateCreatePO menormalkan payload valid", () => {
  const result = validateCreatePO({
    buyer: "  Hugo Boss ",
    po_number: " PO-1 ",
    style_code: " ST-1 ",
    ex_fty_date: "2030-01-15",
    colors: [{ color_code: " RED ", total_qty: "12" }],
  });

  assert.equal(result.buyer, "Hugo Boss");
  assert.equal(result.po_number, "PO-1");
  assert.equal(result.colors[0].color_code, "RED");
  assert.equal(result.colors[0].total_qty, 12);
  assert.equal(result.colors[0].carton_qty, 0);
});

test("validateCreatePO menolak field wajib kosong", () => {
  assertBadRequest(
    () =>
      validateCreatePO({
        buyer: "",
        po_number: "PO-1",
        style_code: "ST-1",
        ex_fty_date: "2030-01-15",
      }),
    /Buyer wajib diisi/,
  );
});

test("validateBulkCreatePO membatasi jumlah baris", () => {
  assertBadRequest(() => validateBulkCreatePO({ rows: [] }), /Tidak ada data/);
  const rows = Array.from({ length: 501 }, () => ({}));
  assertBadRequest(() => validateBulkCreatePO({ rows }), /Maksimal 500/);
});

test("validateStatusUpdate hanya menerima status yang dikenal", () => {
  assert.equal(
    validateStatusUpdate({ status: "Ready to Ship" }).status,
    "Ready to Ship",
  );
  assertBadRequest(
    () => validateStatusUpdate({ status: "Status Karangan" }),
    /tidak dikenal/,
  );
});

test("validateBulkStatus mempertahankan pesan validasi status tujuan", () => {
  assertBadRequest(
    () => validateBulkStatus({ ids: [1], status: "" }),
    /Status tujuan wajib dipilih/,
  );
});

test("validateCartonIn dan validateCartonOut memvalidasi quantity", () => {
  const input = validateCartonIn({ po_id: "7", color_id: "3", quantity: "5" });
  assert.deepEqual(input, {
    po_id: 7,
    color_id: 3,
    quantity: 5,
    notes: "",
  });
  const output = validateCartonOut({ po_id: 7, quantity: 2 });
  assert.equal(output.reason, "Kirim ke Finishing (PA3)");
  assertBadRequest(
    () => validateCartonIn({ po_id: 7, quantity: 0 }),
    /jumlah karton/,
  );
});

test("validateCartonTransfer menolak warna asal dan tujuan sama", () => {
  assertBadRequest(
    () =>
      validateCartonTransfer({
        from_color_id: 1,
        to_color_id: 1,
        quantity: 2,
      }),
    /tidak boleh sama/,
  );
});

test("validateMovementCorrection dan validateResolve menolak angka invalid", () => {
  assertBadRequest(
    () => validateMovementCorrection({ quantity: -1 }),
    /lebih dari 0/,
  );
  assertBadRequest(
    () => validateResolve({ target_qty_after: -2 }),
    /tidak valid/,
  );
});

test("validatePlacement menolak carton_qty negatif", () => {
  assertBadRequest(
    () => validatePlacement({ color_id: 2, carton_qty: -1 }),
    /Qty fisik karton tidak valid/,
  );
});