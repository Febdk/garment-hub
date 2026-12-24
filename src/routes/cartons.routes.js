const express = require("express");
const controller = require("../controllers/carton.controller");
const { authenticateToken, authorizeRole } = require("../middleware/auth");

const router = express.Router();
const adminOnly = [authenticateToken, authorizeRole("Admin", "admin")];

router.post("/cartons/in", authenticateToken, controller.recordIn);
router.post("/cartons/out", authenticateToken, controller.recordOut);
router.get("/cartons/ledger", authenticateToken, controller.getLedger);
router.post("/cartons/transfer", adminOnly, controller.transferCartons);
router.put("/cartons/:id", adminOnly, controller.correctMovement);
router.post("/cartons/:id/void", adminOnly, controller.voidMovement);
router.get("/po/:id/movements", authenticateToken, controller.getMovements);

module.exports = router;