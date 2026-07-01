import React from "react";

const MeetingControls = ({
  isMuted,
  isVideoOff,
  isSharing,
  isConnected,
  onToggleMute,
  onToggleVideo,
  onStartScreenShare,
  onStopScreenShare,
  onLeaveMeeting,
}) => {
  return (
    <div className="flex flex-wrap justify-center gap-3">
      <button
        onClick={onToggleMute}
        className={`px-6 py-3 rounded-xl font-medium transition ${
          isMuted
            ? "bg-red-600 hover:bg-red-700 text-white"
            : "bg-gray-200 hover:bg-gray-300 text-gray-800"
        }`}
      >
        {isMuted ? "🔇 Unmute" : "🎤 Mute"}
      </button>

      <button
        onClick={onToggleVideo}
        className={`px-6 py-3 rounded-xl font-medium transition ${
          isVideoOff
            ? "bg-red-600 hover:bg-red-700 text-white"
            : "bg-gray-200 hover:bg-gray-300 text-gray-800"
        }`}
      >
        {isVideoOff ? "📷 Video On" : "📷 Video Off"}
      </button>

      {!isSharing ? (
        <button
          onClick={onStartScreenShare}
          className="px-6 py-3 rounded-xl font-medium transition bg-green-500 hover:bg-green-600 text-white"
        >
          🖥️ Share Screen
        </button>
      ) : (
        <button
          onClick={onStopScreenShare}
          className="px-6 py-3 rounded-xl font-medium transition bg-orange-500 hover:bg-orange-600 text-white animate-pulse"
        >
          🛑 Stop Sharing
        </button>
      )}

      <button
        onClick={onLeaveMeeting}
        className="px-6 py-3 rounded-xl font-medium transition bg-red-600 hover:bg-red-700 text-white"
      >
        📞 Leave Meeting
      </button>

      {isConnected && (
        <div className="flex items-center px-4 py-2 bg-green-100 rounded-xl">
          <span className="w-2 h-2 bg-green-500 rounded-full mr-2 animate-pulse" />
          <span className="text-sm text-green-700 font-medium">Connected</span>
        </div>
      )}
    </div>
  );
};

export default MeetingControls;
