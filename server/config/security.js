const isDevelopment = process.env.NODE_ENV === "development";

module.exports = {
  // JWT settings
  jwt: {
    expiresIn: "7d",
    algorithm: "HS256",
  },

  // Password settings
  password: {
    minLength: 8,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSymbols: true,
  },

  // Rate limiting - development vs production
  rateLimit: {
    // Development: high limits, Production: strict limits
    general: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: isDevelopment ? 10000 : 100,
      skip: isDevelopment, // Skip in development
    },
    auth: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: isDevelopment ? 100 : 5,
      skip: isDevelopment,
    },
    upload: {
      windowMs: 60 * 60 * 1000, // 1 hour
      max: isDevelopment ? 500 : 50,
      skip: isDevelopment,
    },
    chat: {
      windowMs: 60 * 1000, // 1 minute
      max: isDevelopment ? 1000 : 30,
      skip: isDevelopment,
    },
  },

  // File upload settings
  upload: {
    maxSize: 20 * 1024 * 1024, // 20MB
    allowedTypes: [
      "image/jpeg",
      "image/png",
      "image/gif",
      "image/webp",
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-powerpoint",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "text/plain",
      "application/zip",
      "application/x-rar-compressed",
      "video/mp4",
      "video/webm",
    ],
  },

  // CORS settings
  cors: {
    allowedOrigins: [
      "http://localhost:5173",
      "http://localhost:3000",
      "http://127.0.0.1:5173",
      "http://127.0.0.1:3000",
    ],
    allowedMethods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
    credentials: true,
  },
};
