const bcrypt = require("bcryptjs");
const HttpError = require("../errors/HttpError");
const userRepository = require("../repositories/userRepository");
const auditService = require("./audit.service");

async function listUsers() {
  return userRepository.listUsers();
}

async function createUser({ username, password, role, full_name }, actor) {
  const rawPassword = password || "Temp@12345";
  const hashedPassword = await bcrypt.hash(rawPassword, 12);
  const result = await userRepository.createUser({
    username,
    passwordHash: hashedPassword,
    role,
    fullName: full_name,
  });

  await auditService.recordLog(
    actor.username,
    "CREATE_USER",
    `Membuat akun user baru ${username} (${role})`,
  );

  return { message: "Akun User Berhasil Dibuat!", id: result.insertId };
}

async function updateUser(id, { username, password, role, full_name }, actor) {
  let passwordHash = null;
  if (password && String(password).trim() !== "") {
    passwordHash = await bcrypt.hash(String(password).trim(), 12);
  }

  await userRepository.updateUser(id, {
    username,
    role,
    fullName: full_name,
    passwordHash,
  });

  await auditService.recordLog(
    actor.username,
    "UPDATE_USER",
    `Memperbarui data akun ID #${id}`,
  );

  return { message: "Data akun berhasil diperbarui!" };
}

async function deleteUser(id, actor) {
  const result = await userRepository.deleteUser(id);
  if (result.affectedRows === 0) {
    throw HttpError.notFound("Akun user tidak ditemukan.");
  }

  await auditService.recordLog(
    actor.username,
    "DELETE_USER",
    `Menghapus akun ID #${id}`,
  );

  return { message: "Akun berhasil dihapus!" };
}

module.exports = { listUsers, createUser, updateUser, deleteUser };