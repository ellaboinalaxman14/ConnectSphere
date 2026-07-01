import React, { useState, useEffect } from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { getSocket } from "./services/socket";
import {
  acceptDirectCall,
  handleIceCandidate,
  handleAnswer,
  endDirectCall,
  addCallListener,
  removeCallListener,
} from "./services/directCall";
import IncomingCall from "./components/IncomingCall";
import DirectCallModal from "./components/DirectCallModal";
import toast from "react-hot-toast";

// Pages
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Meeting from "./pages/Meeting";
import MeetingRoom from "./pages/MeetingRoom";
import WhiteboardRoom from "./pages/WhiteboardRoom";
import Profile from "./pages/Profile";
import SearchUsers from "./pages/SearchUsers";
import UserProfile from "./pages/UserProfile";

// Components
import ProtectedRoute from "./components/ProtectedRoute";

function App() {
  const { loading, user } = useAuth();
  const navigate = useNavigate();

  const [incomingCall, setIncomingCall] = useState(null);
  const [showCallModal, setShowCallModal] = useState(false);
  const [callTarget, setCallTarget] = useState(null);
  const [isCallActive, setIsCallActive] = useState(false);

  // ============= SOCKET LISTENERS FOR CALLS =============
  useEffect(() => {
    const socket = getSocket();
    if (!socket) {
      console.log("⚠️ Socket not available for call listeners");
      return;
    }

    console.log("📡 Setting up call socket listeners");

    // ===== INCOMING CALL =====
    const handleIncomingCall = (data) => {
      console.log("📞 [RECEIVER] Incoming call received:", data);
      setIncomingCall(data);

      // Show toast notification
      toast.custom(
        (t) => (
          <div
            className={`${
              t.visible ? "animate-enter" : "animate-leave"
            } max-w-md w-full bg-gray-800 shadow-lg rounded-lg pointer-events-auto flex ring-1 ring-black ring-opacity-5`}
          >
            <div className="flex-1 w-0 p-4">
              <div className="flex items-start">
                <div className="flex-shrink-0 pt-0.5">
                  <div className="h-10 w-10 rounded-full bg-purple-500 flex items-center justify-center text-white text-xl">
                    📞
                  </div>
                </div>
                <div className="ml-3 flex-1">
                  <p className="text-sm font-medium text-white">
                    {data.callerName}
                  </p>
                  <p className="text-sm text-gray-300">
                    Incoming {data.type === "video" ? "Video" : "Audio"} Call
                  </p>
                </div>
              </div>
            </div>
            <div className="flex border-l border-gray-700">
              <button
                onClick={() => {
                  toast.dismiss(t.id);
                  handleRejectCall(data.callerId);
                }}
                className="w-full border border-transparent rounded-none rounded-r-lg p-4 flex items-center justify-center text-sm font-medium text-red-500 hover:text-red-400 hover:bg-gray-700 focus:outline-none transition"
              >
                Decline
              </button>
              <button
                onClick={() => {
                  toast.dismiss(t.id);
                  handleAcceptCall(data);
                }}
                className="w-full border border-transparent rounded-none rounded-r-lg p-4 flex items-center justify-center text-sm font-medium text-green-500 hover:text-green-400 hover:bg-gray-700 focus:outline-none transition"
              >
                Accept
              </button>
            </div>
          </div>
        ),
        { duration: 30000 },
      );
    };

    // ===== CALL ACCEPTED (Caller receives this) =====
    const handleCallAccepted = async (data) => {
      console.log("✅ [CALLER] Call accepted by receiver:", data);

      // Handle the answer
      if (data.answer) {
        await handleAnswer(data.answer);
      }

      setIsCallActive(true);
      setShowCallModal(true);
      setCallTarget({
        userId: data.receiverId,
        name: data.receiverName || "Remote User",
        isIncoming: false,
        type: "video",
      });

      toast.dismiss("calling");
      toast.success("Call connected!");
      console.log("✅ [CALLER] Call screen should now open");
    };

    // ===== CALL REJECTED =====
    const handleCallRejected = (data) => {
      console.log("❌ Call rejected:", data);
      setIncomingCall(null);
      toast.dismiss("calling");
      toast.error(`${data.receiverName || "User"} declined the call`);
    };

    // ===== CALL ENDED =====
    const handleCallEnded = (data) => {
      console.log("📞 Call ended:", data);
      setShowCallModal(false);
      setCallTarget(null);
      setIncomingCall(null);
      setIsCallActive(false);

      if (callTarget?.userId) {
        endDirectCall(callTarget.userId);
      }

      toast.dismiss("calling");
      toast.info("Call ended");
    };

    // ===== ICE CANDIDATE =====
    const handleIceCandidateEvent = async (data) => {
      console.log("🧊 Received ICE candidate from:", data.fromUserId);
      await handleIceCandidate(data.candidate);
    };

    // ===== CALL ERROR =====
    const handleCallError = (data) => {
      console.error("❌ Call error:", data);
      toast.dismiss("calling");
      toast.error(data.message || "Call failed");
      setIncomingCall(null);
      setIsCallActive(false);
    };

    // Register all listeners
    socket.on("incoming-call", handleIncomingCall);
    socket.on("call-accepted", handleCallAccepted);
    socket.on("call-rejected", handleCallRejected);
    socket.on("call-ended", handleCallEnded);
    socket.on("direct-ice-candidate", handleIceCandidateEvent);
    socket.on("call-error", handleCallError);

    // ===== CLEANUP =====
    return () => {
      console.log("🧹 Cleaning up call socket listeners");
      socket.off("incoming-call", handleIncomingCall);
      socket.off("call-accepted", handleCallAccepted);
      socket.off("call-rejected", handleCallRejected);
      socket.off("call-ended", handleCallEnded);
      socket.off("direct-ice-candidate", handleIceCandidateEvent);
      socket.off("call-error", handleCallError);
    };
  }, [callTarget]);

  // ============= CALL HANDLERS =============

  // ✅ Accept incoming call (Receiver)
  const handleAcceptCall = async (data) => {
    try {
      console.log("✅ [RECEIVER] Accepting call from:", data.callerId);

      const result = await acceptDirectCall(
        data.callerId,
        data.offer,
        data.type === "video",
      );

      console.log("✅ [RECEIVER] Call accepted, local stream attached");

      // ✅ Clear incoming call state
      setIncomingCall(null);

      // ✅ Open call screen for receiver
      setIsCallActive(true);
      setShowCallModal(true);
      setCallTarget({
        userId: data.callerId,
        name: data.callerName,
        isIncoming: true,
        type: data.type || "video",
        incomingData: data,
      });

      toast.success("Call connected!");
      console.log("✅ [RECEIVER] Call screen should now open");
    } catch (error) {
      console.error("❌ [RECEIVER] Error accepting call:", error);
      toast.error(error.message || "Failed to accept call");
      setIncomingCall(null);
    }
  };

  // ✅ Reject incoming call
  const handleRejectCall = (callerId) => {
    console.log("❌ [RECEIVER] Rejecting call from:", callerId);
    const socket = getSocket();
    if (socket) {
      socket.emit("reject-call", { callerId });
    }
    setIncomingCall(null);
  };

  // ✅ Close call modal
  const handleCloseCallModal = () => {
    console.log("📞 Closing call modal");
    if (isCallActive && callTarget?.userId) {
      endDirectCall(callTarget.userId);
    }
    setShowCallModal(false);
    setCallTarget(null);
    setIsCallActive(false);
    toast.dismiss("calling");
  };

  // ============= LOADING STATE =============
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900 text-white">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  // ============= RENDER =============
  return (
    <>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Protected Routes */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/search"
          element={
            <ProtectedRoute>
              <SearchUsers />
            </ProtectedRoute>
          }
        />
        <Route
          path="/users/:id"
          element={
            <ProtectedRoute>
              <UserProfile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/meeting"
          element={
            <ProtectedRoute>
              <Meeting />
            </ProtectedRoute>
          }
        />
        <Route
          path="/meeting-room"
          element={
            <ProtectedRoute>
              <MeetingRoom />
            </ProtectedRoute>
          }
        />
        <Route
          path="/whiteboard"
          element={
            <ProtectedRoute>
              <WhiteboardRoom />
            </ProtectedRoute>
          }
        />

        {/* 404 */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>

      {/* ===== INCOMING CALL POPUP ===== */}
      {incomingCall && (
        <IncomingCall
          callerName={incomingCall.callerName}
          callerId={incomingCall.callerId}
          type={incomingCall.type || "video"}
          onAccept={() => handleAcceptCall(incomingCall)}
          onReject={() => handleRejectCall(incomingCall.callerId)}
        />
      )}

      {/* ===== DIRECT CALL MODAL ===== */}
      {showCallModal && callTarget && (
        <DirectCallModal
          isOpen={showCallModal}
          onClose={handleCloseCallModal}
          targetUserId={callTarget.userId}
          targetName={callTarget.name}
          isIncoming={callTarget.isIncoming || false}
          incomingData={callTarget.incomingData || null}
        />
      )}
    </>
  );
}

export default App;
