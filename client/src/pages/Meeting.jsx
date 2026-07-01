import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { v4 as uuidv4 } from "uuid";
import { useAuth } from "../context/AuthContext";
import socket from "../services/socket";
import toast from "react-hot-toast";

const Meeting = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  // State
  const [roomId, setRoomId] = useState("");
  const [users, setUsers] = useState([]);
  const [isJoined, setIsJoined] = useState(false);
  const [userName, setUserName] = useState(user?.user?.name || "Anonymous");
  const [messages, setMessages] = useState([]);
  const [messageInput, setMessageInput] = useState("");
  const [typingUsers, setTypingUsers] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);

  // Refs
  const messageEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  // Socket connection status
  useEffect(() => {
    const handleConnect = () => setSocketConnected(true);
    const handleDisconnect = () => setSocketConnected(false);

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
    };
  }, []);

  // Socket event listeners
  useEffect(() => {
    // Room users update
    const handleRoomUsers = (usersList) => {
      setUsers(usersList);
      console.log("📊 Users in room:", usersList.length);
    };

    // Join success
    const handleJoinSuccess = (data) => {
      setIsJoined(true);
      toast.success(`Joined room: ${data.roomId}`);
      console.log("✅ Join success:", data);
    };

    // Receive message
    const handleReceiveMessage = (messageData) => {
      setMessages((prev) => [...prev, messageData]);
      messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    // User typing indicator
    const handleUserTyping = ({ userName, isTyping }) => {
      setTypingUsers((prev) => {
        if (isTyping) {
          if (!prev.includes(userName)) {
            return [...prev, userName];
          }
          return prev;
        } else {
          return prev.filter((name) => name !== userName);
        }
      });
    };

    // Error handling
    const handleError = (error) => {
      toast.error(error.message || "An error occurred");
      console.error("Socket error:", error);
    };

    // Register listeners
    socket.on("room-users", handleRoomUsers);
    socket.on("join-success", handleJoinSuccess);
    socket.on("receive-message", handleReceiveMessage);
    socket.on("user-typing", handleUserTyping);
    socket.on("error", handleError);

    // Cleanup
    return () => {
      socket.off("room-users", handleRoomUsers);
      socket.off("join-success", handleJoinSuccess);
      socket.off("receive-message", handleReceiveMessage);
      socket.off("user-typing", handleUserTyping);
      socket.off("error", handleError);
    };
  }, []);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (isJoined && roomId) {
        handleLeaveRoom();
      }
    };
  }, []);

  // Handle typing indicator
  const handleTyping = (e) => {
    setMessageInput(e.target.value);

    if (!isTyping && e.target.value.length > 0) {
      setIsTyping(true);
      socket.emit("typing", { roomId, userName, isTyping: true });
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      if (isTyping) {
        setIsTyping(false);
        socket.emit("typing", { roomId, userName, isTyping: false });
      }
    }, 1000);
  };

  // Create room
  const createRoom = () => {
    const id = uuidv4().slice(0, 8);
    setRoomId(id);
    toast.success(`Room created: ${id}`);
  };

  // Join room
  const joinRoom = () => {
    if (!roomId.trim()) {
      toast.error("Please enter a Room ID");
      return;
    }

    if (!userName.trim()) {
      toast.error("Please enter your name");
      return;
    }

    console.log(`Joining room: ${roomId} as ${userName}`);
    socket.emit("join-room", { roomId, userName });
  };

  // Leave room
  const handleLeaveRoom = () => {
    if (roomId) {
      socket.emit("leave-room", { roomId });
      setIsJoined(false);
      setUsers([]);
      setMessages([]);
      toast.info("Left the room");
    }
  };

  // Send message
  const sendMessage = (e) => {
    e.preventDefault();
    if (!messageInput.trim()) return;

    socket.emit("send-message", {
      roomId,
      message: messageInput,
      userName,
    });
    setMessageInput("");
    setIsTyping(false);
    socket.emit("typing", { roomId, userName, isTyping: false });
  };

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <nav className="bg-white shadow-md px-6 py-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-bold text-blue-600">Meeting Room</h1>
            {socketConnected ? (
              <span className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full">
                🔴 Connected
              </span>
            ) : (
              <span className="bg-red-100 text-red-800 text-xs px-2 py-1 rounded-full">
                ⚠️ Disconnected
              </span>
            )}
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-gray-700">{userName}</span>
            <button
              onClick={() => navigate("/dashboard")}
              className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded-lg transition"
            >
              Dashboard
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        {!isJoined ? (
          // Join Room UI
          <div className="max-w-md mx-auto bg-white rounded-lg shadow-lg p-8">
            <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">
              Join or Create a Meeting
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Your Name
                </label>
                <input
                  type="text"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="Enter your name"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Room ID
                </label>
                <input
                  type="text"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="Enter Room ID"
                />
              </div>

              <div className="flex space-x-3">
                <button
                  onClick={joinRoom}
                  className="flex-1 bg-green-500 hover:bg-green-600 text-white py-2 px-4 rounded-lg transition font-medium"
                >
                  Join Room
                </button>
                <button
                  onClick={createRoom}
                  className="flex-1 bg-blue-500 hover:bg-blue-600 text-white py-2 px-4 rounded-lg transition font-medium"
                >
                  Create Room
                </button>
              </div>
            </div>
          </div>
        ) : (
          // Room UI
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Participants */}
            <div className="lg:col-span-1 bg-white rounded-lg shadow-lg p-6">
              <h3 className="font-bold text-lg text-gray-800 mb-4">
                Participants ({users.length})
              </h3>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {users.map((user) => (
                  <div
                    key={user.socketId}
                    className={`flex items-center space-x-3 p-2 rounded-lg ${
                      user.socketId === socket.id
                        ? "bg-blue-50 border border-blue-200"
                        : "hover:bg-gray-50"
                    }`}
                  >
                    <div className="w-8 h-8 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center text-white text-sm font-bold">
                      {user.userName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-medium text-gray-800">
                        {user.userName}
                        {user.socketId === socket.id && " (You)"}
                      </p>
                      <p className="text-xs text-gray-500">
                        Joined at {new Date(user.joinedAt).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                ))}
                {typingUsers.length > 0 && (
                  <div className="text-sm text-gray-500 italic">
                    {typingUsers.join(", ")} typing...
                  </div>
                )}
              </div>

              <div className="mt-4 pt-4 border-t">
                <button
                  onClick={handleLeaveRoom}
                  className="w-full bg-red-500 hover:bg-red-600 text-white py-2 px-4 rounded-lg transition font-medium"
                >
                  Leave Room
                </button>
                // After the "Leave Room" button or in the actions section
                <button
                  onClick={() => navigate(`/video-call?room=${roomId}`)}
                  className="w-full bg-blue-500 hover:bg-blue-600 text-white py-2 px-4 rounded-lg transition font-medium"
                >
                  📹 Start Video Call
                </button>
              </div>
            </div>

            {/* Chat */}
            <div className="lg:col-span-3 bg-white rounded-lg shadow-lg flex flex-col h-[600px]">
              <div className="p-4 border-b bg-gray-50 rounded-t-lg">
                <h3 className="font-bold text-gray-800">
                  Room:{" "}
                  <span className="text-blue-600 font-mono">{roomId}</span>
                </h3>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.length === 0 ? (
                  <div className="text-center text-gray-400 mt-20">
                    <p>No messages yet</p>
                    <p className="text-sm">Start the conversation!</p>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${
                        msg.socketId === socket.id
                          ? "justify-end"
                          : "justify-start"
                      }`}
                    >
                      <div
                        className={`max-w-[70%] rounded-lg px-4 py-2 ${
                          msg.socketId === socket.id
                            ? "bg-blue-500 text-white"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        <p className="text-xs font-medium mb-1">
                          {msg.userName}
                          {msg.socketId === socket.id && " (You)"}
                        </p>
                        <p className="text-sm">{msg.message}</p>
                        <p className="text-xs opacity-75 mt-1">
                          {new Date(msg.timestamp).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                  ))
                )}
                <div ref={messageEndRef} />
              </div>

              {/* Message Input */}
              <form
                onSubmit={sendMessage}
                className="p-4 border-t bg-gray-50 rounded-b-lg"
              >
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={messageInput}
                    onChange={handleTyping}
                    placeholder="Type a message..."
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                  <button
                    type="submit"
                    className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-2 rounded-lg transition font-medium"
                  >
                    Send
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Meeting;
