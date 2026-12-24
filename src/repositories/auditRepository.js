const { db } = require("../db/pool");

async function insertLog(username, action, details, executor = db) {
  await executor.query(
    "INSERT INTO audit_logs (username, action, details) VALUES (?, ?, ?)",
    [username || "System", action, details],
  );
}

async function listRecentLogs(limit = 100, executor = db) {
  const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 100;
  const [rows] = await executor.query(
    "SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?",
    [safeLimit],
  );
  return rows;
}

module.exports = { insertLog, listRecentLogs };