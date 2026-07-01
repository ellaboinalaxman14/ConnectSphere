const rateLimit = require("express-rate-limit");

// ✅ Check if in development mode
const isDevelopment = process.env.NODE_ENV === "development";

console.log(
  `🔒 Rate limiter mode: ${isDevelopment ? "DEVELOPMENT (disabled)" : "PRODUCTION (enabled)"}`,
);

// ============= GENERAL RATE LIMITER =============
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isDevelopment ? 999999 : 100, // Development: unlimited
  message: {
    success: false,
    message: "Too many requests, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
  // ✅ SKIP in development
  skip: (req) => isDevelopment,
});

// ============= AUTH RATE LIMITER (LOGIN/REGISTER) =============
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isDevelopment ? 999999 : 5, // Development: unlimited
  message: {
    success: false,
    message: "Too many login attempts, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
  // ✅ SKIP in development
  skip: (req) => isDevelopment,
});

// ============= UPLOAD RATE LIMITER =============
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: isDevelopment ? 999999 : 50, // Development: unlimited
  message: {
    success: false,
    message: "Too many uploads, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
  // ✅ SKIP in development
  skip: (req) => isDevelopment,
});

// ============= CHAT RATE LIMITER =============
const chatLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: isDevelopment ? 999999 : 30, // Development: unlimited
  message: {
    success: false,
    message: "Too many messages, please slow down.",
  },
  standardHeaders: true,
  legacyHeaders: false,
  // ✅ SKIP in development
  skip: (req) => isDevelopment,
});

module.exports = {
  generalLimiter,
  authLimiter,
  uploadLimiter,
  chatLimiter,
};
