const HttpError = require("../errors/HttpError");

function notFoundApi(req, res) {
  res.status(404).json({ error: "Endpoint API tidak ditemukan." });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }

  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Format JSON tidak valid." });
  }

  if (err && err.code === "ER_DUP_ENTRY") {
    return res
      .status(409)
      .json({ error: "Data yang sama sudah terdaftar." });
  }

  if (
    err &&
    (err.code === "ER_NO_REFERENCED_ROW_2" ||
      err.code === "ER_NO_REFERENCED_ROW")
  ) {
    return res
      .status(400)
      .json({ error: "Data referensi tidak ditemukan." });
  }

  if (err && err.code === "ER_ROW_IS_REFERENCED_2") {
    return res.status(409).json({
      error: "Data masih digunakan oleh data lain dan tidak dapat dihapus.",
    });
  }

  if (err && err.code === "ER_BAD_NULL_ERROR") {
    return res
      .status(400)
      .json({ error: "Ada data wajib yang belum diisi." });
  }

  console.error(`[${req.method} ${req.originalUrl}]`, err);
  return res.status(500).json({
    error: "Terjadi kesalahan pada server. Silakan coba lagi.",
  });
}

module.exports = { notFoundApi, errorHandler };