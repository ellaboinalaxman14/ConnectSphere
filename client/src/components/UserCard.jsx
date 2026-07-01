import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getSocket, isSocketConnected } from "../services/socket";
import toast from "react-hot-toast";

const UserCard = ({
  user,
  showActions = true,
  onMessage,
  onCall,
  onVideoCall,
}) => {
  const navigate = useNavigate();

  // ✅ Local state for online status (syncs with socket events)
  const [isOnline, setIsOnline] = useState(user?.isOnline || false);
  const [lastSeen, setLastSeen] = useState(user?.lastSeen || null);

  // ============= SOCKET EVENT LISTENERS =============

  useEffect(() => {
    const socket = getSocket();
    if (!socket) {
      console.log("⚠️ Socket not available for UserCard");
      return;
    }

    // ✅ Listen for user status changes (broadcast from server)
    const handleStatusChange = (data) => {
      if (data.userId === user._id) {
        console.log(
          `🔄 User ${user.name} status changed:`,
          data.isOnline ? "Online" : "Offline",
        );
        setIsOnline(data.isOnline);
        setLastSeen(data.lastSeen || new Date());
      }
    };

    // ✅ Listen for online users list update
    const handleOnlineUsersUpdate = (users) => {
      const found = users.find((u) => u._id === user._id);
      if (found) {
        setIsOnline(true);
        setLastSeen(found.lastSeen);
      } else {
        // If user not in online list, they're offline
        // But only update if we're sure (check if we were previously online)
        if (isOnline) {
          setIsOnline(false);
        }
      }
    };

    // Register listeners
    socket.on("user-status-change", handleStatusChange);
    socket.on("online-users-update", handleOnlineUsersUpdate);

    // ✅ Cleanup
    return () => {
      socket.off("user-status-change", handleStatusChange);
      socket.off("online-users-update", handleOnlineUsersUpdate);
    };
  }, [user._id, user.name, isOnline]);

  // ============= HELPER FUNCTIONS =============

  const getInitials = (name) => {
    if (!name) return "?";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const getAvatarColor = (username) => {
    const colors = [
      "bg-red-500",
      "bg-blue-500",
      "bg-green-500",
      "bg-yellow-500",
      "bg-purple-500",
      "bg-pink-500",
      "bg-indigo-500",
      "bg-teal-500",
      "bg-orange-500",
      "bg-cyan-500",
      "bg-rose-500",
      "bg-violet-500",
      "bg-emerald-500",
      "bg-amber-500",
      "bg-lime-500",
      "bg-fuchsia-500",
    ];
    const hash =
      username?.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0) ||
      0;
    return colors[hash % colors.length];
  };

  const formatLastSeen = (date) => {
    if (!date) return "Offline";
    const now = new Date();
    const lastSeenDate = new Date(date);
    const diffMs = now - lastSeenDate;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return lastSeenDate.toLocaleDateString();
  };

  // ============= ACTION HANDLERS =============

  const handleViewProfile = () => {
    navigate(`/users/${user._id}`);
  };

  const handleMessageClick = () => {
    if (onMessage) {
      onMessage(user);
    } else {
      toast("💬 Messaging coming soon!", {
        icon: "💬",
        duration: 3000,
      });
    }
  };

  const handleCallClick = () => {
    if (!isOnline) {
      toast.error(`${user.name} is offline. Can't call.`);
      return;
    }

    if (onCall) {
      onCall(user);
    } else {
      toast("📞 Audio call coming soon!", {
        icon: "📞",
        duration: 3000,
      });
    }
  };

  const handleVideoCallClick = () => {
    if (!isOnline) {
      toast.error(`${user.name} is offline. Can't call.`);
      return;
    }

    if (onVideoCall) {
      onVideoCall(user);
    } else {
      toast("📹 Video call coming soon!", {
        icon: "📹",
        duration: 3000,
      });
    }
  };

  // ============= RENDER =============

  return (
    <div className="bg-white rounded-lg shadow-md hover:shadow-lg transition-all duration-300 p-4 border border-gray-100">
      <div className="flex items-start space-x-4">
        {/* ===== AVATAR ===== */}
        <div className="flex-shrink-0 relative">
          {user.avatar ? (
            <img
              src={user.avatar}
              alt={user.name}
              className="w-14 h-14 rounded-full object-cover border-2 border-gray-200"
            />
          ) : (
            <div
              className={`w-14 h-14 rounded-full ${getAvatarColor(user.username)} flex items-center justify-center text-white text-xl font-bold shadow-md`}
            >
              {getInitials(user.name)}
            </div>
          )}

          {/* ✅ ONLINE INDICATOR DOT */}
          <div
            className={`absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-white transition-colors duration-300 ${
              isOnline ? "bg-green-500" : "bg-gray-400"
            }`}
          />
        </div>

        {/* ===== USER INFO ===== */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-2">
            <h3 className="text-lg font-semibold text-gray-800 truncate">
              {user.name}
            </h3>
          </div>

          <p className="text-sm text-gray-500 truncate">@{user.username}</p>

          {user.bio && (
            <p className="text-sm text-gray-600 mt-1 line-clamp-2">
              {user.bio}
            </p>
          )}

          {/* ✅ ONLINE STATUS TEXT */}
          <div className="mt-1 flex items-center space-x-2">
            <span
              className={`text-xs font-medium ${isOnline ? "text-green-600" : "text-gray-500"}`}
            >
              {isOnline ? "🟢 Online" : "⚫ Offline"}
            </span>
            {!isOnline && lastSeen && (
              <span className="text-xs text-gray-400">
                • Last seen {formatLastSeen(lastSeen)}
              </span>
            )}
          </div>
        </div>

        {/* ===== ACTION BUTTONS ===== */}
        {showActions && (
          <div className="flex-shrink-0 flex flex-col space-y-1.5">
            {/* Message Button */}
            <button
              onClick={handleMessageClick}
              className="px-3 py-1.5 bg-blue-500 hover:bg-blue-600 text-white text-sm rounded-lg transition-colors duration-200 flex items-center justify-center"
              title="Message"
            >
              💬
            </button>

            {/* Audio Call Button */}
            <button
              onClick={handleCallClick}
              disabled={!isOnline}
              className={`px-3 py-1.5 text-white text-sm rounded-lg transition-colors duration-200 flex items-center justify-center ${
                isOnline
                  ? "bg-green-500 hover:bg-green-600"
                  : "bg-gray-300 cursor-not-allowed"
              }`}
              title={isOnline ? "Audio Call" : "Offline"}
            >
              📞
            </button>

            {/* Video Call Button */}
            <button
              onClick={handleVideoCallClick}
              disabled={!isOnline}
              className={`px-3 py-1.5 text-white text-sm rounded-lg transition-colors duration-200 flex items-center justify-center ${
                isOnline
                  ? "bg-purple-500 hover:bg-purple-600"
                  : "bg-gray-300 cursor-not-allowed"
              }`}
              title={isOnline ? "Video Call" : "Offline"}
            >
              📹
            </button>

            {/* View Profile Button */}
            <button
              onClick={handleViewProfile}
              className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm rounded-lg transition-colors duration-200 flex items-center justify-center"
              title="View Profile"
            >
              👤
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default UserCard;
