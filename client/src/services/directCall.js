import { getSocket } from "./socket";

let peerConnection = null;
let localStream = null;
let remoteStream = null;
let callListeners = [];

// WebRTC Configuration
const rtcConfig = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    { urls: "stun:stun3.l.google.com:19302" },
    { urls: "stun:stun4.l.google.com:19302" },
  ],
  iceCandidatePoolSize: 10,
};

// ============= START DIRECT CALL =============
export const startDirectCall = async (targetUserId, isVideo = true) => {
  const socket = getSocket();
  if (!socket) {
    throw new Error("Socket not connected");
  }

  try {
    console.log("📞 Starting direct call to:", targetUserId, "Video:", isVideo);

    // ✅ STEP 1: Get local media
    console.log("📹 Requesting media: video=", isVideo, "audio=true");
    localStream = await navigator.mediaDevices.getUserMedia({
      video: isVideo,
      audio: true,
    });
    console.log("✅ Local stream obtained:", {
      trackCount: localStream.getTracks().length,
      tracks: localStream
        .getTracks()
        .map((t) => ({ kind: t.kind, enabled: t.enabled, id: t.id })),
    });

    // ✅ STEP 2: Create peer connection
    peerConnection = new RTCPeerConnection(rtcConfig);
    console.log("✅ Peer connection created");

    // ✅ STEP 3: Add local tracks to peer connection
    localStream.getTracks().forEach((track) => {
      peerConnection.addTrack(track, localStream);
      console.log("📤 Added track to peer:", {
        kind: track.kind,
        id: track.id,
      });
    });

    // ✅ STEP 4: Handle remote stream
    peerConnection.ontrack = (event) => {
      console.log("📥 REMOTE TRACK EVENT FIRED!", {
        trackCount: event.streams[0].getTracks().length,
        tracks: event.streams[0]
          .getTracks()
          .map((t) => ({ kind: t.kind, id: t.id })),
      });
      remoteStream = event.streams[0];
      callListeners.forEach((listener) => {
        listener.onRemoteStream?.(remoteStream);
      });
    };

    // ✅ STEP 5: Handle ICE candidates
    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        console.log("🧊 ICE candidate generated:", {
          type: event.candidate.type,
          protocol: event.candidate.protocol,
        });
        socket.emit("direct-ice-candidate", {
          targetUserId,
          candidate: event.candidate,
        });
      } else {
        console.log("🧊 ICE gathering complete");
      }
    };

    // ✅ STEP 6: Track connection state
    peerConnection.onconnectionstatechange = () => {
      console.log("🔗 Connection state:", peerConnection.connectionState);
      if (peerConnection.connectionState === "connected") {
        console.log("✅ WebRTC connection established!");
        callListeners.forEach((listener) => {
          listener.onConnected?.();
        });
      } else if (peerConnection.connectionState === "failed") {
        console.error("❌ WebRTC connection failed");
        callListeners.forEach((listener) => {
          listener.onError?.("Connection failed");
        });
      }
    };

    // ✅ STEP 7: Track ICE connection state
    peerConnection.oniceconnectionstatechange = () => {
      console.log(
        "🧊 ICE connection state:",
        peerConnection.iceConnectionState,
      );
    };

    // ✅ STEP 8: Track signaling state
    peerConnection.onsignalingstatechange = () => {
      console.log("📡 Signaling state:", peerConnection.signalingState);
    };

    // ✅ STEP 9: Create offer
    console.log("📤 Creating offer...");
    const offer = await peerConnection.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: isVideo,
    });
    console.log("📤 Offer created:", {
      type: offer.type,
      sdp: offer.sdp?.substring(0, 100) + "...",
    });

    await peerConnection.setLocalDescription(offer);
    console.log("✅ Local description set (offer)");

    // ✅ STEP 10: Send offer via socket
    console.log("📤 Sending call offer to:", targetUserId);
    socket.emit("call-user", {
      receiverId: targetUserId,
      type: isVideo ? "video" : "audio",
      offer: offer,
    });
    console.log("📤 Call offer sent");

    return { localStream, peerConnection };
  } catch (error) {
    console.error("❌ Error starting direct call:", error);
    throw error;
  }
};

// ============= ACCEPT DIRECT CALL =============
export const acceptDirectCall = async (callerId, offer, isVideo = true) => {
  const socket = getSocket();
  if (!socket) {
    throw new Error("Socket not connected");
  }

  try {
    console.log("✅ Accepting call from:", callerId, "Video:", isVideo);

    // ✅ STEP 1: Get local media
    console.log("📹 Requesting media: video=", isVideo, "audio=true");
    localStream = await navigator.mediaDevices.getUserMedia({
      video: isVideo,
      audio: true,
    });
    console.log("✅ Local stream obtained:", {
      trackCount: localStream.getTracks().length,
      tracks: localStream
        .getTracks()
        .map((t) => ({ kind: t.kind, enabled: t.enabled, id: t.id })),
    });

    // ✅ STEP 2: Create peer connection
    peerConnection = new RTCPeerConnection(rtcConfig);
    console.log("✅ Peer connection created");

    // ✅ STEP 3: Add local tracks
    localStream.getTracks().forEach((track) => {
      peerConnection.addTrack(track, localStream);
      console.log("📤 Added track to peer:", {
        kind: track.kind,
        id: track.id,
      });
    });

    // ✅ STEP 4: Handle remote stream
    peerConnection.ontrack = (event) => {
      console.log("📥 REMOTE TRACK EVENT FIRED!", {
        trackCount: event.streams[0].getTracks().length,
        tracks: event.streams[0]
          .getTracks()
          .map((t) => ({ kind: t.kind, id: t.id })),
      });
      remoteStream = event.streams[0];
      callListeners.forEach((listener) => {
        listener.onRemoteStream?.(remoteStream);
      });
    };

    // ✅ STEP 5: Handle ICE candidates
    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        console.log("🧊 ICE candidate generated:", {
          type: event.candidate.type,
          protocol: event.candidate.protocol,
        });
        socket.emit("direct-ice-candidate", {
          targetUserId: callerId,
          candidate: event.candidate,
        });
      } else {
        console.log("🧊 ICE gathering complete");
      }
    };

    // ✅ STEP 6: Track connection state
    peerConnection.onconnectionstatechange = () => {
      console.log("🔗 Connection state:", peerConnection.connectionState);
      if (peerConnection.connectionState === "connected") {
        console.log("✅ WebRTC connection established!");
        callListeners.forEach((listener) => {
          listener.onConnected?.();
        });
      } else if (peerConnection.connectionState === "failed") {
        console.error("❌ WebRTC connection failed");
        callListeners.forEach((listener) => {
          listener.onError?.("Connection failed");
        });
      }
    };

    peerConnection.oniceconnectionstatechange = () => {
      console.log(
        "🧊 ICE connection state:",
        peerConnection.iceConnectionState,
      );
    };

    peerConnection.onsignalingstatechange = () => {
      console.log("📡 Signaling state:", peerConnection.signalingState);
    };

    // ✅ STEP 7: Set remote description (offer)
    console.log("📥 Setting remote description (offer)...");
    await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
    console.log("✅ Remote description set (offer)");

    // ✅ STEP 8: Create answer
    console.log("📤 Creating answer...");
    const answer = await peerConnection.createAnswer();
    console.log("📤 Answer created:", {
      type: answer.type,
      sdp: answer.sdp?.substring(0, 100) + "...",
    });

    await peerConnection.setLocalDescription(answer);
    console.log("✅ Local description set (answer)");

    // ✅ STEP 9: Send answer via socket
    console.log("📤 Sending answer to:", callerId);
    socket.emit("accept-call", {
      callerId: callerId,
      answer: answer,
    });
    console.log("📤 Call answer sent");

    return { localStream, peerConnection };
  } catch (error) {
    console.error("❌ Error accepting call:", error);
    throw error;
  }
};

// ============= HANDLE INCOMING ICE CANDIDATE =============
export const handleIceCandidate = async (candidate) => {
  try {
    if (!peerConnection) {
      console.warn("⚠️ No peer connection to add ICE candidate");
      return;
    }
    console.log("🧊 Adding ICE candidate:", {
      type: candidate.type,
      protocol: candidate.protocol,
    });
    await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
    console.log("🧊 ICE candidate added");
  } catch (error) {
    console.error("❌ Error adding ICE candidate:", error);
  }
};

// ============= HANDLE INCOMING ANSWER =============
export const handleAnswer = async (answer) => {
  try {
    if (!peerConnection) {
      console.warn("⚠️ No peer connection to set answer");
      return;
    }
    console.log("📥 Setting remote description (answer)...");
    await peerConnection.setRemoteDescription(
      new RTCSessionDescription(answer),
    );
    console.log("✅ Remote description set (answer)");
  } catch (error) {
    console.error("❌ Error setting answer:", error);
  }
};

// ============= END CALL =============
export const endDirectCall = (targetUserId) => {
  console.log("📞 Ending call");

  const socket = getSocket();
  if (socket && targetUserId) {
    socket.emit("end-call", { targetUserId });
  }

  if (peerConnection) {
    peerConnection.close();
    peerConnection = null;
    console.log("🔌 Peer connection closed");
  }

  if (localStream) {
    localStream.getTracks().forEach((track) => {
      track.stop();
      console.log("🛑 Track stopped:", track.kind);
    });
    localStream = null;
  }

  remoteStream = null;
  callListeners = [];
  console.log("✅ Call cleaned up");
};

// ============= TOGGLE AUDIO =============
export const toggleAudio = () => {
  if (localStream) {
    const audioTrack = localStream.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      console.log("🎤 Audio:", audioTrack.enabled ? "unmuted" : "muted");
      return audioTrack.enabled;
    }
  }
  return false;
};

// ============= TOGGLE VIDEO =============
export const toggleVideo = () => {
  if (localStream) {
    const videoTrack = localStream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      console.log("📷 Video:", videoTrack.enabled ? "on" : "off");
      return videoTrack.enabled;
    }
  }
  return false;
};

// ============= LISTENERS =============
export const addCallListener = (listener) => {
  callListeners.push(listener);
};

export const removeCallListener = (listener) => {
  callListeners = callListeners.filter((l) => l !== listener);
};

export const isInCall = () => !!peerConnection;

export const getLocalStream = () => localStream;
export const getRemoteStream = () => remoteStream;
