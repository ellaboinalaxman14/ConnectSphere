const express = require("express");
const {
  getCurrentUser,
  getUserById, // ✅ ADDED
  getUserByUsername,
  searchUsers,
  updateProfile,
  updateAvatar,
  getOnlineUsers,
  checkUsernameAvailability,
} = require("../controllers/userController");
const protect = require("../middleware/authMiddleware");
const upload = require("../middleware/upload");

const router = express.Router();

// Protected routes
router.get("/me", protect, getCurrentUser);
router.get("/online", protect, getOnlineUsers);
router.get("/search", protect, searchUsers);
router.get(
  "/username/:username/availability",
  protect,
  checkUsernameAvailability,
);

// ✅ ADD THIS LINE - Get user by ID (must be after /me and /search)
router.get("/:id", protect, getUserById);

// Get user by username (must be after /:id to avoid conflict with /me)
router.get("/username/:username", protect, getUserByUsername);

router.put("/profile", protect, updateProfile);
router.post("/avatar", protect, upload.single("avatar"), updateAvatar);

module.exports = router;
