const HttpError = require("../errors/HttpError");
const {
  optionalText,
  requirePositiveInteger,
} = require("./common");

function validateCartonIn(body = {}) {
  const poId = Number(body.po_id);
  const qty = parseInt(body.quantity, 10);
  if (!poId || !qty || qty <= 0) {
    throw HttpError.badRequest("PO dan jumlah karton (> 0) wajib diisi");
  }
  return {
    po_id: poId,
    color_id: body.color_id ? Number(body.color_id) : null,
    quantity: qty,
    notes: optionalText(body.notes) || "",
  };
}

function validateCartonOut(body = {}) {
  const validated = validateCartonIn(body);
  return {
    ...validated,
    reason:
      optionalText(body.reason) || "Kirim ke Finishing (PA3)",
  };
}

function validateMovementId(value) {
  return requirePositiveInteger(value, "ID mutasi karton");
}

function validateMovementCorrection(body = {}) {
  const qty = parseInt(body.quantity, 10);
  if (!qty || qty <= 0) {
    throw HttpError.badRequest("Qty koreksi harus lebih dari 0 karton.");
  }
  return {
    quantity: qty,
    reason: optionalText(body.reason),
    notes: body.notes,
  };
}

function validateCartonTransfer(body = {}) {
  const fromColorId = Number(body.from_color_id);
  const toColorId = Number(body.to_color_id);
  const qty = parseInt(body.quantity, 10);

  if (!fromColorId || !toColorId) {
    throw HttpError.badRequest("Warna asal dan warna tujuan wajib dipilih.");
  }
  if (String(fromColorId) === String(toColorId)) {
    throw HttpError.badRequest("Warna asal dan tujuan tidak boleh sama.");
  }
  if (!qty || qty <= 0) {
    throw HttpError.badRequest("Qty pindah harus lebih dari 0.");
  }

  return {
    from_color_id: fromColorId,
    to_color_id: toColorId,
    quantity: qty,
    notes: optionalText(body.notes),
    rack_location: optionalText(body.rack_location),
  };
}

function validateVoidReason(body = {}) {
  return optionalText(body && body.reason) || "Salah input, dibatalkan Admin";
}

function validateLedgerFilters(query = {}) {
  return {
    from: optionalText(query.from),
    to: optionalText(query.to),
    po_id: optionalText(query.po_id),
  };
}

module.exports = {
  validateCartonIn,
  validateCartonOut,
  validateMovementId,
  validateMovementCorrection,
  validateCartonTransfer,
  validateVoidReason,
  validateLedgerFilters,
};