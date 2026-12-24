const jwt = require("jsonwebtoken");
const env = require("../config/env");
const HttpError = require("../errors/HttpError");

function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const match = /^Bearer\s+(.+)$/i.exec(authHeader || "");
  if (!match) {
    return next(
      HttpError.unauthorized("Akses ditolak. Token tidak ditemukan."),
    );
  }

  try {
    req.user = jwt.verify(match[1], env.jwt.secret);
    return next();
  } catch (err) {
    return next(
      HttpError.unauthorized("Token tidak valid atau sudah kadaluarsa."),
    );
  }
}

function authorizeRole(...roles) {
  return (req, res, next) => {
    const userRole = req.user && req.user.role ? String(req.user.role).toLowerCase() : "";
    const allowedRoles = roles.map((role) => String(role).toLowerCase());

    if (!req.user || !allowedRoles.includes(userRole)) {
      return next(
        HttpError.forbidden(
          `Akses ditolak. Hanya role ${roles.join(" / ")} yang diizinkan.`,
        ),
      );
    }
    return next();
  };
}

module.exports = { authenticateToken, authorizeRole };