import React, { useState, useEffect } from "react";
import socket from "../services/socket";

const SocketTest = () => {
  const [status, setStatus] = useState("Connecting...");
  const [socketId, setSocketId] = useState("");

  useEffect(() => {
    // Connection handlers
    const handleConnect = () => {
      setStatus("✅ Connected");
      setSocketId(socket.id);
      console.log("Socket connected:", socket.id);
    };

    const handleDisconnect = () => {
      setStatus("❌ Disconnected");
      setSocketId("");
      console.log("Socket disconnected");
    };

    const handleConnectError = (error) => {
      setStatus("❌ Connection Error");
      console.error("Connection error:", error);
    };

    const handleConnected = (data) => {
      console.log("Connected data:", data);
    };

    // Register listeners
    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("connected", handleConnected);

    // Cleanup
    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.off("connected", handleConnected);
    };
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="bg-white p-8 rounded-lg shadow-lg max-w-md w-full">
        <h1 className="text-2xl font-bold mb-4">Socket.io Test</h1>
        <div className="space-y-4">
          <div>
            <p className="text-gray-600">Status:</p>
            <p
              className={`font-bold ${status.includes("Connected") ? "text-green-600" : "text-red-600"}`}
            >
              {status}
            </p>
          </div>
          {socketId && (
            <div>
              <p className="text-gray-600">Socket ID:</p>
              <p className="font-mono text-sm bg-gray-100 p-2 rounded">
                {socketId}
              </p>
            </div>
          )}
          <button
            onClick={() => {
              socket.emit("ping");
              socket.once("pong", () => {
                alert("Pong received! 🏓");
              });
            }}
            className="w-full bg-blue-500 text-white py-2 rounded hover:bg-blue-600"
          >
            Test Ping/Pong
          </button>
        </div>
      </div>
    </div>
  );
};

export default SocketTest;
