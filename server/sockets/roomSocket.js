// Import chatSocket
const chatSocket = require("./chatSocket");
const User = require("../models/User");

// In-memory storage for rooms
const rooms = {};

const roomSocket = (io) => {
  io.on("connection", (socket) => {
    console.log(`🟢 User Connected: ${socket.id}`);

    // ============= INITIALIZE CHAT SOCKET =============
    chatSocket(io, socket);

    // ============= SEND CONNECTION CONFIRMATION =============
    socket.emit("connected", {
      socketId: socket.id,
      message: "Connected to server!",
    });

    // ============= ROOM MANAGEMENT =============

    // -------- JOIN ROOM --------
    socket.on("join-room", ({ roomId, userName }) => {
      try {
        if (!roomId || !userName) {
          socket.emit("error", {
            message: "Room ID and User Name are required",
          });
          return;
        }

        socket.join(roomId);
        console.log(`👤 ${userName} (${socket.id}) joined room: ${roomId}`);

        if (!rooms[roomId]) {
          rooms[roomId] = [];
        }

        const existingUser = rooms[roomId].find(
          (user) => user.socketId === socket.id,
        );

        if (!existingUser) {
          rooms[roomId].push({
            socketId: socket.id,
            userName: userName,
            joinedAt: new Date().toISOString(),
          });
        }

        socket.data.roomId = roomId;
        socket.data.userName = userName;

        io.to(roomId).emit("room-users", rooms[roomId]);

        socket.to(roomId).emit("user-joined", {
          userId: socket.id,
          userName: userName,
          roomId: roomId,
        });

        socket.emit("join-success", {
          roomId,
          userName,
          users: rooms[roomId],
        });

        console.log(`📊 Room ${roomId} has ${rooms[roomId].length} users`);
      } catch (error) {
        console.error("Join room error:", error);
        socket.emit("error", { message: "Failed to join room" });
      }
    });

    // -------- LEAVE ROOM --------
    socket.on("leave-room", ({ roomId }) => {
      try {
        if (!roomId) {
          socket.emit("error", { message: "Room ID is required" });
          return;
        }

        socket.to(roomId).emit("user-left", {
          socketId: socket.id,
          userName: socket.data.userName || "Anonymous",
          roomId: roomId,
        });

        console.log(
          `👋 ${socket.data.userName || "User"} (${socket.id}) left room: ${roomId}`,
        );
        handleUserLeave(socket, roomId);
      } catch (error) {
        console.error("Leave room error:", error);
        socket.emit("error", { message: "Failed to leave room" });
      }
    });

    // -------- DISCONNECT --------
    socket.on("disconnect", async () => {
      try {
        console.log(`🔴 User Disconnected: ${socket.id}`);

        for (const roomId in rooms) {
          const userLeft = rooms[roomId].find(
            (user) => user.socketId === socket.id,
          );

          if (userLeft) {
            console.log(`👋 ${userLeft.userName} left room: ${roomId}`);
            socket.to(roomId).emit("user-left", {
              socketId: socket.id,
              userName: userLeft.userName,
              roomId: roomId,
            });
            handleUserLeave(socket, roomId);
          }
        }
      } catch (error) {
        console.error("Disconnect error:", error);
      }
    });

    // ============= CHAT EVENTS =============

    socket.on("typing", ({ roomId, userName, isTyping }) => {
      try {
        socket.to(roomId).emit("user-typing", {
          userName: userName || socket.data.userName || "Anonymous",
          isTyping,
        });
      } catch (error) {
        console.error("Typing indicator error:", error);
      }
    });

    socket.on("send-message", ({ roomId, message, userName }) => {
      try {
        const messageData = {
          id: Date.now(),
          message,
          userName: userName || socket.data.userName || "Anonymous",
          timestamp: new Date().toISOString(),
          socketId: socket.id,
        };
        io.to(roomId).emit("receive-message", messageData);
        console.log(
          `💬 Message from ${messageData.userName} in room ${roomId}`,
        );
      } catch (error) {
        console.error("Send message error:", error);
        socket.emit("error", { message: "Failed to send message" });
      }
    });

    // ============= WEBRTC SIGNALING =============

    socket.on("offer", (data) => {
      try {
        const { roomId, offer, targetSocketId, userName } = data;
        console.log(`📤 Offer from ${socket.id} in room ${roomId}`);

        if (targetSocketId) {
          socket.to(targetSocketId).emit("offer", {
            offer: offer,
            userName: userName || socket.data.userName || "Remote User",
            roomId: roomId,
            fromSocketId: socket.id,
            targetSocketId: targetSocketId,
          });
        } else {
          socket.to(roomId).emit("offer", {
            offer: offer,
            userName: userName || socket.data.userName || "Remote User",
            roomId: roomId,
            fromSocketId: socket.id,
          });
        }
      } catch (error) {
        console.error("Offer error:", error);
        socket.emit("error", { message: "Failed to send offer" });
      }
    });

    socket.on("answer", (data) => {
      try {
        const { roomId, answer, targetSocketId, userName } = data;
        console.log(`📤 Answer from ${socket.id} in room ${roomId}`);

        if (targetSocketId) {
          socket.to(targetSocketId).emit("answer", {
            answer: answer,
            userName: userName || socket.data.userName || "Remote User",
            roomId: roomId,
            fromSocketId: socket.id,
            targetSocketId: targetSocketId,
          });
        } else {
          socket.to(roomId).emit("answer", {
            answer: answer,
            userName: userName || socket.data.userName || "Remote User",
            roomId: roomId,
            fromSocketId: socket.id,
          });
        }
      } catch (error) {
        console.error("Answer error:", error);
        socket.emit("error", { message: "Failed to send answer" });
      }
    });

    socket.on("ice-candidate", (data) => {
      try {
        const { roomId, candidate, targetSocketId } = data;
        console.log(`🧊 ICE candidate from ${socket.id} in room ${roomId}`);

        if (targetSocketId) {
          socket.to(targetSocketId).emit("ice-candidate", {
            candidate: candidate,
            roomId: roomId,
            fromSocketId: socket.id,
            targetSocketId: targetSocketId,
          });
        } else {
          socket.to(roomId).emit("ice-candidate", {
            candidate: candidate,
            roomId: roomId,
            fromSocketId: socket.id,
          });
        }
      } catch (error) {
        console.error("ICE candidate error:", error);
        socket.emit("error", { message: "Failed to send ICE candidate" });
      }
    });

    // ============= SCREEN SHARING EVENTS =============

    socket.on("screen-share-start", ({ roomId, userName }) => {
      try {
        console.log(
          `🖥️ ${userName || socket.data.userName || "Anonymous"} started screen sharing in room ${roomId}`,
        );

        socket.data.isSharing = true;

        socket.to(roomId).emit("screen-share-start", {
          userId: socket.id,
          socketId: socket.id,
          userName: userName || socket.data.userName || "Anonymous",
          roomId: roomId,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error("Screen share start error:", error);
        socket.emit("error", { message: "Failed to start screen sharing" });
      }
    });

    socket.on("screen-share-stop", ({ roomId }) => {
      try {
        console.log(`🖥️ Screen sharing stopped in room ${roomId}`);

        socket.data.isSharing = false;

        socket.to(roomId).emit("screen-share-stop", {
          userId: socket.id,
          socketId: socket.id,
          roomId: roomId,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error("Screen share stop error:", error);
        socket.emit("error", { message: "Failed to stop screen sharing" });
      }
    });

    // ============= FILE SHARING EVENTS =============

    socket.on("file-shared", ({ roomId, file }) => {
      try {
        console.log(
          `📁 File shared in room ${roomId} by ${socket.data.userName || "Anonymous"}`,
        );

        io.to(roomId).emit("file-shared", {
          file: file,
          roomId: roomId,
          uploadedBy: socket.data.userName || "Anonymous",
          uploadedById: socket.id,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error("File share error:", error);
        socket.emit("error", { message: "Failed to share file" });
      }
    });

    socket.on("file-deleted", ({ roomId, fileId }) => {
      try {
        console.log(
          `📁 File deleted in room ${roomId} by ${socket.data.userName || "Anonymous"}`,
        );

        io.to(roomId).emit("file-deleted", {
          fileId: fileId,
          roomId: roomId,
          deletedBy: socket.data.userName || "Anonymous",
          deletedById: socket.id,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error("File delete error:", error);
        socket.emit("error", { message: "Failed to delete file" });
      }
    });

    // ============= WHITEBOARD EVENTS =============

    socket.on("draw", (data) => {
      try {
        const { roomId, path, userName, color, brushSize } = data;
        socket.to(roomId).emit("draw", {
          path: path,
          userName: userName || socket.data.userName || "Anonymous",
          color: color,
          brushSize: brushSize,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error("Draw error:", error);
        socket.emit("error", { message: "Failed to process draw" });
      }
    });

    socket.on("shape-added", (data) => {
      try {
        const { roomId, shape, userName } = data;
        socket.to(roomId).emit("shape-added", {
          shape: shape,
          userName: userName || socket.data.userName || "Anonymous",
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error("Shape added error:", error);
        socket.emit("error", { message: "Failed to add shape" });
      }
    });

    socket.on("shape-removed", (data) => {
      try {
        const { roomId, shapeId, userName } = data;
        socket.to(roomId).emit("shape-removed", {
          shapeId: shapeId,
          userName: userName || socket.data.userName || "Anonymous",
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error("Shape removed error:", error);
        socket.emit("error", { message: "Failed to remove shape" });
      }
    });

    socket.on("clear-board", (data) => {
      try {
        const { roomId, userName } = data;
        socket.to(roomId).emit("clear-board", {
          userName: userName || socket.data.userName || "Anonymous",
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error("Clear board error:", error);
        socket.emit("error", { message: "Failed to clear board" });
      }
    });

    // ============= MEETING CONTROLS =============

    socket.on("mute-all", ({ roomId }) => {
      try {
        socket.to(roomId).emit("mute-all", {
          userId: socket.id,
          userName: socket.data.userName || "Anonymous",
        });
      } catch (error) {
        console.error("Mute all error:", error);
      }
    });

    socket.on("raise-hand", ({ roomId }) => {
      try {
        socket.to(roomId).emit("hand-raised", {
          userId: socket.id,
          userName: socket.data.userName || "Anonymous",
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error("Raise hand error:", error);
      }
    });

    socket.on("lower-hand", ({ roomId }) => {
      try {
        socket.to(roomId).emit("hand-lowered", {
          userId: socket.id,
          userName: socket.data.userName || "Anonymous",
        });
      } catch (error) {
        console.error("Lower hand error:", error);
      }
    });
  });
};

// ============= HELPER FUNCTIONS =============

const handleUserLeave = (socket, roomId) => {
  if (!rooms[roomId]) return;

  rooms[roomId] = rooms[roomId].filter((user) => user.socketId !== socket.id);

  if (rooms[roomId].length === 0) {
    delete rooms[roomId];
    console.log(`🗑️ Room ${roomId} deleted (empty)`);
  } else {
    io.to(roomId).emit("room-users", rooms[roomId]);
  }

  socket.leave(roomId);
  delete socket.data.roomId;
  delete socket.data.userName;
  delete socket.data.isSharing;
};

// ============= DEBUG FUNCTIONS =============

roomSocket.getRooms = () => rooms;
roomSocket.getRoom = (roomId) => rooms[roomId];
roomSocket.getRoomCount = () => Object.keys(rooms).length;
roomSocket.getRoomUsers = (roomId) => rooms[roomId] || [];

roomSocket.clearRooms = () => {
  Object.keys(rooms).forEach((key) => delete rooms[key]);
  console.log("🧹 All rooms cleared");
};

module.exports = roomSocket;
