import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import API from "../services/api";
import useDebounce from "../hooks/useDebounce";
import OnlineStatus from "./OnlineStatus";
import UserCard from "./UserCard";

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const debouncedSearch = useDebounce(searchQuery, 300);

  // Search users
  useEffect(() => {
    const searchUsers = async () => {
      if (!debouncedSearch || debouncedSearch.length < 2) {
        setSearchResults([]);
        return;
      }

      setIsSearching(true);
      try {
        const { data } = await API.get(`/users/search?q=${debouncedSearch}`);
        setSearchResults(data.users || []);
      } catch (error) {
        console.error("Search error:", error);
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    };

    searchUsers();
  }, [debouncedSearch]);

  const handleSearchFocus = () => {
    setShowSearchResults(true);
  };

  const handleSearchBlur = () => {
    setTimeout(() => setShowSearchResults(false), 200);
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="bg-gray-900 text-white shadow-lg sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link to="/dashboard" className="flex items-center space-x-2">
            <span className="text-2xl">🚀</span>
            <span className="text-xl font-bold text-blue-400">RealTime</span>
          </Link>

          {/* Navigation Links */}
          <div className="hidden md:flex items-center space-x-4">
            <Link
              to="/dashboard"
              className={`px-3 py-2 rounded-lg text-sm font-medium transition ${
                isActive("/dashboard")
                  ? "bg-blue-600 text-white"
                  : "hover:bg-gray-800 text-gray-300"
              }`}
            >
              🏠 Home
            </Link>
            <Link
              to="/meeting"
              className={`px-3 py-2 rounded-lg text-sm font-medium transition ${
                isActive("/meeting")
                  ? "bg-blue-600 text-white"
                  : "hover:bg-gray-800 text-gray-300"
              }`}
            >
              📹 Meetings
            </Link>
            <Link
              to="/files"
              className={`px-3 py-2 rounded-lg text-sm font-medium transition ${
                isActive("/files")
                  ? "bg-blue-600 text-white"
                  : "hover:bg-gray-800 text-gray-300"
              }`}
            >
              📁 Files
            </Link>
            <Link
              to="/messages"
              className={`px-3 py-2 rounded-lg text-sm font-medium transition ${
                isActive("/messages")
                  ? "bg-blue-600 text-white"
                  : "hover:bg-gray-800 text-gray-300"
              }`}
            >
              💬 Messages
            </Link>
          </div>

          {/* Search Bar */}
          <div className="flex-1 max-w-md mx-4 relative">
            <div className="relative">
              <input
                type="text"
                placeholder="🔍 Search users..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={handleSearchFocus}
                onBlur={handleSearchBlur}
                className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-blue-500 text-sm text-white placeholder-gray-400"
              />
              {isSearching && (
                <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                  <svg
                    className="animate-spin h-4 w-4 text-gray-400"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                      fill="none"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                </div>
              )}
            </div>

            {/* Search Results Dropdown */}
            {showSearchResults &&
              (searchResults.length > 0 || debouncedSearch.length >= 2) && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-gray-800 rounded-lg shadow-xl border border-gray-700 max-h-96 overflow-y-auto z-50">
                  {searchResults.length === 0 && debouncedSearch.length >= 2 ? (
                    <div className="p-4 text-center text-gray-400 text-sm">
                      No users found
                    </div>
                  ) : (
                    searchResults.map((result) => (
                      <Link
                        key={result._id}
                        to={`/users/${result._id}`}
                        className="block hover:bg-gray-700 transition"
                        onClick={() => setShowSearchResults(false)}
                      >
                        <div className="flex items-center space-x-3 p-3">
                          {result.avatar ? (
                            <img
                              src={result.avatar}
                              alt={result.name}
                              className="w-10 h-10 rounded-full object-cover"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold">
                              {result.name?.charAt(0).toUpperCase() || "U"}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white truncate">
                              {result.name}
                            </p>
                            <p className="text-xs text-gray-400 truncate">
                              @{result.username}
                            </p>
                          </div>
                          <OnlineStatus
                            isOnline={result.isOnline}
                            lastSeen={result.lastSeen}
                            size="sm"
                          />
                        </div>
                      </Link>
                    ))
                  )}
                </div>
              )}
          </div>

          {/* Profile & Logout */}
          <div className="flex items-center space-x-4">
            <Link
              to="/profile"
              className={`flex items-center space-x-2 px-3 py-2 rounded-lg transition ${
                isActive("/profile") ? "bg-blue-600" : "hover:bg-gray-800"
              }`}
            >
              {user?.user?.avatar ? (
                <img
                  src={user.user.avatar}
                  alt={user.user.name}
                  className="w-8 h-8 rounded-full object-cover"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-sm font-bold">
                  {user?.user?.name?.charAt(0).toUpperCase() || "U"}
                </div>
              )}
              <span className="hidden lg:inline text-sm">
                {user?.user?.name || "Profile"}
              </span>
            </Link>
            <button
              onClick={handleLogout}
              className="px-3 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-sm transition"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
