const HttpError = require("../errors/HttpError");
const { STATUS_SET } = require("../constants/statuses");
const {
  normalizeColors,
  optionalDate,
  optionalText,
  requireDate,
  requirePositiveInteger,
  requireText,
} = require("./common");

function validatePoHeader(body = {}) {
  return {
    buyer: requireText(body.buyer, "Buyer"),
    po_number: requireText(body.po_number, "Nomor PO"),
    style_code: requireText(body.style_code, "Style code"),
    ex_fty_date: requireDate(body.ex_fty_date, "Ex-Fty Date"),
    buyer_logo: optionalText(body.buyer_logo),
  };
}

function validateCreatePO(body = {}) {
  return {
    ...validatePoHeader(body),
    colors: normalizeColors(body.colors) || [],
  };
}

function validateBulkCreatePO(body = {}) {
  const { rows } = body;
  if (!Array.isArray(rows) || rows.length === 0) {
    throw HttpError.badRequest("Tidak ada data PO yang dikirim.");
  }
  if (rows.length > 500) {
    throw HttpError.badRequest(
      "Maksimal 500 baris per upload. Pecah file jadi beberapa batch.",
    );
  }
  return rows;
}

function validateEditPO(body = {}) {
  const header = validatePoHeader(body);
  const status = optionalText(body.status) || "Pending";
  const nextStatus = requireValidStatus(status);

  return {
    ...header,
    status: nextStatus,
    inspection_internal_by: optionalText(body.inspection_internal_by),
    inspection_internal_at: optionalText(body.inspection_internal_at),
    inspection_external_by: optionalText(body.inspection_external_by),
    inspection_external_at: optionalText(body.inspection_external_at),
    revised_ex_fty_date: optionalDate(
      body.revised_ex_fty_date,
      "Revised Ex-Fty Date",
    ),
    shipment_note: optionalText(body.shipment_note),
    colors: normalizeColors(body.colors),
  };
}

function requireValidStatus(value) {
  const status = String(value || "").trim();
  if (!status) throw HttpError.badRequest("Status wajib diisi.");
  if (!STATUS_SET.has(status)) {
    throw HttpError.badRequest(`Status "${status}" tidak dikenal.`);
  }
  return status;
}

function validateStatusUpdate(body = {}) {
  return {
    status: requireValidStatus(body.status),
    inspector_name: optionalText(body.inspector_name),
    inspection_datetime: optionalText(body.inspection_datetime),
    revised_ex_fty_date: optionalDate(
      body.revised_ex_fty_date,
      "Revised Ex-Fty Date",
    ),
    shipment_note: optionalText(body.shipment_note),
  };
}

function validatePlacement(body = {}) {
  let cartonQty = null;
  if (
    body.carton_qty !== undefined &&
    body.carton_qty !== null &&
    body.carton_qty !== ""
  ) {
    cartonQty = Number(body.carton_qty);
    if (!Number.isFinite(cartonQty) || cartonQty < 0) {
      throw HttpError.badRequest("Qty fisik karton tidak valid.");
    }
    cartonQty = Math.trunc(cartonQty);
  }

  return {
    color_id: requirePositiveInteger(body.color_id, "ID warna"),
    carton_qty: cartonQty,
    rack_location: optionalText(body.rack_location) || "",
    helper_name: optionalText(body.helper_name) || "",
  };
}

function validatePoId(value) {
  return requirePositiveInteger(value, "ID PO");
}

function validateBulkIds(body = {}, label = "PO") {
  const ids = Array.isArray(body.ids)
    ? [...new Set(body.ids.map((id) => Number(id)).filter((n) => Number.isInteger(n) && n > 0))]
    : [];
  if (ids.length === 0) {
    throw HttpError.badRequest(`Pilih minimal 1 ${label}.`);
  }
  return ids;
}

function validateBulkStatus(body = {}) {
  if (!String(body.status || "").trim()) {
    throw HttpError.badRequest("Status tujuan wajib dipilih.");
  }
  return {
    ids: validateBulkIds(body, "PO"),
    status: requireValidStatus(body.status),
  };
}

module.exports = {
  validateCreatePO,
  validateBulkCreatePO,
  validateEditPO,
  validateStatusUpdate,
  validatePlacement,
  validatePoId,
  validateBulkIds,
  validateBulkStatus,
  requireValidStatus,
  validatePoHeader,
  normalizeColors,
};