import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import useWebRTC from "../hooks/useWebRTC";
import API from "../services/api";
import socket from "../services/socket";
import VideoGrid from "../components/VideoGrid";
import ParticipantList from "../components/ParticipantList";
import MeetingControls from "../components/MeetingControls";
import ChatSidebar from "../components/ChatSidebar";
import FileShare from "../components/FileShare";
import ScreenShareBanner from "../components/ScreenShareBanner";
import toast from "react-hot-toast";

const MeetingRoom = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const [roomId, setRoomId] = useState("");
  const [userName, setUserName] = useState(user?.user?.name || "Anonymous");
  const [showParticipants, setShowParticipants] = useState(true);
  const [showChat, setShowChat] = useState(true);
  const [showFiles, setShowFiles] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(true);

  // Chat state
  const [messages, setMessages] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);

  // File sharing state
  const [files, setFiles] = useState([]);
  const [fileCount, setFileCount] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const room = params.get("room");
    if (room) {
      setRoomId(room);
    }
  }, [location]);

  // WebRTC hook
  const {
    localStream,
    remoteStreams,
    participants,
    isConnected,
    isMuted,
    isVideoOff,
    isSharing,
    sharingUser,
    toggleMute,
    toggleVideo,
    startScreenShare,
    stopScreenShare,
    leaveMeeting,
    localStreamRef,
  } = useWebRTC(roomId, userName);

  // ============= CHAT FUNCTIONS =============

  // Load message history
  useEffect(() => {
    const fetchMessages = async () => {
      if (!roomId) return;

      try {
        const { data } = await API.get(`/messages/${roomId}`, {
          params: { limit: 50 },
        });

        if (data.success) {
          setMessages(data.messages);
        }
      } catch (error) {
        console.error("Failed to load messages:", error);
      }
    };

    fetchMessages();
  }, [roomId]);

  // ============= FILE FUNCTIONS =============

  // Load files
  useEffect(() => {
    const fetchFiles = async () => {
      if (!roomId) return;

      try {
        const { data } = await API.get(`/files/room/${roomId}`);
        if (data.success) {
          setFiles(data.files);
          setFileCount(data.count);
        }
      } catch (error) {
        console.error("Failed to load files:", error);
      }
    };

    fetchFiles();
  }, [roomId]);

  // Socket listeners
  useEffect(() => {
    // Receive new message
    const handleReceiveMessage = (message) => {
      setMessages((prev) => [...prev, message]);
    };

    // Typing indicator
    const handleUserTyping = ({ userName, isTyping, socketId }) => {
      setTypingUsers((prev) => {
        if (isTyping) {
          if (!prev.includes(userName)) {
            return [...prev, userName];
          }
        } else {
          return prev.filter((name) => name !== userName);
        }
      });
    };

    // File shared
    const handleFileShared = ({ file }) => {
      setFiles((prev) => [file, ...prev]);
      setFileCount((prev) => prev + 1);
      toast.success(`📁 ${file.fileName} shared!`);
    };

    // File deleted
    const handleFileDeleted = ({ fileId }) => {
      setFiles((prev) => prev.filter((f) => f._id !== fileId));
      setFileCount((prev) => prev - 1);
    };

    // Register listeners
    socket.on("receive-message", handleReceiveMessage);
    socket.on("user-typing", handleUserTyping);
    socket.on("file-shared", handleFileShared);
    socket.on("file-deleted", handleFileDeleted);

    return () => {
      socket.off("receive-message", handleReceiveMessage);
      socket.off("user-typing", handleUserTyping);
      socket.off("file-shared", handleFileShared);
      socket.off("file-deleted", handleFileDeleted);
    };
  }, []);

  // Send message
  const sendMessage = useCallback(
    (text) => {
      if (!text.trim() || !roomId) return;

      socket.emit("send-message", {
        roomId,
        sender: userName,
        senderId: socket.id,
        text: text.trim(),
      });
    },
    [roomId, userName],
  );

  // Typing handler
  const handleTyping = useCallback(
    (isTyping) => {
      socket.emit("typing", {
        roomId,
        userName,
        isTyping,
      });
    },
    [roomId, userName],
  );

  // File upload handler
  const handleFileUploaded = (file) => {
    setFiles((prev) => [file, ...prev]);
    setFileCount((prev) => prev + 1);
  };

  // Leave meeting
  const handleLeave = () => {
    leaveMeeting();
    navigate("/dashboard");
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
    <div className="min-h-screen bg-gray-900 text-white relative">
      {/* Screen Share Banner */}
      <ScreenShareBanner
        isSharing={isSharing}
        sharingUser={sharingUser}
        userName={userName}
      />

      {/* Header */}
      <div className="bg-gray-800 px-6 py-4 flex flex-wrap justify-between items-center border-b border-gray-700">
        <div className="flex items-center space-x-4">
          <h1 className="text-xl font-bold text-blue-400">Meeting Room</h1>
          <span className="text-sm text-gray-400">
            Room: <span className="font-mono text-blue-300">{roomId}</span>
          </span>
          <span className="text-sm text-gray-400">
            {participants.length} participant{participants.length !== 1 && "s"}
          </span>
          <span className="text-sm text-gray-400">
            📁 {fileCount} file{fileCount !== 1 && "s"}
          </span>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setShowParticipants(!showParticipants)}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition text-sm"
          >
            👥 {showParticipants ? "Hide" : "Show"}
          </button>
          <button
            onClick={() => setShowChat(!showChat)}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition text-sm"
          >
            💬 {showChat ? "Hide" : "Show"}
          </button>
          <button
            onClick={() => setShowFiles(!showFiles)}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition text-sm"
          >
            📁 {showFiles ? "Hide" : "Show"}
          </button>
          <button
            onClick={() => navigate("/dashboard")}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition text-sm"
          >
            Exit
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-6">
        <div className="flex gap-6">
          {/* Video Grid */}
          <div
            className={`flex-1 ${showParticipants || showChat || showFiles ? "lg:w-2/3" : "w-full"}`}
          >
            <div className="bg-gray-800 rounded-xl overflow-hidden shadow-2xl min-h-[500px]">
              <VideoGrid
                remoteStreams={remoteStreams}
                localStream={localStream}
                localStreamRef={localStreamRef}
              />
            </div>

            {/* Meeting ID - Shareable */}
            <div className="mt-4 bg-gray-800 rounded-lg p-4 flex items-center justify-between">
              <div>
                <span className="text-sm text-gray-400">Meeting ID:</span>
                <span className="ml-2 font-mono text-blue-400">{roomId}</span>
              </div>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(roomId);
                  toast.success("Room ID copied!");
                }}
                className="text-sm bg-gray-700 hover:bg-gray-600 px-4 py-2 rounded-lg transition"
              >
                📋 Copy
              </button>
            </div>
          </div>

          {/* Sidebars */}
          <div className="lg:w-1/3 space-y-4">
            {/* Participant List */}
            {showParticipants && (
              <ParticipantList
                participants={participants}
                currentUser={socket.id}
              />
            )}

            {/* File Share */}
            {showFiles && (
              <FileShare
                roomId={roomId}
                userName={userName}
                userId={socket.id}
                onFileUploaded={handleFileUploaded}
              />
            )}

            {/* File List */}
            {showFiles && files.length > 0 && (
              <div className="bg-white rounded-lg shadow-lg p-4 max-h-48 overflow-y-auto">
                <h4 className="font-semibold text-gray-800 text-sm mb-2">
                  Shared Files
                </h4>
                {files.slice(0, 10).map((file) => (
                  <div
                    key={file._id}
                    className="flex items-center justify-between py-1 border-b border-gray-100 last:border-0"
                  >
                    <div className="flex items-center space-x-2">
                      <span className="text-lg">{file.icon || "📎"}</span>
                      <div>
                        <p className="text-sm text-gray-800 truncate max-w-[120px]">
                          {file.fileName}
                        </p>
                        <p className="text-xs text-gray-400">
                          {file.uploadedBy} •{" "}
                          {new Date(file.createdAt).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                    <a
                      href={file.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-500 hover:text-blue-700 text-sm"
                    >
                      📥
                    </a>
                  </div>
                ))}
                {files.length > 10 && (
                  <p className="text-xs text-gray-400 mt-2">
                    +{files.length - 10} more files
                  </p>
                )}
              </div>
            )}

            {/* Chat Sidebar */}
            {showChat && (
              <ChatSidebar
                messages={messages}
                onSendMessage={sendMessage}
                onTyping={handleTyping}
                typingUsers={typingUsers}
                currentUser={socket.id}
                isOpen={isChatOpen}
                onToggle={() => setIsChatOpen(!isChatOpen)}
              />
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="mt-6">
          <MeetingControls
            isMuted={isMuted}
            isVideoOff={isVideoOff}
            isSharing={isSharing}
            isConnected={isConnected}
            onToggleMute={toggleMute}
            onToggleVideo={toggleVideo}
            onStartScreenShare={startScreenShare}
            onStopScreenShare={stopScreenShare}
            onLeaveMeeting={handleLeave}
          />
        </div>

        {/* Status Bar */}
        <div className="mt-4 text-center text-sm text-gray-400">
          <span
            className={`inline-block w-2 h-2 rounded-full mr-2 ${
              isConnected ? "bg-green-500" : "bg-yellow-500"
            }`}
          />
          {isConnected
            ? `Connected to ${participants.length - 1} participant${
                participants.length - 1 !== 1 ? "s" : ""
              }`
            : "Connecting..."}
          {isSharing && " | 🖥️ Sharing screen"}
          {sharingUser && !isSharing && ` | 🖥️ ${sharingUser} is sharing`}
          {typingUsers.length > 0 &&
            ` | 💬 ${typingUsers.join(", ")} typing...`}
        </div>
      </div>
    </div>
  );
};

export default MeetingRoom;
