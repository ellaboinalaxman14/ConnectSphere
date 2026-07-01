const express = require("express");
const {
  getOrCreateConversation,
  getUserConversations,
  getConversationMessages,
  sendDirectMessage,
  markConversationAsRead,
} = require("../controllers/conversationController");
const protect = require("../middleware/authMiddleware");

const router = express.Router();

// All routes are protected
router.use(protect);

// Get all conversations for user
router.get("/", getUserConversations);

// Get or create conversation with user
router.get("/user/:userId", getOrCreateConversation);

// Get messages for conversation
router.get("/:conversationId/messages", getConversationMessages);

// Send message
router.post("/:conversationId/messages", sendDirectMessage);

// Mark as read
router.put("/:conversationId/read", markConversationAsRead);

module.exports = router;
