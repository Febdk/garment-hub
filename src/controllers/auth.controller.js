const authService = require("../services/auth.service");
const { validateLoginPayload } = require("../validators/auth.validator");

async function login(req, res) {
  const payload = validateLoginPayload(req.body || {});
  const result = await authService.login(payload);
  res.json(result);
}

function verifyToken(req, res) {
  res.json(authService.verifyToken(req.user));
}

module.exports = { login, verifyToken };