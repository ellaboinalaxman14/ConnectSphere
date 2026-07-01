const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const User = require("../models/User");

// ============= GET OR CREATE CONVERSATION =============
const getOrCreateConversation = async (req, res) => {
  try {
    const { userId } = req.params;
    const currentUserId = req.user.id;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required",
      });
    }

    // Check if user exists
    const otherUser = await User.findById(userId);
    if (!otherUser) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Find or create conversation
    const conversation = await Conversation.findOrCreateDirect(
      currentUserId,
      userId,
    );

    // Populate participants
    await conversation.populate(
      "participants",
      "name username avatar isOnline lastSeen",
    );

    res.status(200).json({
      success: true,
      conversation,
    });
  } catch (error) {
    console.error("Get or create conversation error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ============= GET USER CONVERSATIONS =============
const getUserConversations = async (req, res) => {
  try {
    const userId = req.user.id;

    const conversations = await Conversation.find({
      participants: userId,
    })
      .populate("participants", "name username avatar isOnline lastSeen")
      .populate("lastMessage")
      .sort({ lastMessageAt: -1 });

    res.status(200).json({
      success: true,
      conversations,
    });
  } catch (error) {
    console.error("Get conversations error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ============= GET CONVERSATION MESSAGES =============
const getConversationMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { limit = 50, before } = req.query;

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    // Check if user is part of conversation
    if (!conversation.participants.includes(req.user.id)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized",
      });
    }

    const query = { conversationId };
    if (before) {
      query.createdAt = { $lt: new Date(before) };
    }

    const messages = await Message.find(query)
      .populate("sender", "name username avatar")
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .lean();

    // Mark messages as read
    await Message.updateMany(
      {
        conversationId,
        sender: { $ne: req.user.id },
        isRead: false,
      },
      {
        $set: { isRead: true },
        $addToSet: { readBy: req.user.id },
      },
    );

    res.status(200).json({
      success: true,
      messages: messages.reverse(),
      count: messages.length,
    });
  } catch (error) {
    console.error("Get messages error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ============= SEND DIRECT MESSAGE =============
const sendDirectMessage = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { text } = req.body;
    const userId = req.user.id;

    if (!text || !text.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message text is required",
      });
    }

    // Check conversation
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    // Check if user is part of conversation
    if (!conversation.participants.includes(userId)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized",
      });
    }

    // Create message
    const message = await Message.create({
      conversationId,
      sender: userId,
      text: text.trim(),
    });

    // Update conversation
    conversation.lastMessage = message._id;
    conversation.lastMessageAt = new Date();

    // Update unread counts for other participants
    const unreadCounts = conversation.unreadCounts || {};
    conversation.participants.forEach((participantId) => {
      if (participantId.toString() !== userId.toString()) {
        unreadCounts[participantId.toString()] =
          (unreadCounts[participantId.toString()] || 0) + 1;
      }
    });
    conversation.unreadCounts = unreadCounts;

    await conversation.save();

    // Populate message
    await message.populate("sender", "name username avatar");

    // Emit socket event
    const io = req.app.get("io");
    if (io) {
      io.to(`conversation_${conversationId}`).emit("new-message", message);

      // Notify each participant
      conversation.participants.forEach((participantId) => {
        if (participantId.toString() !== userId.toString()) {
          io.to(`user_${participantId}`).emit("conversation-updated", {
            conversationId,
            message,
          });
        }
      });
    }

    res.status(201).json({
      success: true,
      message,
    });
  } catch (error) {
    console.error("Send message error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ============= MARK CONVERSATION AS READ =============
const markConversationAsRead = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user.id;

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    // Update unread counts
    const unreadCounts = conversation.unreadCounts || {};
    unreadCounts[userId.toString()] = 0;
    conversation.unreadCounts = unreadCounts;
    await conversation.save();

    // Mark messages as read
    await Message.updateMany(
      {
        conversationId,
        sender: { $ne: userId },
        isRead: false,
      },
      {
        $set: { isRead: true },
        $addToSet: { readBy: userId },
      },
    );

    res.status(200).json({
      success: true,
      message: "Conversation marked as read",
    });
  } catch (error) {
    console.error("Mark as read error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

module.exports = {
  getOrCreateConversation,
  getUserConversations,
  getConversationMessages,
  sendDirectMessage,
  markConversationAsRead,
};
