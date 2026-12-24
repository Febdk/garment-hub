const express = require("express");
const controller = require("../controllers/qtyVerification.controller");
const { authenticateToken, authorizeRole } = require("../middleware/auth");

const router = express.Router();

router.get("/qty-verifications", authenticateToken, controller.list);
router.post("/qty-verifications", authenticateToken, controller.request);
router.put(
  "/qty-verifications/:id/resolve",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  controller.resolve,
);
router.put(
  "/qty-verifications/:id/acknowledge",
  authenticateToken,
  controller.acknowledge,
);

module.exports = router;