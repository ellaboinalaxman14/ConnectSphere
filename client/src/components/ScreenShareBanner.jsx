import React from "react";

const ScreenShareBanner = ({ isSharing, sharingUser, userName }) => {
  if (!isSharing && !sharingUser) return null;

  return (
    <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50">
      <div
        className={`px-6 py-3 rounded-lg shadow-lg flex items-center space-x-3 ${
          isSharing ? "bg-green-500 text-white" : "bg-blue-500 text-white"
        }`}
      >
        <span className="text-2xl">🖥️</span>
        <span className="font-medium">
          {isSharing
            ? "You are sharing your screen"
            : `${sharingUser || "Someone"} is sharing their screen`}
        </span>
        {isSharing && (
          <span className="w-2 h-2 bg-white rounded-full animate-pulse ml-2" />
        )}
      </div>
    </div>
  );
};

export default ScreenShareBanner;
