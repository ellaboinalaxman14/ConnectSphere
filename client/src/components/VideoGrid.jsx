import React, { useEffect, useRef } from "react";

const VideoGrid = ({ remoteStreams, localStream, localStreamRef }) => {
  // Calculate grid layout based on number of videos
  const getGridClass = (count) => {
    if (count <= 1) return "grid-cols-1";
    if (count <= 2) return "grid-cols-2";
    if (count <= 4) return "grid-cols-2";
    if (count <= 6) return "grid-cols-3";
    if (count <= 9) return "grid-cols-3";
    return "grid-cols-4";
  };

  const totalVideos = remoteStreams.length + 1; // +1 for local video
  const gridClass = getGridClass(totalVideos);

  return (
    <div className={`grid ${gridClass} gap-4 p-4`}>
      {/* Local Video */}
      <div className="relative bg-gray-800 rounded-xl overflow-hidden shadow-lg">
        <video
          ref={localStreamRef}
          autoPlay
          muted
          playsInline
          className="w-full h-full object-cover bg-gray-900"
        />
        <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 px-3 py-1 rounded-lg text-sm text-white">
          You
        </div>
        <div className="absolute top-4 left-4 bg-black bg-opacity-50 px-2 py-0.5 rounded text-xs text-white">
          Local
        </div>
      </div>

      {/* Remote Videos */}
      {remoteStreams.map((user) => (
        <div
          key={user.socketId}
          className="relative bg-gray-800 rounded-xl overflow-hidden shadow-lg"
        >
          <video
            ref={(video) => {
              if (video) video.srcObject = user.stream;
            }}
            autoPlay
            playsInline
            className="w-full h-full object-cover bg-gray-900"
          />
          <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 px-3 py-1 rounded-lg text-sm text-white">
            {user.userName || "Participant"}
          </div>
          <div className="absolute top-4 left-4 bg-black bg-opacity-50 px-2 py-0.5 rounded text-xs text-white">
            Remote
          </div>
        </div>
      ))}
    </div>
  );
};

export default VideoGrid;
