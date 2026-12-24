const HttpError = require("../errors/HttpError");
const { normalizeText } = require("../utils/helpers");

function requireText(value, label) {
  const text = normalizeText(value);
  if (!text) throw HttpError.badRequest(`${label} wajib diisi.`);
  return text;
}

function optionalText(value) {
  const text = normalizeText(value);
  return text || null;
}

function requirePositiveInteger(value, label) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw HttpError.badRequest(`${label} harus berupa bilangan bulat lebih dari 0.`);
  }
  return parsed;
}

function optionalPositiveInteger(value, label) {
  if (value === undefined || value === null || value === "") return null;
  return requirePositiveInteger(value, label);
}

function nonNegativeInteger(value, label, fallback = 0) {
  if (value === undefined || value === null || value === "") return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw HttpError.badRequest(`${label} tidak boleh bernilai negatif.`);
  }
  return Math.trunc(parsed);
}

function optionalDate(value, label) {
  if (value === undefined || value === null || value === "") return null;
  const text = normalizeText(value);
  const match = /^(\d{4}-\d{2}-\d{2})(?:[T\s].*)?$/.exec(text);
  if (!match) {
    throw HttpError.badRequest(`${label} harus menggunakan format YYYY-MM-DD.`);
  }
  return match[1];
}

function requireDate(value, label) {
  const date = optionalDate(value, label);
  if (!date) throw HttpError.badRequest(`${label} wajib diisi.`);
  return date;
}

function normalizeColors(value, { required = false } = {}) {
  if (value === undefined) {
    if (required) throw HttpError.badRequest("Breakdown warna wajib diisi.");
    return undefined;
  }
  if (!Array.isArray(value)) {
    throw HttpError.badRequest("Breakdown warna harus berupa array.");
  }

  return value.map((item, index) => {
    if (!item || typeof item !== "object") {
      throw HttpError.badRequest(`Data warna ke-${index + 1} tidak valid.`);
    }
    return {
      id: optionalPositiveInteger(item.id, `ID warna ke-${index + 1}`),
      color_code: requireText(item.color_code, `Kode warna ke-${index + 1}`),
      total_qty: nonNegativeInteger(
        item.total_qty,
        `Target qty warna ke-${index + 1}`,
        0,
      ),
      carton_qty: nonNegativeInteger(
        item.carton_qty,
        `Qty fisik warna ke-${index + 1}`,
        0,
      ),
      rack_location: normalizeText(item.rack_location),
      helper_name: normalizeText(item.helper_name),
    };
  });
}

module.exports = {
  requireText,
  optionalText,
  requirePositiveInteger,
  optionalPositiveInteger,
  nonNegativeInteger,
  optionalDate,
  requireDate,
  normalizeColors,
};