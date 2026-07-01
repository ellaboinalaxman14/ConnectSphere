const express = require("express");
const Message = require("../models/Message");

const router = express.Router();

// -------- GET MESSAGES BY ROOM --------
router.get("/:roomId", async (req, res) => {
  try {
    const { roomId } = req.params;
    const { limit = 50, before } = req.query;

    const query = { roomId };
    if (before) {
      query.createdAt = { $lt: new Date(before) };
    }

    const messages = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .lean();

    res.status(200).json({
      success: true,
      messages: messages.reverse(), // Chronological order
      count: messages.length,
    });
  } catch (error) {
    console.error("Get messages error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get messages",
    });
  }
});

// -------- GET LATEST MESSAGES --------
router.get("/:roomId/latest", async (req, res) => {
  try {
    const { roomId } = req.params;
    const { limit = 20 } = req.query;

    const messages = await Message.find({ roomId })
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .lean();

    res.status(200).json({
      success: true,
      messages: messages.reverse(),
      count: messages.length,
    });
  } catch (error) {
    console.error("Get latest messages error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get latest messages",
    });
  }
});

// -------- DELETE ALL MESSAGES IN ROOM (Admin only - future) --------
router.delete("/:roomId", async (req, res) => {
  try {
    const { roomId } = req.params;

    await Message.deleteMany({ roomId });

    res.status(200).json({
      success: true,
      message: "All messages deleted",
    });
  } catch (error) {
    console.error("Delete messages error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete messages",
    });
  }
});

module.exports = router;
