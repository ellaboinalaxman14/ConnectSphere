import { useState, useRef, useEffect, useCallback } from "react";
import socket from "../services/socket";
import toast from "react-hot-toast";

// WebRTC Configuration
const rtcConfig = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
  ],
};

export const useWebRTC = (roomId, userName) => {
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [sharingUser, setSharingUser] = useState(null);

  const peerConnections = useRef({});
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const roomIdRef = useRef(roomId);
  const userNameRef = useRef(userName);
  const isSharingRef = useRef(false);

  // Update refs when props change
  useEffect(() => {
    roomIdRef.current = roomId;
    userNameRef.current = userName;
  }, [roomId, userName]);

  // ============= MEDIA FUNCTIONS =============

  // Get local media stream
  const getLocalMedia = useCallback(async () => {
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
      setLocalStream(stream);
      console.log("✅ Local media stream obtained");
      return stream;
    } catch (error) {
      console.error("❌ Error getting media:", error);
      toast.error("Camera/Microphone access denied");
      return null;
    }
  }, []);

  // ============= PEER CONNECTION FUNCTIONS =============

  // Create peer connection for a specific user
  const createPeerConnection = useCallback(
    (socketId) => {
      const pc = new RTCPeerConnection(rtcConfig);

      // Add local tracks to peer connection
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current);
        });
      }

      // Handle remote stream
      pc.ontrack = (event) => {
        console.log(`📡 Remote stream received from ${socketId}`);

        setRemoteStreams((prev) => {
          const exists = prev.find((user) => user.socketId === socketId);
          if (exists) {
            return prev.map((user) =>
              user.socketId === socketId
                ? { ...user, stream: event.streams[0] }
                : user,
            );
          }
          return [
            ...prev,
            {
              socketId: socketId,
              stream: event.streams[0],
              userName:
                participants.find((p) => p.socketId === socketId)?.userName ||
                "Unknown",
            },
          ];
        });
      };

      // Handle ICE candidates
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          console.log(`🧊 Sending ICE candidate to ${socketId}`);
          socket.emit("ice-candidate", {
            roomId: roomIdRef.current,
            candidate: event.candidate,
            targetSocketId: socketId,
          });
        }
      };

      // Handle connection state changes
      pc.onconnectionstatechange = () => {
        console.log(
          `🔗 Connection state with ${socketId}:`,
          pc.connectionState,
        );
        if (pc.connectionState === "connected") {
          setIsConnected(true);
        } else if (pc.connectionState === "disconnected") {
          handleUserLeave(socketId);
        }
      };

      pc.oniceconnectionstatechange = () => {
        console.log(
          `🧊 ICE connection state with ${socketId}:`,
          pc.iceConnectionState,
        );
      };

      peerConnections.current[socketId] = pc;
      return pc;
    },
    [participants],
  );

  // ============= SCREEN SHARING FUNCTIONS =============

  // Start screen sharing
  const startScreenShare = useCallback(async () => {
    try {
      // Check if already sharing
      if (isSharingRef.current) {
        toast.info("Already sharing screen");
        return;
      }

      console.log("🖥️ Starting screen share...");

      // Get screen stream
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          cursor: "always",
          displaySurface: "monitor",
        },
        audio: true,
      });

      screenStreamRef.current = screenStream;
      isSharingRef.current = true;
      setIsSharing(true);

      // Get screen video track
      const screenTrack = screenStream.getVideoTracks()[0];

      // Replace video track in all peer connections
      Object.values(peerConnections.current).forEach((pc) => {
        const sender = pc
          .getSenders()
          .find((s) => s.track && s.track.kind === "video");

        if (sender) {
          sender.replaceTrack(screenTrack);
          console.log("🔄 Replaced video track with screen share");
        }
      });

      // Update local video preview
      if (localStreamRef.current) {
        // Keep audio from camera, replace video with screen
        const audioTrack = localStreamRef.current.getAudioTracks()[0];
        const newStream = new MediaStream();
        if (audioTrack) newStream.addTrack(audioTrack);
        newStream.addTrack(screenTrack);
        localStreamRef.current = newStream;
        setLocalStream(newStream);
      }

      // Notify others about screen share
      socket.emit("screen-share-start", {
        roomId: roomIdRef.current,
        userName: userNameRef.current,
      });

      toast.success("Screen sharing started");

      // Handle user stopping from browser
      screenTrack.onended = () => {
        console.log("🛑 Screen share stopped by user");
        stopScreenShare();
      };

      console.log("✅ Screen sharing started");
    } catch (error) {
      console.error("❌ Error starting screen share:", error);
      if (error.name === "NotAllowedError") {
        toast.error("Screen sharing permission denied");
      } else if (error.name === "NotFoundError") {
        toast.error("No screen sharing source found");
      } else {
        toast.error("Failed to start screen sharing");
      }
      isSharingRef.current = false;
      setIsSharing(false);
    }
  }, []);

  // Stop screen sharing
  const stopScreenShare = useCallback(async () => {
    try {
      console.log("🛑 Stopping screen share...");

      if (!isSharingRef.current) {
        return;
      }

      // Stop screen stream tracks
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((track) => track.stop());
        screenStreamRef.current = null;
      }

      isSharingRef.current = false;
      setIsSharing(false);

      // Get camera video track
      const cameraStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });

      const cameraTrack = cameraStream.getVideoTracks()[0];
      const audioTrack = cameraStream.getAudioTracks()[0];

      // Restore camera in all peer connections
      Object.values(peerConnections.current).forEach((pc) => {
        const sender = pc
          .getSenders()
          .find((s) => s.track && s.track.kind === "video");

        if (sender) {
          sender.replaceTrack(cameraTrack);
          console.log("🔄 Restored camera track");
        }
      });

      // Update local stream
      const newStream = new MediaStream();
      if (audioTrack) newStream.addTrack(audioTrack);
      newStream.addTrack(cameraTrack);
      localStreamRef.current = newStream;
      setLocalStream(newStream);

      // Notify others
      socket.emit("screen-share-stop", {
        roomId: roomIdRef.current,
      });

      toast.info("Screen sharing stopped");
      console.log("✅ Screen sharing stopped");
    } catch (error) {
      console.error("❌ Error stopping screen share:", error);
      toast.error("Failed to stop screen sharing");
    }
  }, []);

  // ============= SIGNALING FUNCTIONS =============

  const createOffer = useCallback(
    async (targetSocketId) => {
      try {
        let pc = peerConnections.current[targetSocketId];
        if (!pc) {
          pc = createPeerConnection(targetSocketId);
        }

        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });

        await pc.setLocalDescription(offer);

        socket.emit("offer", {
          roomId: roomIdRef.current,
          offer: offer,
          targetSocketId: targetSocketId,
          userName: userNameRef.current,
        });

        console.log(`📤 Offer sent to ${targetSocketId}`);
      } catch (error) {
        console.error("❌ Error creating offer:", error);
      }
    },
    [createPeerConnection],
  );

  const handleOffer = useCallback(
    async (data) => {
      try {
        const { offer, targetSocketId, userName: remoteUserName } = data;

        if (targetSocketId && targetSocketId !== socket.id) {
          return;
        }

        console.log(`📥 Offer received from ${remoteUserName}`);

        let pc = peerConnections.current[socket.id];
        if (!pc) {
          pc = createPeerConnection(socket.id);
        }

        await pc.setRemoteDescription(new RTCSessionDescription(offer));

        const answer = await pc.createAnswer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });

        await pc.setLocalDescription(answer);

        socket.emit("answer", {
          roomId: roomIdRef.current,
          answer: answer,
          targetSocketId: socket.id,
          userName: userNameRef.current,
        });

        console.log(`📤 Answer sent to ${remoteUserName}`);
      } catch (error) {
        console.error("❌ Error handling offer:", error);
      }
    },
    [createPeerConnection],
  );

  const handleAnswer = useCallback(async (data) => {
    try {
      const { answer, targetSocketId } = data;

      if (targetSocketId && targetSocketId !== socket.id) {
        return;
      }

      const pc = peerConnections.current[socket.id];
      if (pc) {
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
        console.log("✅ Remote description set");
      }
    } catch (error) {
      console.error("❌ Error handling answer:", error);
    }
  }, []);

  const handleIceCandidate = useCallback(async (data) => {
    try {
      const { candidate, targetSocketId } = data;

      if (targetSocketId && targetSocketId !== socket.id) {
        return;
      }

      const pc = peerConnections.current[socket.id];
      if (pc && candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
        console.log("🧊 ICE candidate added");
      }
    } catch (error) {
      console.error("❌ Error adding ICE candidate:", error);
    }
  }, []);

  // ============= PARTICIPANT MANAGEMENT =============

  const handleUserJoined = useCallback(
    async (data) => {
      const { userId, userName: newUserName } = data;

      if (userId === socket.id) return;

      console.log(`👤 New user joined: ${newUserName} (${userId})`);

      setParticipants((prev) => {
        const exists = prev.find((p) => p.socketId === userId);
        if (exists) return prev;
        return [...prev, { socketId: userId, userName: newUserName }];
      });

      const pc = createPeerConnection(userId);
      peerConnections.current[userId] = pc;

      setTimeout(() => {
        createOffer(userId);
      }, 500);
    },
    [createPeerConnection, createOffer],
  );

  const handleUserLeave = useCallback(
    (socketId) => {
      console.log(`👋 User left: ${socketId}`);

      setParticipants((prev) => prev.filter((p) => p.socketId !== socketId));
      setRemoteStreams((prev) =>
        prev.filter((user) => user.socketId !== socketId),
      );

      if (peerConnections.current[socketId]) {
        peerConnections.current[socketId].close();
        delete peerConnections.current[socketId];
      }

      // If the user who was sharing left, clear sharing status
      if (sharingUser === socketId) {
        setSharingUser(null);
      }
    },
    [sharingUser],
  );

  // ============= ROOM MANAGEMENT =============

  const initializeRoom = useCallback(async () => {
    const stream = await getLocalMedia();
    if (!stream) return;

    socket.emit("join-room", {
      roomId: roomIdRef.current,
      userName: userNameRef.current,
    });

    console.log(
      `📥 Joined room: ${roomIdRef.current} as ${userNameRef.current}`,
    );
  }, [getLocalMedia]);

  // ============= CONTROLS =============

  const toggleMute = useCallback(() => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
        toast.info(audioTrack.enabled ? "Mic unmuted" : "Mic muted");
      }
    }
  }, []);

  const toggleVideo = useCallback(() => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOff(!videoTrack.enabled);
        toast.info(videoTrack.enabled ? "Video on" : "Video off");
      }
    }
  }, []);

  const leaveMeeting = useCallback(() => {
    // Stop screen share if active
    if (isSharingRef.current) {
      stopScreenShare();
    }

    Object.keys(peerConnections.current).forEach((socketId) => {
      if (peerConnections.current[socketId]) {
        peerConnections.current[socketId].close();
        delete peerConnections.current[socketId];
      }
    });

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
    }

    socket.emit("leave-room", { roomId: roomIdRef.current });

    setRemoteStreams([]);
    setParticipants([]);
    setIsConnected(false);
    setIsSharing(false);
    isSharingRef.current = false;

    console.log("👋 Left meeting");
  }, [stopScreenShare]);

  // ============= SOCKET EVENT LISTENERS =============

  useEffect(() => {
    const handleRoomUsers = (users) => {
      console.log("👥 Room users:", users);
      setParticipants(users);

      users.forEach((user) => {
        if (user.socketId !== socket.id) {
          const pc = createPeerConnection(user.socketId);
          peerConnections.current[user.socketId] = pc;
        }
      });
    };

    const handleUserJoinedEvent = (data) => {
      handleUserJoined(data);
    };

    const handleUserLeft = (data) => {
      handleUserLeave(data.socketId);
    };

    const handleOffer = (data) => {
      if (data.targetSocketId && data.targetSocketId !== socket.id) return;
      handleOffer(data);
    };

    const handleAnswer = (data) => {
      if (data.targetSocketId && data.targetSocketId !== socket.id) return;
      handleAnswer(data);
    };

    const handleIceCandidate = (data) => {
      if (data.targetSocketId && data.targetSocketId !== socket.id) return;
      handleIceCandidate(data);
    };

    // ============= SCREEN SHARING EVENTS =============

    const handleScreenShareStart = (data) => {
      console.log(`🖥️ ${data.userName} started screen sharing`);
      setSharingUser(data.userId || data.socketId);
      toast.info(`${data.userName} is sharing their screen`);
    };

    const handleScreenShareStop = () => {
      console.log("🖥️ Screen sharing stopped");
      setSharingUser(null);
      toast.info("Screen sharing stopped");
    };

    // Register socket listeners
    socket.on("room-users", handleRoomUsers);
    socket.on("user-joined", handleUserJoinedEvent);
    socket.on("user-left", handleUserLeft);
    socket.on("offer", handleOffer);
    socket.on("answer", handleAnswer);
    socket.on("ice-candidate", handleIceCandidate);
    socket.on("screen-share-start", handleScreenShareStart);
    socket.on("screen-share-stop", handleScreenShareStop);

    initializeRoom();

    return () => {
      socket.off("room-users", handleRoomUsers);
      socket.off("user-joined", handleUserJoinedEvent);
      socket.off("user-left", handleUserLeft);
      socket.off("offer", handleOffer);
      socket.off("answer", handleAnswer);
      socket.off("ice-candidate", handleIceCandidate);
      socket.off("screen-share-start", handleScreenShareStart);
      socket.off("screen-share-stop", handleScreenShareStop);

      Object.keys(peerConnections.current).forEach((socketId) => {
        if (peerConnections.current[socketId]) {
          peerConnections.current[socketId].close();
        }
      });

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
      }

      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, [initializeRoom, handleUserJoined, handleUserLeave, createPeerConnection]);

  return {
    localStream,
    remoteStreams,
    participants,
    isConnected,
    isMuted,
    isVideoOff,
    isSharing,
    sharingUser,
    toggleMute,
    toggleVideo,
    startScreenShare,
    stopScreenShare,
    leaveMeeting,
    localStreamRef,
  };
};

export default useWebRTC;
