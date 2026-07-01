import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import API from "../services/api";
import OnlineStatus from "../components/OnlineStatus";
import Navbar from "../components/Navbar";
import { getSocket, isSocketConnected } from "../services/socket";
import { startDirectCall } from "../services/directCall";
import toast from "react-hot-toast";

const UserProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUser();
  }, [id]);

  const fetchUser = async () => {
    try {
      const { data } = await API.get(`/users/${id}`);
      setUser(data.user);
      console.log("✅ User data loaded:", data.user);
    } catch (error) {
      console.error("❌ Failed to fetch user:", error);
      toast.error(error.response?.data?.message || "User not found");
      navigate("/search");
    } finally {
      setLoading(false);
    }
  };

  // ============= HANDLE VIDEO CALL =============
  const handleVideoCall = async () => {
    try {
      console.log("📞 [CALLER] Starting video call to:", user._id, user.name);

      // Check socket connection
      const socket = getSocket();
      if (!socket || !isSocketConnected()) {
        console.log("❌ [CALLER] Socket not connected");
        toast.error("Socket not connected. Please refresh and try again.");
        return;
      }

      console.log("✅ [CALLER] Socket connected:", socket.id);

      // Check if user is online
      if (!user.isOnline) {
        console.log("❌ [CALLER] User is offline:", user.name);
        toast.error(`${user.name} is offline. Can't call.`);
        return;
      }

      // ✅ Show calling toast
      toast.loading(`Calling ${user.name}...`, { id: "calling" });

      // ✅ Start the call
      const result = await startDirectCall(user._id, true);
      console.log("✅ [CALLER] Call started:", result);

      // ✅ Navigate to call screen
      navigate(
        `/call?room=direct_${user._id}&target=${user._id}&name=${user.name}`,
      );
    } catch (error) {
      console.error("❌ [CALLER] Error starting video call:", error);
      toast.dismiss("calling");
      toast.error(error.message || "Failed to start call");
    }
  };

  // ============= HANDLE AUDIO CALL =============
  const handleAudioCall = async () => {
    try {
      console.log("📞 [CALLER] Starting audio call to:", user._id, user.name);

      const socket = getSocket();
      if (!socket || !isSocketConnected()) {
        toast.error("Socket not connected. Please refresh and try again.");
        return;
      }

      if (!user.isOnline) {
        toast.error(`${user.name} is offline. Can't call.`);
        return;
      }

      toast.loading(`Calling ${user.name}...`, { id: "calling" });

      const result = await startDirectCall(user._id, false);
      console.log("✅ [CALLER] Audio call started:", result);

      navigate(
        `/call?room=direct_${user._id}&target=${user._id}&name=${user.name}`,
      );
    } catch (error) {
      console.error("❌ [CALLER] Error starting audio call:", error);
      toast.dismiss("calling");
      toast.error(error.message || "Failed to start call");
    }
  };

  // ============= HANDLE MESSAGE =============
  const handleMessage = () => {
    console.log("💬 Opening chat with:", user._id);
    navigate(`/messages?user=${user._id}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 text-white">
        <Navbar />
        <div className="flex items-center justify-center h-[calc(100vh-64px)]">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-500"></div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-900 text-white">
        <Navbar />
        <div className="flex items-center justify-center h-[calc(100vh-64px)]">
          <div className="text-center">
            <div className="text-6xl mb-4">👤</div>
            <h2 className="text-2xl font-bold">User not found</h2>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <Navbar />

      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-gray-800 rounded-lg shadow-xl overflow-hidden">
          {/* Cover */}
          <div className="h-32 bg-gradient-to-r from-blue-600 to-purple-600 relative">
            <div className="absolute -bottom-16 left-8">
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-32 h-32 rounded-full border-4 border-gray-800 object-cover"
                />
              ) : (
                <div className="w-32 h-32 rounded-full border-4 border-gray-800 bg-blue-500 flex items-center justify-center text-4xl font-bold text-white">
                  {user.name?.charAt(0).toUpperCase() || "U"}
                </div>
              )}
            </div>
          </div>

          {/* Profile Content */}
          <div className="pt-20 px-8 pb-8">
            {/* Name & Status */}
            <div className="flex items-center justify-between mb-4">
              <div>
                <h1 className="text-2xl font-bold">{user.name}</h1>
                <p className="text-gray-400">@{user.username}</p>
                {user.bio && <p className="text-gray-300 mt-2">{user.bio}</p>}
              </div>
              <OnlineStatus
                isOnline={user.isOnline}
                lastSeen={user.lastSeen}
                size="lg"
              />
            </div>

            {/* Contact Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
              {user.email && (
                <div className="flex items-center space-x-2 text-gray-300">
                  <span className="text-gray-500">📧</span>
                  <span>{user.email}</span>
                </div>
              )}
              {user.phone && (
                <div className="flex items-center space-x-2 text-gray-300">
                  <span className="text-gray-500">📱</span>
                  <span>{user.phone}</span>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="mt-6 border-t border-gray-700 pt-6 flex flex-wrap gap-3">
              <button
                onClick={handleMessage}
                className="px-6 py-3 bg-blue-500 hover:bg-blue-600 rounded-lg transition font-medium"
              >
                💬 Message
              </button>
              <button
                onClick={handleAudioCall}
                className={`px-6 py-3 rounded-lg transition font-medium ${
                  user.isOnline
                    ? "bg-green-500 hover:bg-green-600"
                    : "bg-gray-600 cursor-not-allowed opacity-50"
                }`}
                disabled={!user.isOnline}
              >
                📞 Audio Call {!user.isOnline && "(Offline)"}
              </button>
              <button
                onClick={handleVideoCall}
                className={`px-6 py-3 rounded-lg transition font-medium ${
                  user.isOnline
                    ? "bg-purple-500 hover:bg-purple-600"
                    : "bg-gray-600 cursor-not-allowed opacity-50"
                }`}
                disabled={!user.isOnline}
              >
                📹 Video Call {!user.isOnline && "(Offline)"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserProfile;
