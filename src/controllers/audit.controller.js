const auditService = require("../services/audit.service");

async function listLogs(req, res) {
  res.json(await auditService.listRecentLogs());
}

module.exports = { listLogs };