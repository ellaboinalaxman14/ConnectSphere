const Message = require("../models/Message");

const chatSocket = (io, socket) => {
  // -------- SEND MESSAGE --------
  socket.on("send-message", async (data) => {
    try {
      const { roomId, sender, senderId, text, type } = data;

      // Validate
      if (!roomId || !sender || !text) {
        socket.emit("error", { message: "Missing required fields" });
        return;
      }

      // Create message in database
      const message = await Message.create({
        roomId,
        sender,
        senderId: senderId || socket.id,
        text: text.trim(),
        type: type || "text",
      });

      // Populate sender info
      const populatedMessage = await Message.findById(message._id);

      // Broadcast to room
      io.to(roomId).emit("receive-message", populatedMessage);

      console.log(
        `💬 Message from ${sender} in room ${roomId}: ${text.substring(0, 50)}...`,
      );
    } catch (error) {
      console.error("Send message error:", error);
      socket.emit("error", { message: "Failed to send message" });
    }
  });

  // -------- TYPING INDICATOR --------
  socket.on("typing", ({ roomId, userName, isTyping }) => {
    try {
      socket.to(roomId).emit("user-typing", {
        userName: userName || "Anonymous",
        isTyping: isTyping !== undefined ? isTyping : true,
        socketId: socket.id,
      });
    } catch (error) {
      console.error("Typing indicator error:", error);
    }
  });

  // -------- GET MESSAGE HISTORY --------
  socket.on("get-message-history", async ({ roomId, limit = 50, before }) => {
    try {
      const query = { roomId };
      if (before) {
        query.createdAt = { $lt: new Date(before) };
      }

      const messages = await Message.find(query)
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();

      socket.emit("message-history", {
        messages: messages.reverse(), // Return in chronological order
        hasMore: messages.length === limit,
      });
    } catch (error) {
      console.error("Get message history error:", error);
      socket.emit("error", { message: "Failed to get message history" });
    }
  });

  // -------- DELETE MESSAGE (for future) --------
  socket.on("delete-message", async ({ messageId, roomId, senderId }) => {
    try {
      const message = await Message.findById(messageId);

      if (!message) {
        socket.emit("error", { message: "Message not found" });
        return;
      }

      // Only allow sender to delete
      if (message.senderId !== senderId) {
        socket.emit("error", {
          message: "Not authorized to delete this message",
        });
        return;
      }

      await Message.findByIdAndDelete(messageId);

      io.to(roomId).emit("message-deleted", {
        messageId,
        roomId,
      });

      console.log(`🗑️ Message ${messageId} deleted by ${senderId}`);
    } catch (error) {
      console.error("Delete message error:", error);
      socket.emit("error", { message: "Failed to delete message" });
    }
  });

  // -------- EDIT MESSAGE (for future) --------
  socket.on("edit-message", async ({ messageId, roomId, text, senderId }) => {
    try {
      const message = await Message.findById(messageId);

      if (!message) {
        socket.emit("error", { message: "Message not found" });
        return;
      }

      if (message.senderId !== senderId) {
        socket.emit("error", {
          message: "Not authorized to edit this message",
        });
        return;
      }

      message.text = text.trim();
      message.edited = true;
      message.editedAt = new Date();
      await message.save();

      io.to(roomId).emit("message-edited", {
        messageId,
        text: message.text,
        editedAt: message.editedAt,
        roomId,
      });

      console.log(`✏️ Message ${messageId} edited by ${senderId}`);
    } catch (error) {
      console.error("Edit message error:", error);
      socket.emit("error", { message: "Failed to edit message" });
    }
  });
};

module.exports = chatSocket;
