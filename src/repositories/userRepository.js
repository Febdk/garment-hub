const { db } = require("../db/pool");

async function findByUsername(username, executor = db) {
  const [rows] = await executor.query(
    `SELECT id, username, password, role, full_name FROM users WHERE username = ?`,
    [username],
  );
  return rows[0] || null;
}

async function listUsers(executor = db) {
  const [rows] = await executor.query(
    "SELECT id, username, role, full_name, created_at FROM users ORDER BY id DESC",
  );
  return rows;
}

async function createUser({ username, passwordHash, role, fullName }, executor = db) {
  const [result] = await executor.query(
    `INSERT INTO users (username, password, role, full_name) VALUES (?, ?, ?, ?)`,
    [username, passwordHash, role, fullName],
  );
  return result;
}

async function updateUser(id, { username, role, fullName, passwordHash }, executor = db) {
  let query = "UPDATE users SET username = ?, role = ?, full_name = ?";
  const params = [username, role, fullName];
  if (passwordHash) {
    query += ", password = ?";
    params.push(passwordHash);
  }
  query += " WHERE id = ?";
  params.push(id);
  const [result] = await executor.query(query, params);
  return result;
}

async function deleteUser(id, executor = db) {
  const [result] = await executor.query("DELETE FROM users WHERE id = ?", [id]);
  return result;
}

async function hasAnyUser(executor = db) {
  const [rows] = await executor.query("SELECT id FROM users LIMIT 1");
  return rows.length > 0;
}

async function insertDefaultUsers(adminHash, helperHash, executor = db) {
  const [result] = await executor.query(
    `INSERT IGNORE INTO users (id, username, password, role, full_name) VALUES
     (1, 'admin', ?, 'admin', 'Administrator Utama'),
     (2, 'helper', ?, 'helper', 'Helper Boy Warehouse')`,
    [adminHash, helperHash],
  );
  return result;
}

module.exports = {
  findByUsername,
  listUsers,
  createUser,
  updateUser,
  deleteUser,
  hasAnyUser,
  insertDefaultUsers,
};