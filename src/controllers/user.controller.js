const userService = require("../services/user.service");
const {
  validateCreateUser,
  validateUpdateUser,
  validateUserId,
} = require("../validators/user.validator");

async function listUsers(req, res) {
  res.json(await userService.listUsers());
}

async function createUser(req, res) {
  const payload = validateCreateUser(req.body || {});
  res.json(await userService.createUser(payload, req.user));
}

async function updateUser(req, res) {
  const id = validateUserId(req.params.id);
  const payload = validateUpdateUser(req.body || {});
  res.json(await userService.updateUser(id, payload, req.user));
}

async function deleteUser(req, res) {
  const id = validateUserId(req.params.id);
  res.json(await userService.deleteUser(id, req.user));
}

module.exports = { listUsers, createUser, updateUser, deleteUser };