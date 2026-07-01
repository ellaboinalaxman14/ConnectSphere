import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext";
import API from "../services/api";
import OnlineStatus from "../components/OnlineStatus";
import EditableField from "../components/EditableField";
import toast from "react-hot-toast";
import Navbar from "../components/Navbar";

const Profile = () => {
  const { user, updateUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const { data } = await API.get("/users/me");
      setProfile(data.user);
    } catch (error) {
      console.error("Failed to fetch profile:", error);
      toast.error("Failed to load profile");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (field, value) => {
    try {
      const { data } = await API.put("/users/profile", { [field]: value });
      setProfile(data.user);
      updateUser({ user: data.user });
      toast.success(`${field} updated successfully`);
      return Promise.resolve();
    } catch (error) {
      toast.error(error.response?.data?.message || `Failed to update ${field}`);
      return Promise.reject(error);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be less than 5MB");
      return;
    }

    const formData = new FormData();
    formData.append("avatar", file);

    setUploading(true);
    try {
      const { data } = await API.post("/users/avatar", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setProfile((prev) => ({ ...prev, avatar: data.avatar }));
      updateUser({ user: { ...user.user, avatar: data.avatar } });
      toast.success("Avatar updated successfully");
    } catch (error) {
      toast.error("Failed to upload avatar");
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 text-white">
        <Navbar />
        <div className="flex items-center justify-center h-[calc(100vh-64px)]">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-500"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <Navbar />

      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-gray-800 rounded-lg shadow-xl overflow-hidden">
          {/* Cover */}
          <div className="h-32 bg-gradient-to-r from-blue-600 to-purple-600 relative">
            <div className="absolute -bottom-16 left-8">
              {/* Avatar */}
              <div className="relative group">
                {profile?.avatar ? (
                  <img
                    src={profile.avatar}
                    alt={profile.name}
                    className="w-32 h-32 rounded-full border-4 border-gray-800 object-cover"
                  />
                ) : (
                  <div className="w-32 h-32 rounded-full border-4 border-gray-800 bg-blue-500 flex items-center justify-center text-4xl font-bold text-white">
                    {profile?.name?.charAt(0).toUpperCase() || "U"}
                  </div>
                )}
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute bottom-0 right-0 bg-blue-500 hover:bg-blue-600 text-white rounded-full p-2 transition shadow-lg"
                  disabled={uploading}
                >
                  {uploading ? (
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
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
                  ) : (
                    "📷"
                  )}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </div>
            </div>
          </div>

          {/* Profile Content */}
          <div className="pt-20 px-8 pb-8">
            {/* Name & Status */}
            <div className="flex items-center justify-between mb-4">
              <div>
                <h1 className="text-2xl font-bold">{profile?.name}</h1>
                <p className="text-gray-400">@{profile?.username}</p>
              </div>
              <OnlineStatus
                isOnline={profile?.isOnline}
                lastSeen={profile?.lastSeen}
                size="lg"
              />
            </div>

            {/* Editable Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
              <EditableField
                label="Full Name"
                value={profile?.name}
                onSave={(value) => handleUpdate("name", value)}
                placeholder="Enter your full name"
                maxLength={50}
              />

              <EditableField
                label="Username"
                value={profile?.username}
                onSave={(value) => handleUpdate("username", value)}
                placeholder="Enter username"
                maxLength={20}
              />

              <EditableField
                label="Email"
                value={profile?.email}
                onSave={(value) => handleUpdate("email", value)}
                placeholder="Enter email"
                type="email"
              />

              <EditableField
                label="Phone"
                value={profile?.phone}
                onSave={(value) => handleUpdate("phone", value)}
                placeholder="Enter phone number"
                type="tel"
              />
            </div>

            {/* Bio */}
            <div className="mt-6">
              <EditableField
                label="Bio"
                value={profile?.bio}
                onSave={(value) => handleUpdate("bio", value)}
                placeholder="Tell us about yourself..."
                multiline
                maxLength={160}
              />
            </div>

            {/* Social Links */}
            <div className="mt-6 border-t border-gray-700 pt-6">
              <h3 className="text-lg font-semibold mb-4">Social Links</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <EditableField
                  label="GitHub"
                  value={profile?.socialLinks?.github}
                  onSave={(value) =>
                    handleUpdate("socialLinks", {
                      ...profile?.socialLinks,
                      github: value,
                    })
                  }
                  placeholder="GitHub URL"
                />
                <EditableField
                  label="LinkedIn"
                  value={profile?.socialLinks?.linkedin}
                  onSave={(value) =>
                    handleUpdate("socialLinks", {
                      ...profile?.socialLinks,
                      linkedin: value,
                    })
                  }
                  placeholder="LinkedIn URL"
                />
                <EditableField
                  label="Twitter"
                  value={profile?.socialLinks?.twitter}
                  onSave={(value) =>
                    handleUpdate("socialLinks", {
                      ...profile?.socialLinks,
                      twitter: value,
                    })
                  }
                  placeholder="Twitter URL"
                />
              </div>
            </div>

            {/* Stats */}
            <div className="mt-6 border-t border-gray-700 pt-6 grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-2xl font-bold text-blue-400">0</p>
                <p className="text-sm text-gray-400">Meetings</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-green-400">0</p>
                <p className="text-sm text-gray-400">Messages</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-purple-400">0</p>
                <p className="text-sm text-gray-400">Files</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
