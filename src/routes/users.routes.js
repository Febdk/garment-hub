const express = require("express");
const userController = require("../controllers/user.controller");
const { authenticateToken, authorizeRole } = require("../middleware/auth");

const router = express.Router();
const adminOnly = [authenticateToken, authorizeRole("Admin", "admin")];

router.get("/users", adminOnly, userController.listUsers);
router.post("/users", adminOnly, userController.createUser);
router.put("/users/:id", adminOnly, userController.updateUser);
router.delete("/users/:id", adminOnly, userController.deleteUser);

module.exports = router;