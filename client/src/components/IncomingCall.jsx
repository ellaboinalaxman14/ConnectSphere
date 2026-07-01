import React from "react";

const IncomingCall = ({ callerName, callerId, type, onAccept, onReject }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75">
      <div className="bg-gray-800 rounded-xl shadow-2xl p-8 max-w-sm w-full">
        <div className="text-center">
          <div className="text-6xl mb-4 animate-pulse">
            {type === "video" ? "📹" : "📞"}
          </div>
          <h3 className="text-xl font-bold text-white mb-2">
            Incoming {type === "video" ? "Video" : "Audio"} Call
          </h3>
          <p className="text-gray-300 mb-6">
            <span className="font-semibold">{callerName}</span> is calling you
          </p>
          <div className="flex space-x-4">
            <button
              onClick={onReject}
              className="flex-1 bg-red-500 hover:bg-red-600 text-white py-3 rounded-lg transition font-medium"
            >
              Decline
            </button>
            <button
              onClick={onAccept}
              className="flex-1 bg-green-500 hover:bg-green-600 text-white py-3 rounded-lg transition font-medium"
            >
              Accept
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IncomingCall;
