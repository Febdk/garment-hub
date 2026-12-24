const HttpError = require("../errors/HttpError");
const { optionalText, requirePositiveInteger } = require("./common");

function validateRequest(body = {}) {
  return {
    po_id: requirePositiveInteger(body.po_id, "PO"),
    color_id: body.color_id ? requirePositiveInteger(body.color_id, "Warna") : null,
    note: optionalText(body.note),
  };
}

function validateResolve(body = {}) {
  let targetQtyAfter = null;
  if (
    body.target_qty_after !== undefined &&
    body.target_qty_after !== null &&
    body.target_qty_after !== ""
  ) {
    targetQtyAfter = Number(body.target_qty_after);
    if (!Number.isFinite(targetQtyAfter) || targetQtyAfter < 0) {
      throw HttpError.badRequest("Target qty setelah verifikasi tidak valid.");
    }
    targetQtyAfter = Math.trunc(targetQtyAfter);
  }
  return {
    resolution_note: optionalText(body.resolution_note),
    target_qty_after: targetQtyAfter,
  };
}

function validateVerificationId(value) {
  return requirePositiveInteger(value, "ID verifikasi");
}

module.exports = { validateRequest, validateResolve, validateVerificationId };