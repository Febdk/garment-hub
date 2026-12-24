const express = require("express");
const authController = require("../controllers/auth.controller");
const { authenticateToken } = require("../middleware/auth");
const { loginLimiter } = require("../middleware/rateLimit");

const router = express.Router();

router.post("/login", loginLimiter, authController.login);
router.get("/verify-token", authenticateToken, authController.verifyToken);

module.exports = router;