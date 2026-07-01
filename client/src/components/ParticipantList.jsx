import React from "react";

const ParticipantList = ({ participants, currentUser }) => {
  return (
    <div className="bg-white rounded-lg shadow-lg p-4">
      <h3 className="font-bold text-lg text-gray-800 mb-4">
        Participants ({participants.length})
      </h3>
      <div className="space-y-2 max-h-96 overflow-y-auto">
        {participants.map((participant) => (
          <div
            key={participant.socketId}
            className={`flex items-center space-x-3 p-2 rounded-lg ${
              participant.socketId === currentUser
                ? "bg-blue-50 border border-blue-200"
                : "hover:bg-gray-50"
            }`}
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center text-white text-sm font-bold">
              {participant.userName?.charAt(0).toUpperCase() || "U"}
            </div>
            <div className="flex-1">
              <p className="font-medium text-gray-800">
                {participant.userName || "Anonymous"}
                {participant.socketId === currentUser && " (You)"}
              </p>
              <p className="text-xs text-gray-500">
                {participant.socketId === currentUser ? "Active" : "Online"}
              </p>
            </div>
            {participant.socketId === currentUser && (
              <span className="text-xs bg-green-100 text-green-800 px-2 py-0.5 rounded-full">
                You
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default ParticipantList;
