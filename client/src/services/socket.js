import { io } from "socket.io-client";

let socket = null;
let isConnecting = false;

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5001";

export const connectSocket = (token, onConnect) => {
  // If socket already exists and is connected
  if (socket && socket.connected) {
    console.log("✅ Socket already connected");
    if (onConnect) onConnect(socket);
    return socket;
  }

  // If socket exists but disconnected
  if (socket && !socket.connected) {
    console.log("🔄 Socket reconnecting...");
    socket.connect();
    return socket;
  }

  // If no token provided
  if (!token) {
    console.log("⏳ No token provided, socket will not connect");
    return null;
  }

  try {
    isConnecting = true;
    console.log(`🔌 Connecting to Socket.io at: ${BACKEND_URL}`);

    socket = io(BACKEND_URL, {
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      transports: ["polling", "websocket"],
      withCredentials: true,
      auth: {
        token: token,
      },
    });

    // ✅ CONNECTION EVENTS
    socket.on("connect", () => {
      console.log("🟢 Socket connected:", socket.id);
      isConnecting = false;

      // ✅ Emit user-online on connection
      const userData = JSON.parse(localStorage.getItem("user") || "{}");
      if (userData.user?._id) {
        console.log("📤 Emitting user-online for:", userData.user._id);
        socket.emit("user-online");
      }

      if (onConnect) onConnect(socket);
    });

    socket.on("disconnect", () => {
      console.log("🔴 Socket disconnected");
    });

    socket.on("connect_error", (error) => {
      console.error("❌ Socket connection error:", error.message);
      isConnecting = false;
    });

    socket.on("reconnect", (attemptNumber) => {
      console.log(`🔄 Socket reconnected after ${attemptNumber} attempts`);
    });

    socket.on("reconnect_failed", () => {
      console.error("❌ Socket reconnection failed");
    });

    // ✅ Listen for online users updates
    socket.on("online-users-update", (users) => {
      console.log("📊 Online users updated:", users.length);
    });

    return socket;
  } catch (error) {
    console.error("❌ Socket connection error:", error);
    isConnecting = false;
    return null;
  }
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
    console.log("🔌 Socket disconnected");
  }
};

export const getSocket = () => socket;
export const isSocketConnected = () => socket && socket.connected;

export default {
  connectSocket,
  disconnectSocket,
  getSocket,
  isSocketConnected,
};
