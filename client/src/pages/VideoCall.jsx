import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import socket from "../services/socket";
import toast from "react-hot-toast";

const VideoCall = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  // Get roomId from URL params or state
  const [roomId, setRoomId] = useState("");
  const [userName, setUserName] = useState(user?.user?.name || "Anonymous");
  const [isConnected, setIsConnected] = useState(false);
  const [isCallActive, setIsCallActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [remoteUserName, setRemoteUserName] = useState("Remote User");

  // Refs
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const localStreamRef = useRef(null);
  const roomIdRef = useRef("");

  // Get roomId from URL query params
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const room = params.get("room");
    if (room) {
      setRoomId(room);
      roomIdRef.current = room;
    }
  }, [location]);

  // WebRTC Configuration
  const rtcConfig = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun2.l.google.com:19302" },
    ],
  };

  // ============= MEDIA FUNCTIONS =============

  // Get local media stream
  const getLocalMedia = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: "user",
        },
        audio: true,
      });

      localStreamRef.current = stream;

      // Show local video
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      console.log("✅ Local media stream obtained");
      return stream;
    } catch (error) {
      console.error("❌ Error getting media:", error);
      toast.error("Camera/Microphone access denied");
      return null;
    }
  };

  // ============= PEER CONNECTION FUNCTIONS =============

  // Create peer connection
  const createPeerConnection = () => {
    const pc = new RTCPeerConnection(rtcConfig);
    peerConnectionRef.current = pc;

    // Add local tracks to peer connection
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    // Handle remote stream
    pc.ontrack = (event) => {
      console.log("📡 Remote stream received");
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = event.streams[0];
        setIsCallActive(true);
      }
    };

    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        console.log("🧊 Sending ICE candidate");
        socket.emit("ice-candidate", {
          roomId: roomIdRef.current,
          candidate: event.candidate,
        });
      }
    };

    // Handle connection state changes
    pc.onconnectionstatechange = () => {
      console.log("🔗 Connection state:", pc.connectionState);
      if (pc.connectionState === "connected") {
        setIsConnected(true);
        setIsCallActive(true);
        toast.success("Connected to remote user!");
      } else if (pc.connectionState === "disconnected") {
        setIsConnected(false);
        setIsCallActive(false);
        toast.warning("Disconnected from remote user");
      } else if (pc.connectionState === "failed") {
        setIsConnected(false);
        setIsCallActive(false);
        toast.error("Connection failed");
      }
    };

    // Handle ICE connection state
    pc.oniceconnectionstatechange = () => {
      console.log("🧊 ICE connection state:", pc.iceConnectionState);
    };

    return pc;
  };

  // ============= SIGNALING FUNCTIONS =============

  // Create and send offer (initiator)
  const createOffer = async () => {
    try {
      const pc = createPeerConnection();
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });

      await pc.setLocalDescription(offer);

      socket.emit("offer", {
        roomId: roomIdRef.current,
        offer: offer,
        userName: userName,
      });

      console.log("📤 Offer sent");
      toast.success("Calling...");
    } catch (error) {
      console.error("❌ Error creating offer:", error);
      toast.error("Failed to create call");
    }
  };

  // Handle incoming offer (receiver)
  const handleOffer = async (data) => {
    try {
      console.log("📥 Offer received from:", data.userName);
      setRemoteUserName(data.userName || "Remote User");

      // Create peer connection
      const pc = createPeerConnection();

      // Set remote description
      await pc.setRemoteDescription(new RTCSessionDescription(data.offer));

      // Create answer
      const answer = await pc.createAnswer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });

      await pc.setLocalDescription(answer);

      socket.emit("answer", {
        roomId: roomIdRef.current,
        answer: answer,
        userName: userName,
      });

      console.log("📤 Answer sent");
      toast.success("Answered call!");
    } catch (error) {
      console.error("❌ Error handling offer:", error);
      toast.error("Failed to answer call");
    }
  };

  // Handle incoming answer
  const handleAnswer = async (data) => {
    try {
      console.log("📥 Answer received from:", data.userName);
      setRemoteUserName(data.userName || "Remote User");

      const pc = peerConnectionRef.current;
      if (pc) {
        await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
        console.log("✅ Remote description set");
      }
    } catch (error) {
      console.error("❌ Error handling answer:", error);
      toast.error("Failed to handle answer");
    }
  };

  // Handle incoming ICE candidate
  const handleIceCandidate = async (data) => {
    try {
      const pc = peerConnectionRef.current;
      if (pc && data.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
        console.log("🧊 ICE candidate added");
      }
    } catch (error) {
      console.error("❌ Error adding ICE candidate:", error);
    }
  };

  // ============= SOCKET EVENT LISTENERS =============

  useEffect(() => {
    // Join room when component mounts
    const joinRoom = () => {
      if (roomId && userName) {
        console.log(`📥 Joining room: ${roomId} as ${userName}`);
        socket.emit("join-room", { roomId, userName });
      }
    };

    // Initialize media and join room
    const initialize = async () => {
      // Get local media first
      const stream = await getLocalMedia();
      if (!stream) return;

      // Join room
      joinRoom();

      // If user is first in room, wait for others
      // The actual call will be initiated when someone joins
    };

    initialize();

    // ============= SOCKET EVENT HANDLERS =============

    // Handle room users update
    const handleRoomUsers = (users) => {
      console.log("👥 Room users:", users);

      // If there's another user and we're not already in a call
      if (users.length > 1 && peerConnectionRef.current === null) {
        // Check if this user is the first (initiator) or second (receiver)
        const isInitiator = users[0]?.socketId === socket.id;

        if (isInitiator) {
          console.log("🎯 I'm the initiator, creating offer...");
          setTimeout(createOffer, 1000);
        } else {
          console.log("🎯 I'm the receiver, waiting for offer...");
        }
      }
    };

    // Handle incoming offer
    const onOffer = (data) => {
      if (data.roomId === roomIdRef.current) {
        console.log("📥 Offer event received");
        handleOffer(data);
      }
    };

    // Handle incoming answer
    const onAnswer = (data) => {
      if (data.roomId === roomIdRef.current) {
        console.log("📥 Answer event received");
        handleAnswer(data);
      }
    };

    // Handle incoming ICE candidate
    const onIceCandidate = (data) => {
      if (data.roomId === roomIdRef.current) {
        console.log("📥 ICE candidate event received");
        handleIceCandidate(data);
      }
    };

    // Handle user joined
    const onUserJoined = (data) => {
      console.log("👤 User joined:", data);
      // If there's another user and we're not in a call
      // Create offer after a short delay
      if (!peerConnectionRef.current && data.userId !== socket.id) {
        setTimeout(createOffer, 1000);
      }
    };

    // Register socket listeners
    socket.on("room-users", handleRoomUsers);
    socket.on("offer", onOffer);
    socket.on("answer", onAnswer);
    socket.on("ice-candidate", onIceCandidate);
    socket.on("user-joined", onUserJoined);

    // Cleanup
    return () => {
      // Cleanup media streams
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
      }

      // Close peer connection
      if (peerConnectionRef.current) {
        peerConnectionRef.current.close();
        peerConnectionRef.current = null;
      }

      // Leave room
      if (roomIdRef.current) {
        socket.emit("leave-room", { roomId: roomIdRef.current });
      }

      // Remove socket listeners
      socket.off("room-users", handleRoomUsers);
      socket.off("offer", onOffer);
      socket.off("answer", onAnswer);
      socket.off("ice-candidate", onIceCandidate);
      socket.off("user-joined", onUserJoined);

      console.log("🧹 Cleanup complete");
    };
  }, [roomId, userName]);

  // ============= UI CONTROLS =============

  // Toggle microphone
  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
        toast.info(audioTrack.enabled ? "Mic unmuted" : "Mic muted");
      }
    }
  };

  // Toggle video
  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOff(!videoTrack.enabled);
        toast.info(videoTrack.enabled ? "Video on" : "Video off");
      }
    }
  };

  // End call
  const endCall = () => {
    // Close peer connection
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }

    // Clear remote video
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }

    setIsConnected(false);
    setIsCallActive(false);
    toast.info("Call ended");

    // Navigate back after a moment
    setTimeout(() => {
      navigate("/dashboard");
    }, 1000);
  };

  // ============= RENDER =============

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <div className="bg-gray-800 px-6 py-4 flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <h1 className="text-xl font-bold text-blue-400">Video Call</h1>
          <span className="text-sm text-gray-400">
            Room: <span className="font-mono text-blue-300">{roomId}</span>
          </span>
        </div>
        <div className="flex items-center space-x-4">
          <span className="text-sm text-gray-400">{userName}</span>
          <button
            onClick={() => navigate("/dashboard")}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition"
          >
            Exit
          </button>
        </div>
      </div>

      {/* Main Video Area */}
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Local Video */}
          <div className="bg-gray-800 rounded-xl overflow-hidden shadow-2xl relative">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-[400px] object-cover bg-gray-900"
            />
            <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 px-3 py-1 rounded-lg text-sm">
              You {isMuted && "🔇"}
            </div>
            <div className="absolute top-4 right-4 bg-black bg-opacity-50 px-3 py-1 rounded-lg text-xs">
              Local
            </div>
          </div>

          {/* Remote Video */}
          <div className="bg-gray-800 rounded-xl overflow-hidden shadow-2xl relative">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-[400px] object-cover bg-gray-900"
            />
            {!isCallActive && (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-900 bg-opacity-75">
                <div className="text-center">
                  <div className="text-6xl mb-4">📞</div>
                  <p className="text-gray-300">
                    {isConnected
                      ? "Connecting..."
                      : "Waiting for connection..."}
                  </p>
                  <p className="text-sm text-gray-500 mt-2">
                    Share room ID:{" "}
                    <span className="font-mono text-blue-400">{roomId}</span>
                  </p>
                </div>
              </div>
            )}
            <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 px-3 py-1 rounded-lg text-sm">
              {remoteUserName}
            </div>
            <div className="absolute top-4 right-4 bg-black bg-opacity-50 px-3 py-1 rounded-lg text-xs">
              Remote
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="mt-8 flex justify-center space-x-4">
          <button
            onClick={toggleMute}
            className={`px-6 py-3 rounded-xl font-medium transition ${
              isMuted
                ? "bg-red-600 hover:bg-red-700"
                : "bg-gray-700 hover:bg-gray-600"
            }`}
          >
            {isMuted ? "🔇 Unmute" : "🎤 Mute"}
          </button>

          <button
            onClick={toggleVideo}
            className={`px-6 py-3 rounded-xl font-medium transition ${
              isVideoOff
                ? "bg-red-600 hover:bg-red-700"
                : "bg-gray-700 hover:bg-gray-600"
            }`}
          >
            {isVideoOff ? "📷 Video On" : "📷 Video Off"}
          </button>

          <button
            onClick={endCall}
            className="px-6 py-3 rounded-xl font-medium transition bg-red-600 hover:bg-red-700"
          >
            📞 End Call
          </button>
        </div>

        {/* Status */}
        <div className="mt-4 text-center text-sm text-gray-400">
          <span
            className={`inline-block w-2 h-2 rounded-full mr-2 ${
              isConnected ? "bg-green-500" : "bg-yellow-500"
            }`}
          />
          {isConnected
            ? "Connected"
            : isCallActive
              ? "Connecting..."
              : "Waiting for connection..."}
        </div>
      </div>
    </div>
  );
};

export default VideoCall;
