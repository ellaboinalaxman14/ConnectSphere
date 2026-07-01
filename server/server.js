const dotenv = require("dotenv");
const http = require("http");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const User = require("./models/User");

dotenv.config();

const app = require("./app");
const connectDB = require("./config/db");
const roomSocket = require("./sockets/roomSocket");

// Connect to MongoDB
connectDB();

// Create HTTP server
const server = http.createServer(app);

// ============= ONLINE USERS TRACKING =============
const onlineUsers = new Map(); // userId -> socketId

// ============= SOCKET.IO CONFIGURATION =============

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
    credentials: true,
  },
  transports: ["polling", "websocket"],
  allowEIO3: true,
  pingTimeout: 60000,
  pingInterval: 25000,
});

console.log("🔌 Socket.io configured with CORS: http://localhost:5173");

// ============= SOCKET AUTHENTICATION MIDDLEWARE =============

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      console.log("❌ Socket connection rejected: No token provided");
      return next(new Error("Unauthorized: No token provided"));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id);
    if (!user) {
      console.log("❌ Socket connection rejected: User not found");
      return next(new Error("Unauthorized: User not found"));
    }

    socket.userId = decoded.id;
    socket.data.userId = decoded.id;
    socket.data.userName = user.name;
    socket.data.user = user;

    console.log(
      `🔐 Socket authenticated for user: ${user.name} (${decoded.id})`,
    );
    next();
  } catch (error) {
    console.log("❌ Socket authentication failed:", error.message);
    next(new Error("Unauthorized: Invalid token"));
  }
});

// ============= CONNECTION HANDLER =============

io.on("connection", async (socket) => {
  console.log(`🟢 Socket connected: ${socket.id}`);

  // ============= USER-ONLINE EVENT =============
  socket.on("user-online", async () => {
    try {
      const userId = socket.userId;
      if (!userId) {
        console.log("❌ No userId found for socket:", socket.id);
        return;
      }

      console.log(`📤 USER-ONLINE received for: ${userId}`);

      // ✅ Store in online users map
      onlineUsers.set(userId, socket.id);
      console.log(
        `📝 User ${userId} is now online (${onlineUsers.size} total)`,
      );
      console.log("📊 Online users:", [...onlineUsers.keys()]);

      // ✅ UPDATE DATABASE
      const updatedUser = await User.findByIdAndUpdate(
        userId,
        {
          isOnline: true,
          lastSeen: new Date(),
        },
        { new: true },
      ).select("name username avatar isOnline lastSeen");

      console.log(`✅ Database updated: ${updatedUser?.name} isOnline = true`);

      // ✅ Broadcast to all connected users
      io.emit("user-status-change", {
        userId,
        isOnline: true,
        lastSeen: new Date(),
        user: updatedUser,
      });

      // ✅ Send updated online users list
      const onlineUsersList = await User.find({
        isOnline: true,
        _id: { $ne: userId },
      }).select("name username avatar isOnline lastSeen");

      io.emit("online-users-update", onlineUsersList);

      console.log(`🟢 User ${updatedUser?.name || userId} is now online`);
    } catch (error) {
      console.error("❌ User online update error:", error);
    }
  });

  // ============= USER-OFFLINE EVENT =============
  socket.on("user-offline", async () => {
    try {
      const userId = socket.userId;
      if (!userId) return;

      console.log(`📤 USER-OFFLINE received for: ${userId}`);

      // ✅ Remove from online users map
      onlineUsers.delete(userId);
      console.log(
        `📝 User ${userId} removed from online users (${onlineUsers.size} total)`,
      );

      // ✅ UPDATE DATABASE
      const updatedUser = await User.findByIdAndUpdate(
        userId,
        {
          isOnline: false,
          lastSeen: new Date(),
        },
        { new: true },
      ).select("name username avatar isOnline lastSeen");

      console.log(`✅ Database updated: ${updatedUser?.name} isOnline = false`);

      // ✅ Broadcast to all connected users
      io.emit("user-status-change", {
        userId,
        isOnline: false,
        lastSeen: new Date(),
        user: updatedUser,
      });

      // ✅ Send updated online users list
      const onlineUsersList = await User.find({
        isOnline: true,
        _id: { $ne: userId },
      }).select("name username avatar isOnline lastSeen");

      io.emit("online-users-update", onlineUsersList);

      console.log(`🔴 User ${updatedUser?.name || userId} is now offline`);
    } catch (error) {
      console.error("❌ User offline update error:", error);
    }
  });

  // ============= SEND CONNECTION CONFIRMATION =============
  socket.emit("connected", {
    socketId: socket.id,
    userId: socket.userId,
    message: "Connected to server!",
  });

  // ============= SEND ONLINE USERS LIST ON CONNECTION =============
  try {
    const onlineUsersList = await User.find({
      isOnline: true,
      _id: { $ne: socket.userId },
    }).select("name username avatar isOnline lastSeen");

    socket.emit("online-users-update", onlineUsersList);
    console.log(
      `📤 Sent ${onlineUsersList.length} online users to ${socket.id}`,
    );
  } catch (error) {
    console.error("Error fetching online users:", error);
  }

  // ============= GET ONLINE USERS (Manual Refresh) =============
  socket.on("get-online-users", async () => {
    try {
      const onlineUsersList = await User.find({
        isOnline: true,
        _id: { $ne: socket.userId },
      }).select("name username avatar isOnline lastSeen");

      socket.emit("online-users-update", onlineUsersList);
    } catch (error) {
      console.error("Error getting online users:", error);
    }
  });

  // ============= DIRECT CALL SIGNALING =============

  // -------- CALL USER (Caller initiates) --------
  socket.on("call-user", (data) => {
    try {
      console.log("📞 [SERVER] CALL REQUEST RECEIVED:", data);

      const { receiverId, type, offer } = data;
      const callerId = socket.userId;
      const callerName = socket.data.userName;

      if (!callerId) {
        console.log("❌ [SERVER] No callerId found");
        socket.emit("call-error", { message: "Caller not authenticated" });
        return;
      }

      if (!receiverId) {
        console.log("❌ [SERVER] No receiverId provided");
        socket.emit("call-error", { message: "No receiver specified" });
        return;
      }

      console.log(
        `📞 [SERVER] ${callerName} (${callerId}) is calling ${receiverId} (${type})`,
      );

      // ✅ Check if receiver is online
      const receiverSocketId = onlineUsers.get(receiverId);
      console.log(
        `🔍 [SERVER] Receiver ${receiverId} socket ID: ${receiverSocketId || "NOT FOUND"}`,
      );
      console.log(`📊 [SERVER] Current online users:`, [...onlineUsers.keys()]);

      if (!receiverSocketId) {
        console.log(`❌ [SERVER] User ${receiverId} is not online`);
        socket.emit("call-error", {
          message: "User is not online",
        });
        return;
      }

      // ✅ Send incoming call to receiver
      const callData = {
        callerId,
        callerName,
        type,
        offer,
        timestamp: new Date().toISOString(),
      };

      console.log(
        `📤 [SERVER] Sending incoming-call to ${receiverId} (${receiverSocketId})`,
      );
      io.to(receiverSocketId).emit("incoming-call", callData);
      console.log(`✅ [SERVER] Incoming call sent to ${receiverId}`);
    } catch (error) {
      console.error("❌ [SERVER] Call user error:", error);
      socket.emit("call-error", { message: "Failed to initiate call" });
    }
  });

  // -------- ACCEPT CALL (Receiver accepts) --------
  socket.on("accept-call", async (data) => {
    try {
      const { callerId, answer } = data;
      const receiverId = socket.userId;
      const receiverName = socket.data.userName;

      console.log(
        `✅ [SERVER] ACCEPT CALL: ${receiverName} (${receiverId}) accepted call from ${callerId}`,
      );
      console.log(`✅ [SERVER] Caller ID: ${callerId}`);
      console.log(`✅ [SERVER] Receiver ID: ${receiverId}`);
      console.log(`✅ [SERVER] Answer:`, answer ? "Received" : "No answer");

      // ✅ Find caller's socket ID
      const callerSocketId = onlineUsers.get(callerId);
      console.log(
        `✅ [SERVER] Caller socket ID: ${callerSocketId || "NOT FOUND"}`,
      );

      if (!callerSocketId) {
        console.log(`❌ [SERVER] Caller ${callerId} is no longer online`);
        socket.emit("call-error", { message: "Caller is no longer online" });
        return;
      }

      // ✅ Send accept to caller with answer
      io.to(callerSocketId).emit("call-accepted", {
        receiverId,
        receiverName,
        answer,
        timestamp: new Date().toISOString(),
      });

      console.log(`✅ [SERVER] Call accepted sent to ${callerId}`);
    } catch (error) {
      console.error("❌ [SERVER] Accept call error:", error);
      socket.emit("call-error", { message: "Failed to accept call" });
    }
  });

  // -------- REJECT CALL (Receiver rejects) --------
  socket.on("reject-call", (data) => {
    try {
      const { callerId } = data;
      const receiverId = socket.userId;
      const receiverName = socket.data.userName;

      console.log(
        `❌ [SERVER] REJECT CALL: ${receiverName} (${receiverId}) rejected call from ${callerId}`,
      );

      const callerSocketId = onlineUsers.get(callerId);

      if (callerSocketId) {
        io.to(callerSocketId).emit("call-rejected", {
          receiverId,
          receiverName,
          timestamp: new Date().toISOString(),
        });
        console.log(`❌ [SERVER] Call rejection sent to ${callerId}`);
      } else {
        console.log(`❌ [SERVER] Caller ${callerId} not found`);
      }
    } catch (error) {
      console.error("❌ [SERVER] Reject call error:", error);
    }
  });

  // -------- END CALL (Either party ends) --------
  socket.on("end-call", (data) => {
    try {
      const { targetUserId } = data;
      const userId = socket.userId;

      console.log(`📞 [SERVER] END CALL: Call ended by ${userId}`);

      const targetSocketId = onlineUsers.get(targetUserId);

      if (targetSocketId) {
        io.to(targetSocketId).emit("call-ended", {
          userId,
          timestamp: new Date().toISOString(),
        });
        console.log(`📞 [SERVER] Call end sent to ${targetUserId}`);
      } else {
        console.log(`📞 [SERVER] Target ${targetUserId} not found`);
      }
    } catch (error) {
      console.error("❌ [SERVER] End call error:", error);
    }
  });

  // -------- ICE CANDIDATE (Direct Call) --------
  socket.on("direct-ice-candidate", (data) => {
    try {
      const { targetUserId, candidate } = data;
      const userId = socket.userId;

      console.log(
        `🧊 [SERVER] ICE candidate from ${userId} to ${targetUserId}`,
      );

      const targetSocketId = onlineUsers.get(targetUserId);

      if (targetSocketId) {
        io.to(targetSocketId).emit("direct-ice-candidate", {
          candidate,
          fromUserId: userId,
        });
        console.log(`🧊 [SERVER] ICE candidate sent to ${targetUserId}`);
      } else {
        console.log(`🧊 [SERVER] Target ${targetUserId} not found`);
      }
    } catch (error) {
      console.error("❌ [SERVER] Direct ICE candidate error:", error);
    }
  });

  // -------- CALL ERROR --------
  socket.on("call-error", (data) => {
    try {
      const { targetUserId, message } = data;
      const targetSocketId = onlineUsers.get(targetUserId);

      if (targetSocketId) {
        io.to(targetSocketId).emit("call-error", {
          message,
          timestamp: new Date().toISOString(),
        });
      }
    } catch (error) {
      console.error("❌ [SERVER] Call error:", error);
    }
  });

  // ============= DISCONNECT =============
  socket.on("disconnect", async () => {
    try {
      console.log(`🔴 Socket disconnected: ${socket.id}`);

      const userId = socket.userId;
      if (userId) {
        // ✅ Remove from online users map
        onlineUsers.delete(userId);
        console.log(
          `📝 User ${userId} removed from online users (${onlineUsers.size} total)`,
        );

        // ✅ UPDATE DATABASE
        const updatedUser = await User.findByIdAndUpdate(
          userId,
          {
            isOnline: false,
            lastSeen: new Date(),
          },
          { new: true },
        ).select("name username avatar isOnline lastSeen");

        console.log(
          `✅ Database updated: ${updatedUser?.name} isOnline = false`,
        );

        // ✅ Broadcast to all connected users
        io.emit("user-status-change", {
          userId,
          isOnline: false,
          lastSeen: new Date(),
          user: updatedUser,
        });

        // ✅ Send updated online users list
        const onlineUsersList = await User.find({
          isOnline: true,
          _id: { $ne: userId },
        }).select("name username avatar isOnline lastSeen");

        io.emit("online-users-update", onlineUsersList);

        console.log(`🔴 User ${updatedUser?.name || userId} is now offline`);
      }
    } catch (error) {
      console.error("Disconnect error:", error);
    }
  });

  // ============= INITIALIZE ROOM SOCKET =============
  roomSocket(io);
});

// ============= DEBUG: Log online users every 10 seconds =============
setInterval(() => {
  console.log(`📊 ONLINE USERS (${onlineUsers.size}):`, [
    ...onlineUsers.keys(),
  ]);
}, 10000);

// ============= ATTACH IO TO APP =============
app.set("io", io);

// ============= START SERVER =============

const PORT = process.env.PORT || 5001;

server.listen(PORT, () => {
  console.log(`🚀 Server Running On Port ${PORT}`);
  console.log(`📍 http://localhost:${PORT}`);
  console.log(`🔌 Socket.io is ready!`);
  console.log(`🔒 Socket authentication enabled`);
  console.log(`🌐 CORS: http://localhost:5173 (with credentials)`);
  console.log(`📝 Environment: ${process.env.NODE_ENV || "development"}`);
});

// Handle errors
server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.log(`❌ Port ${PORT} is already in use`);
    console.log(`🔄 Trying port ${PORT + 1}...`);
    server.listen(PORT + 1);
  } else {
    console.error("Server error:", err);
  }
});

// Handle uncaught exceptions
process.on("uncaughtException", (err) => {
  console.error("❌ Uncaught Exception:", err);
  process.exit(1);
});

// Handle unhandled rejections
process.on("unhandledRejection", (err) => {
  console.error("❌ Unhandled Rejection:", err);
  process.exit(1);
});

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("⚠️ SIGTERM received, closing server...");
  server.close(() => {
    console.log("✅ Server closed");
    process.exit(0);
  });
});

process.on("SIGINT", () => {
  console.log("⚠️ SIGINT received, closing server...");
  server.close(() => {
    console.log("✅ Server closed");
    process.exit(0);
  });
});
