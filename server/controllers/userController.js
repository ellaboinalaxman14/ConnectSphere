const User = require("../models/User");
const {
  sanitize,
  validateName,
  validateEmail,
} = require("../utils/validators");
const cloudinary = require("../config/cloudinary");

// ============= GET CURRENT USER =============
const getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error("Get current user error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ============= GET USER BY ID =============
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "User ID is required",
      });
    }

    // Validate MongoDB ID format
    if (!id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID format",
      });
    }

    const user = await User.findById(id).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error("❌ Get user by ID error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ============= GET USER BY USERNAME =============
const getUserByUsername = async (req, res) => {
  try {
    const { username } = req.params;

    if (!username) {
      return res.status(400).json({
        success: false,
        message: "Username is required",
      });
    }

    const user = await User.findOne({
      username: username.toLowerCase(),
    }).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error("Get user by username error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ============= SEARCH USERS =============
const searchUsers = async (req, res) => {
  try {
    const { q, limit = 20 } = req.query;

    if (!q || q.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Search query must be at least 2 characters",
      });
    }

    const users = await User.searchUsers(q, req.user.id);

    res.status(200).json({
      success: true,
      users,
      count: users.length,
    });
  } catch (error) {
    console.error("Search users error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ============= UPDATE PROFILE =============
const updateProfile = async (req, res) => {
  try {
    const { name, bio, phone, socialLinks, username } = req.body;

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (name) {
      const nameValidation = validateName(name);
      if (!nameValidation.valid) {
        return res.status(400).json({
          success: false,
          message: nameValidation.message,
        });
      }
      user.name = sanitize(name);
    }

    if (username) {
      const cleanUsername = sanitize(username).toLowerCase();

      if (!/^[a-zA-Z0-9_]{3,20}$/.test(cleanUsername)) {
        return res.status(400).json({
          success: false,
          message:
            "Username must be 3-20 characters and contain only letters, numbers, and underscores",
        });
      }

      const existingUser = await User.findOne({
        username: cleanUsername,
        _id: { $ne: req.user.id },
      });

      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: "Username is already taken",
        });
      }

      user.username = cleanUsername;
    }

    if (bio) {
      user.bio = sanitize(bio).slice(0, 160);
    }

    if (phone) {
      user.phone = sanitize(phone);
    }

    if (socialLinks) {
      user.socialLinks = {
        github: sanitize(socialLinks.github || ""),
        linkedin: sanitize(socialLinks.linkedin || ""),
        twitter: sanitize(socialLinks.twitter || ""),
      };
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: user.toJSON(),
    });
  } catch (error) {
    console.error("Update profile error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ============= UPDATE AVATAR =============
const updateAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file uploaded",
      });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "avatars",
          width: 200,
          height: 200,
          crop: "thumb",
          gravity: "face",
        },
        (error, result) => {
          if (error) reject(error);
          resolve(result);
        },
      );

      const streamifier = require("streamifier");
      streamifier.createReadStream(req.file.buffer).pipe(stream);
    });

    if (user.avatar && user.avatar.includes("cloudinary")) {
      try {
        const publicId = user.avatar.split("/").pop().split(".")[0];
        await cloudinary.uploader.destroy(`avatars/${publicId}`);
      } catch (error) {
        console.error("Failed to delete old avatar:", error);
      }
    }

    user.avatar = result.secure_url;
    await user.save();

    res.status(200).json({
      success: true,
      message: "Avatar updated successfully",
      avatar: user.avatar,
    });
  } catch (error) {
    console.error("Update avatar error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ============= GET ONLINE USERS =============
const getOnlineUsers = async (req, res) => {
  try {
    const users = await User.find({
      isOnline: true,
      _id: { $ne: req.user.id },
    }).select("-password");

    res.status(200).json({
      success: true,
      users,
      count: users.length,
    });
  } catch (error) {
    console.error("Get online users error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ============= CHECK USERNAME AVAILABILITY =============
const checkUsernameAvailability = async (req, res) => {
  try {
    const { username } = req.params;

    if (!username || username.length < 3) {
      return res.status(400).json({
        success: false,
        message: "Username must be at least 3 characters",
      });
    }

    const cleanUsername = username.toLowerCase();
    const existingUser = await User.findOne({
      username: cleanUsername,
      _id: { $ne: req.user.id },
    });

    res.status(200).json({
      success: true,
      available: !existingUser,
    });
  } catch (error) {
    console.error("Check username error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

module.exports = {
  getCurrentUser,
  getUserById, // ✅ ADDED
  getUserByUsername,
  searchUsers,
  updateProfile,
  updateAvatar,
  getOnlineUsers,
  checkUsernameAvailability,
};
