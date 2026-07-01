import React, { useState, useEffect, useRef } from "react";
import {
  startDirectCall,
  acceptDirectCall,
  endDirectCall,
  toggleAudio,
  toggleVideo,
  addCallListener,
  removeCallListener,
  handleIceCandidate,
  handleAnswer,
  getLocalStream,
  getRemoteStream,
} from "../services/directCall";
import { getSocket } from "../services/socket";
import toast from "react-hot-toast";

const DirectCallModal = ({
  isOpen,
  onClose,
  targetUserId,
  targetName,
  isIncoming,
  incomingData,
}) => {
  const [isCalling, setIsCalling] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const [hasLocalStream, setHasLocalStream] = useState(false);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const timerRef = useRef(null);
  const localStreamRef = useRef(null);

  // ============= CHECK STREAMS =============
  const checkStreams = () => {
    const local = getLocalStream();
    const remote = getRemoteStream();

    if (local) {
      console.log(
        "📹 Local stream tracks:",
        local.getTracks().map((t) => t.kind),
      );
      setHasLocalStream(true);
    }

    if (remote) {
      console.log(
        "📹 Remote stream tracks:",
        remote.getTracks().map((t) => t.kind),
      );
      setHasRemoteStream(true);
    }
  };

  // ============= INITIALIZE CALL =============
  useEffect(() => {
    if (!isOpen) return;

    console.log("📞 DirectCallModal opened:", { isIncoming, targetName });

    // Add call listener with full debugging
    const listener = {
      onRemoteStream: (stream) => {
        console.log("📥 REMOTE STREAM RECEIVED!", {
          trackCount: stream.getTracks().length,
          tracks: stream.getTracks().map((t) => t.kind),
        });

        setHasRemoteStream(true);
        setRemoteStream(stream);

        if (remoteVideoRef.current) {
          console.log("📥 Attaching remote stream to video element");
          remoteVideoRef.current.srcObject = stream;
          setIsConnected(true);
          setIsCalling(false);
          toast.success("Call connected!");
        } else {
          console.warn("⚠️ remoteVideoRef is null, stream not attached");
        }
      },
      onConnected: () => {
        console.log("✅ Call connected");
        setIsConnected(true);
        setIsCalling(false);
        checkStreams();
        toast.success("Call connected!");
      },
      onError: (error) => {
        console.error("❌ Call error:", error);
        toast.error(error);
        handleEndCall();
      },
    };

    addCallListener(listener);

    // ✅ Set up local stream if available
    const checkLocal = async () => {
      const stream = getLocalStream();
      if (stream) {
        console.log(
          "📹 Local stream found:",
          stream.getTracks().map((t) => t.kind),
        );
        setHasLocalStream(true);
        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      }
    };
    checkLocal();

    // ✅ If incoming call, set up receiver
    if (isIncoming && incomingData) {
      console.log("📞 Incoming call from:", incomingData.callerName);
      setIsCalling(true);
    }

    // ✅ Setup socket listeners for ICE candidates and answer
    const socket = getSocket();
    if (socket) {
      socket.on("direct-ice-candidate", async (data) => {
        console.log("🧊 Received ICE candidate from:", data.fromUserId);
        await handleIceCandidate(data.candidate);
      });

      socket.on("call-accepted", async (data) => {
        console.log("✅ Call accepted by receiver, setting answer");
        await handleAnswer(data.answer);
      });

      socket.on("call-ended", () => {
        console.log("📞 Call ended by other party");
        toast.info("Call ended by other party");
        handleEndCall();
      });
    }

    // ✅ Start timer
    timerRef.current = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);

    // ✅ Check streams every 5 seconds for debugging
    const interval = setInterval(checkStreams, 5000);

    return () => {
      removeCallListener(listener);
      if (socket) {
        socket.off("direct-ice-candidate");
        socket.off("call-accepted");
        socket.off("call-ended");
      }
      clearInterval(timerRef.current);
      clearInterval(interval);
    };
  }, [isOpen, isIncoming, incomingData]);

  // ============= SET REMOTE STREAM =============
  const setRemoteStream = (stream) => {
    console.log("📥 Setting remote stream");
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = stream;
      console.log("✅ Remote stream attached to video element");
    } else {
      console.warn("⚠️ remoteVideoRef not available");
    }
  };

  // ============= ATTACH LOCAL VIDEO =============
  useEffect(() => {
    const attachLocal = () => {
      const stream = getLocalStream();
      if (stream && localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        localStreamRef.current = stream;
        setHasLocalStream(true);
        console.log("📹 Local video attached");
      }
    };

    attachLocal();
    // Re-attach on state change
    const interval = setInterval(attachLocal, 1000);
    return () => clearInterval(interval);
  }, []);

  // ============= ACCEPT CALL =============
  const handleAcceptCall = async () => {
    try {
      console.log("✅ Accepting call from:", incomingData.callerId);
      setIsCalling(true);

      const result = await acceptDirectCall(
        incomingData.callerId,
        incomingData.offer,
        incomingData.type === "video",
      );

      console.log("✅ Call accepted, local stream attached");

      // Attach local video
      if (result.localStream && localVideoRef.current) {
        localVideoRef.current.srcObject = result.localStream;
        localStreamRef.current = result.localStream;
        setHasLocalStream(true);
      }

      toast.success("Call connected!");
    } catch (error) {
      console.error("❌ Error accepting call:", error);
      toast.error("Failed to accept call");
      setIsCalling(false);
    }
  };

  // ============= START CALL =============
  const handleStartCall = async () => {
    try {
      console.log("📞 Starting call to:", targetUserId);
      setIsCalling(true);

      const result = await startDirectCall(targetUserId, true);

      console.log("✅ Call started, local stream attached");

      // Attach local video
      if (result.localStream && localVideoRef.current) {
        localVideoRef.current.srcObject = result.localStream;
        localStreamRef.current = result.localStream;
        setHasLocalStream(true);
      }

      toast.success(`Calling ${targetName}...`);
    } catch (error) {
      console.error("❌ Error starting call:", error);
      toast.error(error.message || "Failed to start call");
      setIsCalling(false);
      onClose();
    }
  };

  // ============= REJECT CALL =============
  const handleRejectCall = () => {
    console.log("❌ Rejecting call");
    const socket = getSocket();
    if (socket && incomingData) {
      socket.emit("reject-call", { callerId: incomingData.callerId });
    }
    onClose();
  };

  // ============= END CALL =============
  const handleEndCall = () => {
    console.log("📞 Ending call");
    endDirectCall(targetUserId || incomingData?.callerId);
    setIsConnected(false);
    setIsCalling(false);
    setHasRemoteStream(false);
    clearInterval(timerRef.current);
    onClose();
  };

  // ============= TOGGLE MUTE =============
  const handleToggleMute = () => {
    const muted = toggleAudio();
    setIsMuted(!muted);
    toast.info(muted ? "Mic unmuted" : "Mic muted");
  };

  // ============= TOGGLE VIDEO =============
  const handleToggleVideo = () => {
    const videoOn = toggleVideo();
    setIsVideoOff(!videoOn);
    toast.info(videoOn ? "Video on" : "Video off");
  };

  // ============= FORMAT DURATION =============
  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-90">
      <div className="bg-gray-900 rounded-2xl shadow-2xl w-full max-w-5xl overflow-hidden">
        {/* Header */}
        <div className="bg-gray-800 px-6 py-4 flex justify-between items-center">
          <div>
            <h3 className="text-white font-bold text-lg">
              {isIncoming
                ? `Incoming call from ${incomingData?.callerName || targetName}`
                : `Calling ${targetName}...`}
            </h3>
            <p className="text-sm text-gray-400">
              {isConnected
                ? `Connected • ${formatDuration(callDuration)}`
                : isCalling
                  ? "Connecting..."
                  : "Ready"}
            </p>
            {/* Debug info */}
            <div className="text-xs text-gray-500 mt-1">
              Local: {hasLocalStream ? "✅" : "❌"} | Remote:{" "}
              {hasRemoteStream ? "✅" : "❌"}
            </div>
          </div>
          <button
            onClick={handleEndCall}
            className="text-red-500 hover:text-red-400 text-2xl transition"
          >
            ✕
          </button>
        </div>

        {/* Video Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 bg-gray-900 min-h-[400px]">
          {/* Remote Video */}
          <div className="relative bg-gray-800 rounded-xl overflow-hidden min-h-[300px]">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
            {!hasRemoteStream && !isIncoming && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center text-gray-500">
                  <div className="text-6xl mb-4">📞</div>
                  <p>
                    {isCalling ? "Calling..." : "Waiting for connection..."}
                  </p>
                  <p className="text-xs text-gray-600 mt-2">
                    {hasLocalStream
                      ? "✅ Local stream ready"
                      : "⏳ Waiting for local stream"}
                  </p>
                </div>
              </div>
            )}
            {isIncoming && !isConnected && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center text-white">
                  <div className="text-6xl mb-4 animate-pulse">📞</div>
                  <p className="text-xl font-bold">
                    {incomingData?.callerName}
                  </p>
                  <p className="text-gray-400">
                    Incoming{" "}
                    {incomingData?.type === "video" ? "Video" : "Audio"} Call
                  </p>
                  <div className="flex space-x-4 mt-6">
                    <button
                      onClick={handleRejectCall}
                      className="px-8 py-3 bg-red-500 hover:bg-red-600 rounded-xl text-white font-medium transition"
                    >
                      Decline
                    </button>
                    <button
                      onClick={handleAcceptCall}
                      className="px-8 py-3 bg-green-500 hover:bg-green-600 rounded-xl text-white font-medium transition"
                    >
                      Accept
                    </button>
                  </div>
                </div>
              </div>
            )}
            <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 px-3 py-1 rounded-lg text-sm text-white">
              {isConnected
                ? targetName || incomingData?.callerName || "Remote"
                : "Remote"}
              {hasRemoteStream ? " 📹" : " ⏳"}
            </div>
          </div>

          {/* Local Video */}
          <div className="relative bg-gray-800 rounded-xl overflow-hidden min-h-[300px]">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover"
            />
            {!hasLocalStream && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center text-gray-500">
                  <div className="text-4xl mb-2">📷</div>
                  <p>Camera starting...</p>
                </div>
              </div>
            )}
            <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 px-3 py-1 rounded-lg text-sm text-white">
              You {isMuted && "🔇"} {hasLocalStream ? "📹" : "⏳"}
            </div>
          </div>
        </div>

        {/* Controls */}
        {(isConnected || isCalling) && (
          <div className="bg-gray-800 px-6 py-4 flex justify-center space-x-4">
            <button
              onClick={handleToggleMute}
              className={`px-6 py-3 rounded-xl font-medium transition ${
                isMuted
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "bg-gray-700 hover:bg-gray-600 text-white"
              }`}
            >
              {isMuted ? "🔇 Unmute" : "🎤 Mute"}
            </button>

            <button
              onClick={handleToggleVideo}
              className={`px-6 py-3 rounded-xl font-medium transition ${
                isVideoOff
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "bg-gray-700 hover:bg-gray-600 text-white"
              }`}
            >
              {isVideoOff ? "📷 Video On" : "📷 Video Off"}
            </button>

            <button
              onClick={handleEndCall}
              className="px-6 py-3 rounded-xl font-medium transition bg-red-600 hover:bg-red-700 text-white"
            >
              📞 End Call
            </button>
          </div>
        )}

        {/* Start Call Button */}
        {!isCalling && !isConnected && !isIncoming && (
          <div className="bg-gray-800 px-6 py-4 flex justify-center space-x-4">
            <button
              onClick={handleStartCall}
              className="px-6 py-3 rounded-xl font-medium transition bg-green-500 hover:bg-green-600 text-white"
            >
              📞 Start Call
            </button>
            <button
              onClick={onClose}
              className="px-6 py-3 rounded-xl font-medium transition bg-gray-600 hover:bg-gray-700 text-white"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default DirectCallModal;
