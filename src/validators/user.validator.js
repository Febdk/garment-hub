const HttpError = require("../errors/HttpError");
const { optionalText, requirePositiveInteger, requireText } = require("./common");

const ROLES = new Set(["admin", "helper"]);

function normalizeRole(value, fallback = "helper") {
  const role = String(value || fallback).trim().toLowerCase();
  if (!ROLES.has(role)) {
    throw HttpError.badRequest("Role harus bernilai admin atau helper.");
  }
  return role;
}

function validateCreateUser(body = {}) {
  return {
    username: requireText(body.username, "Username"),
    password: body.password,
    role: normalizeRole(body.role),
    full_name: optionalText(body.full_name),
  };
}

function validateUpdateUser(body = {}) {
  return {
    username: requireText(body.username, "Username"),
    password: body.password,
    role: normalizeRole(body.role),
    full_name: optionalText(body.full_name),
  };
}

function validateUserId(value) {
  return requirePositiveInteger(value, "ID user");
}

module.exports = {
  validateCreateUser,
  validateUpdateUser,
  validateUserId,
};