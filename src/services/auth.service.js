const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const env = require("../config/env");
const HttpError = require("../errors/HttpError");
const userRepository = require("../repositories/userRepository");
const auditService = require("./audit.service");

async function login({ username, password }) {
  if (!username || !password) {
    throw HttpError.badRequest("Username dan password wajib diisi!");
  }

  const user = await userRepository.findByUsername(username);
  if (!user) {
    throw HttpError.unauthorized("Username atau password tidak ditemukan!");
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw HttpError.unauthorized("Username atau password tidak ditemukan!");
  }

  const tokenPayload = {
    id: user.id,
    username: user.username,
    role: user.role,
    full_name: user.full_name,
  };
  const token = jwt.sign(tokenPayload, env.jwt.secret, {
    expiresIn: env.jwt.expiresIn,
  });

  await auditService.recordLog(
    user.username,
    "LOGIN",
    `User ${user.username} (${user.role}) berhasil masuk.`,
  );

  return {
    message: "Login Berhasil!",
    token,
    user: tokenPayload,
  };
}

function verifyToken(user) {
  return { valid: true, user };
}

module.exports = { login, verifyToken };