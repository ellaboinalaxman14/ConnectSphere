import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Whiteboard from "../components/Whiteboard";
import socket from "../services/socket";
import toast from "react-hot-toast";

const WhiteboardRoom = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const [roomId, setRoomId] = useState("");
  const [participants, setParticipants] = useState([]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const room = params.get("room");
    if (room) {
      setRoomId(room);
    }
  }, [location]);

  // Join whiteboard room
  useEffect(() => {
    if (!roomId) return;

    const userName = user?.user?.name || "Anonymous";

    // Join room
    socket.emit("join-room", { roomId, userName });

    // Listen for room users
    const handleRoomUsers = (users) => {
      setParticipants(users);
    };

    socket.on("room-users", handleRoomUsers);

    return () => {
      socket.off("room-users", handleRoomUsers);
      socket.emit("leave-room", { roomId });
    };
  }, [roomId, user]);

  const copyRoomId = () => {
    navigator.clipboard.writeText(roomId);
    toast.success("Room ID copied!");
  };

  if (!roomId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900 text-white">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">No Room ID</h2>
          <p className="text-gray-400 mb-4">Please provide a room ID</p>
          <button
            onClick={() => navigate("/dashboard")}
            className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-2 rounded-lg"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900">
      {/* Header */}
      <div className="bg-gray-800 px-6 py-4 flex flex-wrap justify-between items-center border-b border-gray-700">
        <div className="flex items-center space-x-4">
          <h1 className="text-xl font-bold text-purple-400">🎨 Whiteboard</h1>
          <span className="text-sm text-gray-400">
            Room: <span className="font-mono text-purple-300">{roomId}</span>
          </span>
          <span className="text-sm text-gray-400">
            👥 {participants.length} online
          </span>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={copyRoomId}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition text-sm"
          >
            📋 Copy ID
          </button>
          <button
            onClick={() => navigate("/dashboard")}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition text-sm"
          >
            Exit
          </button>
        </div>
      </div>

      {/* Whiteboard */}
      <div className="container mx-auto px-4 py-6">
        <Whiteboard roomId={roomId} />
      </div>

      {/* Footer */}
      <div className="bg-gray-800 px-6 py-3 border-t border-gray-700 text-center text-xs text-gray-400">
        ✨ All participants see the same board in real-time
      </div>
    </div>
  );
};

export default WhiteboardRoom;
