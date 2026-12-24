const express = require("express");
const buyerController = require("../controllers/buyer.controller");
const { authenticateToken, authorizeRole } = require("../middleware/auth");

const router = express.Router();

router.get("/buyers", buyerController.listBuyers);
router.put(
  "/buyers/logo",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  buyerController.updateBuyerLogo,
);

module.exports = router;