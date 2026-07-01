import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navbar */}
      <nav className="bg-white shadow-md px-6 py-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-bold text-blue-600">RealTime</h1>
            <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded-full">
              Dashboard
            </span>
          </div>

          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className="w-10 h-10 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold">
                {user?.user?.name?.charAt(0).toUpperCase() || "U"}
              </div>
              <span className="text-gray-700 font-medium hidden sm:block">
                {user?.user?.name}
              </span>
            </div>

            <button
              onClick={handleLogout}
              className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg transition duration-200 text-sm font-medium"
            >
              Logout
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Welcome Card */}
          <div className="bg-white rounded-lg shadow-md p-6 col-span-full">
            <h2 className="text-2xl font-bold text-gray-800">
              Welcome, {user?.user?.name}! 👋
            </h2>
            <p className="text-gray-600 mt-2">
              You are ready to start collaborating.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="bg-green-100 text-green-800 text-xs px-3 py-1 rounded-full">
                ✓ Email: {user?.user?.email}
              </span>
              <span className="bg-blue-100 text-blue-800 text-xs px-3 py-1 rounded-full">
                ✓ Authenticated
              </span>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition">
            <div className="text-3xl mb-2">📹</div>
            <h3 className="font-bold text-gray-800">Start Meeting</h3>
            <p className="text-gray-600 text-sm">Create a new meeting room</p>
            <button
              onClick={() => navigate("/meeting")}
              className="mt-4 bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg text-sm transition"
            >
              New Meeting
            </button>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition">
            <div className="text-3xl mb-2">🔗</div>
            <h3 className="font-bold text-gray-800">Join Meeting</h3>
            <p className="text-gray-600 text-sm">Enter a meeting ID</p>
            <button
              onClick={() => navigate("/meeting")}
              className="mt-4 bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-lg text-sm transition"
            >
              Join Meeting
            </button>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition">
            <div className="text-3xl mb-2">👤</div>
            <h3 className="font-bold text-gray-800">Your Profile</h3>
            <p className="text-gray-600 text-sm">View and edit profile</p>
            <button className="mt-4 bg-purple-500 hover:bg-purple-600 text-white px-4 py-2 rounded-lg text-sm transition">
              Profile
            </button>
          </div>
        </div>
        // In the Quick Actions section
        <div className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition">
          <div className="text-3xl mb-2">📹</div>
          <h3 className="font-bold text-gray-800">Video Call</h3>
          <p className="text-gray-600 text-sm">Start a 1-on-1 video call</p>
          <button
            onClick={() => {
              const room = Math.random().toString(36).substring(7);
              navigate(`/video-call?room=${room}`);
            }}
            className="mt-4 bg-purple-500 hover:bg-purple-600 text-white px-4 py-2 rounded-lg text-sm transition"
          >
            Start Call
          </button>
        </div>
        // In the Quick Actions section
        <div className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition">
          <div className="text-3xl mb-2">👥</div>
          <h3 className="font-bold text-gray-800">Group Call</h3>
          <p className="text-gray-600 text-sm">Multi-user video conference</p>
          <button
            onClick={() => {
              const room = Math.random().toString(36).substring(7);
              navigate(`/meeting-room?room=${room}`);
            }}
            className="mt-4 bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm transition"
          >
            Start Group Call
          </button>
        </div>
        // In the Quick Actions section
        <div className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition">
          <div className="text-3xl mb-2">🎨</div>
          <h3 className="font-bold text-gray-800">Whiteboard</h3>
          <p className="text-gray-600 text-sm">Collaborative drawing board</p>
          <button
            onClick={() => {
              const room = Math.random().toString(36).substring(7);
              navigate(`/whiteboard?room=${room}`);
            }}
            className="mt-4 bg-purple-500 hover:bg-purple-600 text-white px-4 py-2 rounded-lg text-sm transition"
          >
            Open Whiteboard
          </button>
        </div>
        // In the Quick Actions section, add:
        <div className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition">
          <div className="text-3xl mb-2">🔍</div>
          <h3 className="font-bold text-gray-800">Find Users</h3>
          <p className="text-gray-600 text-sm">
            Search and connect with others
          </p>
          <button
            onClick={() => navigate("/search")}
            className="mt-4 bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm transition"
          >
            Search Users
          </button>
        </div>
        {/* User Info Card */}
        <div className="mt-8 bg-white rounded-lg shadow-md p-6">
          <h3 className="font-bold text-gray-800 mb-4">Your Account Details</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-500">Name</p>
              <p className="font-medium">{user?.user?.name}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Email</p>
              <p className="font-medium">{user?.user?.email}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">User ID</p>
              <p className="font-mono text-sm">{user?.user?.id || "N/A"}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Status</p>
              <p className="text-green-600 font-medium">✅ Active</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
