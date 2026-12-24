const auditRepository = require("../repositories/auditRepository");

async function recordLog(username, action, details) {
  try {
    await auditRepository.insertLog(username, action, details);
  } catch (err) {
    console.error("Gagal merekam audit log:", err.message);
  }
}

async function listRecentLogs() {
  return auditRepository.listRecentLogs(100);
}

module.exports = { recordLog, listRecentLogs };