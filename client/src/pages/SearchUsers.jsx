import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import UserCard from "../components/UserCard";
import Navbar from "../components/Navbar";
import useDebounce from "../hooks/useDebounce";
import toast from "react-hot-toast";

const SearchUsers = () => {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [recentSearches, setRecentSearches] = useState([]);
  const debouncedQuery = useDebounce(query, 500);

  useEffect(() => {
    // Load recent searches from localStorage
    const saved = localStorage.getItem("recentSearches");
    if (saved) {
      setRecentSearches(JSON.parse(saved));
    }
  }, []);

  useEffect(() => {
    if (debouncedQuery.length >= 2) {
      searchUsers(debouncedQuery);
    } else if (debouncedQuery.length === 0) {
      setUsers([]);
    }
  }, [debouncedQuery]);

  const searchUsers = async (searchQuery) => {
    setLoading(true);
    try {
      const { data } = await API.get(`/users/search?q=${searchQuery}`);
      setUsers(data.users || []);

      // Save to recent searches
      if (searchQuery.length >= 2) {
        const updated = [
          searchQuery,
          ...recentSearches.filter((s) => s !== searchQuery),
        ].slice(0, 5);
        setRecentSearches(updated);
        localStorage.setItem("recentSearches", JSON.stringify(updated));
      }
    } catch (error) {
      console.error("Search error:", error);
      toast.error("Failed to search users");
    } finally {
      setLoading(false);
    }
  };

  const handleMessage = (user) => {
    navigate(`/messages?user=${user._id}`);
  };

  const handleCall = (user) => {
    // Navigate to call with user
    toast.info(`Calling ${user.name}... (Coming soon!)`);
  };

  const handleVideoCall = (user) => {
    // Navigate to video call with user
    toast.info(`Video calling ${user.name}... (Coming soon!)`);
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <Navbar />

      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">🔍 Search Users</h1>
          <p className="text-gray-400">Find and connect with other users</p>
        </div>

        {/* Search Input */}
        <div className="mb-6">
          <div className="relative">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, username, or email..."
              className="w-full px-6 py-4 bg-gray-800 border border-gray-700 rounded-xl focus:outline-none focus:border-blue-500 text-lg text-white placeholder-gray-400"
              autoFocus
            />
            {loading && (
              <div className="absolute right-4 top-1/2 transform -translate-y-1/2">
                <svg
                  className="animate-spin h-6 w-6 text-blue-500"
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
        </div>

        {/* Recent Searches */}
        {!query && recentSearches.length > 0 && (
          <div className="mb-6">
            <h3 className="text-sm font-medium text-gray-400 mb-3">
              Recent Searches
            </h3>
            <div className="flex flex-wrap gap-2">
              {recentSearches.map((term) => (
                <button
                  key={term}
                  onClick={() => setQuery(term)}
                  className="px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-full text-sm transition"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Results */}
        {query.length >= 2 && (
          <div>
            <p className="text-sm text-gray-400 mb-4">
              Found {users.length} result{users.length !== 1 ? "s" : ""}
            </p>

            {users.length === 0 && !loading ? (
              <div className="text-center py-12">
                <div className="text-6xl mb-4">🔍</div>
                <h3 className="text-xl font-medium text-gray-300">
                  No users found
                </h3>
                <p className="text-gray-400 mt-2">
                  Try a different search term
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {users.map((user) => (
                  <UserCard
                    key={user._id}
                    user={user}
                    onMessage={handleMessage}
                    onCall={handleCall}
                    onVideoCall={handleVideoCall}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {query.length === 0 && users.length === 0 && (
          <div className="text-center py-12">
            <div className="text-6xl mb-4">👤</div>
            <h3 className="text-xl font-medium text-gray-300">
              Start searching
            </h3>
            <p className="text-gray-400 mt-2">
              Search for users by name, username, or email
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default SearchUsers;
