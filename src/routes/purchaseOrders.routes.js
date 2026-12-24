const express = require("express");
const controller = require("../controllers/purchaseOrder.controller");
const { authenticateToken, authorizeRole } = require("../middleware/auth");

const router = express.Router();
const adminOnly = [authenticateToken, authorizeRole("Admin", "admin")];

router.get("/data", authenticateToken, controller.getData);
router.get("/stats", authenticateToken, controller.getStats);

router.post("/po", adminOnly, controller.createPO);
router.post("/po/bulk", adminOnly, controller.bulkCreatePO);
router.post("/po/bulk-status", adminOnly, controller.bulkUpdateStatus);
router.post("/po/bulk-delete", adminOnly, controller.bulkDeletePOs);
router.put("/po/:id", adminOnly, controller.editPO);
router.put("/po/:id/status", authenticateToken, controller.updateStatus);
router.delete("/po/:id", adminOnly, controller.deletePO);

router.post("/color-placement", authenticateToken, controller.updateColorPlacement);

module.exports = router;