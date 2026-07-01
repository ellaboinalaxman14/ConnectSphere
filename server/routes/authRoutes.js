const express = require("express");
const {
  registerUser,
  loginUser,
  getMe, // Add this import
} = require("../controllers/authController");
const protect = require("../middleware/authMiddleware");

const router = express.Router();

// Public routes
router.post("/register", registerUser);
router.post("/login", loginUser);

// Private routes
router.get("/me", protect, getMe); // This is now properly defined

module.exports = router;
