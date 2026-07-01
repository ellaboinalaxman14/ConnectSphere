const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Please provide a name"],
      trim: true,
      maxlength: [50, "Name cannot be more than 50 characters"],
    },

    username: {
      type: String,
      unique: true,
      trim: true,
      lowercase: true,
      sparse: true, // ✅ Allows multiple null values
      minlength: [3, "Username must be at least 3 characters"],
      maxlength: [20, "Username cannot be more than 20 characters"],
      match: [
        /^[a-zA-Z0-9_]+$/,
        "Username can only contain letters, numbers, and underscores",
      ],
      // ✅ NOT required - can be set later
    },

    email: {
      type: String,
      required: [true, "Please provide an email"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
        "Please provide a valid email",
      ],
    },

    password: {
      type: String,
      required: [true, "Please provide a password"],
      minlength: [6, "Password must be at least 6 characters"],
    },

    phone: {
      type: String,
      default: "",
      trim: true,
    },

    avatar: {
      type: String,
      default: "",
    },

    bio: {
      type: String,
      maxlength: [160, "Bio cannot be more than 160 characters"],
      default: "",
    },

    isOnline: {
      type: Boolean,
      default: false,
    },

    lastSeen: {
      type: Date,
      default: Date.now,
    },

    googleId: {
      type: String,
      default: null,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    socialLinks: {
      github: { type: String, default: "" },
      linkedin: { type: String, default: "" },
      twitter: { type: String, default: "" },
    },

    preferences: {
      theme: { type: String, enum: ["light", "dark"], default: "dark" },
      notifications: { type: Boolean, default: true },
    },
  },
  {
    timestamps: true,
  },
);

// Index for search
userSchema.index({ username: 1, email: 1, name: 1 });

// Virtual for full profile URL
userSchema.virtual("profileUrl").get(function () {
  return `/profile/${this.username}`;
});

// Prevent password from being returned in queries
userSchema.methods.toJSON = function () {
  const user = this.toObject();
  delete user.password;
  return user;
};

// Static method to find by username or email
userSchema.statics.findByUsernameOrEmail = function (identifier) {
  return this.findOne({
    $or: [
      { username: identifier.toLowerCase() },
      { email: identifier.toLowerCase() },
    ],
  });
};

// Static method to search users
userSchema.statics.searchUsers = function (query, excludeId) {
  const searchRegex = new RegExp(query, "i");
  return this.find({
    $and: [
      { _id: { $ne: excludeId } },
      {
        $or: [
          { username: searchRegex },
          { name: searchRegex },
          { email: searchRegex },
        ],
      },
    ],
  })
    .select("-password")
    .limit(20);
};

module.exports = mongoose.model("User", userSchema);
