const validator = require("validator");
const xss = require("xss");

// Sanitize input (prevent XSS)
const sanitize = (input) => {
  if (typeof input === "string") {
    return xss(input.trim());
  }
  return input;
};

// Validate email
const validateEmail = (email) => {
  if (!email) return { valid: false, message: "Email is required" };
  if (!validator.isEmail(email)) {
    return { valid: false, message: "Invalid email format" };
  }
  return { valid: true };
};

// Validate password
const validatePassword = (password) => {
  if (!password) return { valid: false, message: "Password is required" };

  if (password.length < 6) {
    return { valid: false, message: "Password must be at least 6 characters" };
  }

  // Make strong password optional during registration
  // Users can be encouraged to use strong passwords later

  return { valid: true };
};

// Validate name (more flexible)
const validateName = (name) => {
  if (!name) return { valid: false, message: "Name is required" };

  const cleanName = sanitize(name);
  if (cleanName.length < 2 || cleanName.length > 50) {
    return {
      valid: false,
      message: "Name must be between 2 and 50 characters",
    };
  }

  // Allow more characters in names (including spaces, dots, hyphens)
  if (!validator.matches(cleanName, /^[a-zA-Z0-9\s\-_.' ]+$/)) {
    return { valid: false, message: "Name contains invalid characters" };
  }

  return { valid: true, data: cleanName };
};

// Validate username (optional)
const validateUsername = (username) => {
  if (!username) return { valid: true, data: "" };

  const cleanUsername = sanitize(username);
  if (cleanUsername.length < 3 || cleanUsername.length > 20) {
    return {
      valid: false,
      message: "Username must be between 3 and 20 characters",
    };
  }

  if (!validator.matches(cleanUsername, /^[a-zA-Z0-9_]+$/)) {
    return {
      valid: false,
      message: "Username can only contain letters, numbers, and underscores",
    };
  }

  return { valid: true, data: cleanUsername };
};

// Validate room ID
const validateRoomId = (roomId) => {
  if (!roomId) return { valid: false, message: "Room ID is required" };

  const cleanRoomId = sanitize(roomId);
  if (
    !validator.isAlphanumeric(cleanRoomId) &&
    !validator.matches(cleanRoomId, /^[a-zA-Z0-9\-_]+$/)
  ) {
    return { valid: false, message: "Invalid room ID format" };
  }

  return { valid: true, data: cleanRoomId };
};

// Validate message
const validateMessage = (message) => {
  if (!message) return { valid: false, message: "Message is required" };

  const cleanMessage = sanitize(message);
  if (cleanMessage.length > 1000) {
    return { valid: false, message: "Message cannot exceed 1000 characters" };
  }

  return { valid: true, data: cleanMessage };
};

// Validate file
const validateFile = (file, allowedTypes, maxSize) => {
  if (!file) return { valid: false, message: "File is required" };

  if (file.size > maxSize) {
    return {
      valid: false,
      message: `File size exceeds ${maxSize / 1024 / 1024}MB limit`,
    };
  }

  if (!allowedTypes.includes(file.mimetype)) {
    return {
      valid: false,
      message: `File type ${file.mimetype} is not allowed`,
    };
  }

  return { valid: true };
};

// Sanitize object
const sanitizeObject = (obj) => {
  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === "string") {
      result[key] = sanitize(value);
    } else {
      result[key] = value;
    }
  }
  return result;
};

module.exports = {
  sanitize,
  validateEmail,
  validatePassword,
  validateName,
  validateUsername,
  validateRoomId,
  validateMessage,
  validateFile,
  sanitizeObject,
};
