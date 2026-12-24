const express = require("express");

const authRoutes = require("./auth.routes");
const buyerRoutes = require("./buyers.routes");
const auditRoutes = require("./audit.routes");
const userRoutes = require("./users.routes");
const purchaseOrderRoutes = require("./purchaseOrders.routes");
const cartonRoutes = require("./cartons.routes");
const qtyVerificationRoutes = require("./qtyVerifications.routes");

const router = express.Router();

router.use(authRoutes);
router.use(buyerRoutes);
router.use(auditRoutes);
router.use(userRoutes);
router.use(purchaseOrderRoutes);
router.use(cartonRoutes);
router.use(qtyVerificationRoutes);

module.exports = router;