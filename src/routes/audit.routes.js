const express = require("express");
const auditController = require("../controllers/audit.controller");
const { authenticateToken, authorizeRole } = require("../middleware/auth");

const router = express.Router();

router.get(
  "/logs",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  auditController.listLogs,
);

module.exports = router;