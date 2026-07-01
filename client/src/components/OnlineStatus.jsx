import React from "react";

const OnlineStatus = ({ isOnline, lastSeen, showText = true, size = "md" }) => {
  const getStatusText = () => {
    if (isOnline) return "Online";

    if (lastSeen) {
      const now = new Date();
      const lastSeenDate = new Date(lastSeen);
      const diffMs = now - lastSeenDate;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);

      if (diffMins < 1) return "Last seen just now";
      if (diffMins < 60) return `Last seen ${diffMins}m ago`;
      if (diffHours < 24) return `Last seen ${diffHours}h ago`;
      return `Last seen ${diffDays}d ago`;
    }

    return "Offline";
  };

  const getStatusColor = () => {
    if (isOnline) return "bg-green-500";
    return "bg-gray-400";
  };

  const getSizeClasses = () => {
    switch (size) {
      case "sm":
        return "w-2 h-2";
      case "lg":
        return "w-4 h-4";
      default:
        return "w-3 h-3";
    }
  };

  return (
    <div className="flex items-center space-x-2">
      <span
        className={`${getSizeClasses()} ${getStatusColor()} rounded-full inline-block flex-shrink-0`}
      />
      {showText && (
        <span
          className={`text-sm ${isOnline ? "text-green-600" : "text-gray-500"}`}
        >
          {getStatusText()}
        </span>
      )}
    </div>
  );
};

export default OnlineStatus;
