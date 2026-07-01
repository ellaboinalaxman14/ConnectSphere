const express = require("express");
const cors = require("cors");
const path = require("path");
const helmet = require("helmet");
const errorHandler = require("./middleware/errorHandler");

// ✅ Rate limiters - Commented out for development
// const { generalLimiter, authLimiter, uploadLimiter } = require("./middleware/rateLimiter");

const authRoutes = require("./routes/authRoutes");
const messageRoutes = require("./routes/messageRoutes");
const fileRoutes = require("./routes/fileRoutes");
const userRoutes = require("./routes/userRoutes");
const conversationRoutes = require("./routes/conversationRoutes");
const protect = require("./middleware/authMiddleware");

const app = express();

// ============= CORS CONFIGURATION =============
app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  }),
);

app.options(
  "*",
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  }),
);

console.log("🌐 CORS configured for: http://localhost:5173");

// ============= SECURITY MIDDLEWARE =============

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginOpenerPolicy: { policy: "unsafe-none" },
  }),
);

// ============= RATE LIMITING - DISABLED FOR DEVELOPMENT =============
// ✅ Commented out to prevent 429 errors during development
// app.use('/api', generalLimiter);
// app.use('/api/auth', authLimiter);
// app.use('/api/files', uploadLimiter);

console.log("🔓 Rate limiting DISABLED for development");

// ============= BODY PARSER =============
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// ============= STATIC FILES =============
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ============= LOGGING =============
app.use((req, res, next) => {
  console.log(
    `📝 ${req.method} ${req.url} - Origin: ${req.headers.origin || "same-origin"}`,
  );
  next();
});

// ============= ROUTES =============

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/files", fileRoutes);
app.use("/api/conversations", conversationRoutes);

// Protected test route
app.get("/api/protected", protect, (req, res) => {
  res.json({
    success: true,
    message: "Protected route accessed successfully",
    user: req.user,
  });
});

// Health check
app.get("/health", (req, res) => {
  res.json({
    status: "OK",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || "development",
    rateLimiting: "Disabled (Development)",
  });
});

// Test route
app.get("/", (req, res) => {
  res.json({
    message: "API Running...",
    port: process.env.PORT || 5001,
    environment: process.env.NODE_ENV || "development",
    rateLimiting: "Disabled (Development)",
    routes: {
      auth: "/api/auth",
      users: "/api/users",
      messages: "/api/messages",
      files: "/api/files",
      conversations: "/api/conversations",
    },
  });
});

// ============= 404 HANDLER =============
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`,
  });
});

// ============= ERROR HANDLER =============
app.use(errorHandler);

module.exports = app;
