const errorHandler = (err, req, res, next) => {
  console.error("Error:", err.stack || err.message);

  // Default error
  let statusCode = err.statusCode || 500;
  let message = err.message || "Something went wrong";

  // Handle specific error types
  if (err.name === "ValidationError") {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(", ");
  }

  if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid ID format";
  }

  if (err.code === 11000) {
    statusCode = 400;
    message = "Duplicate key error";
  }

  if (err.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid token";
  }

  if (err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Token expired";
  }

  if (err.name === "MulterError") {
    if (err.code === "FILE_TOO_LARGE") {
      statusCode = 400;
      message = "File too large";
    } else {
      statusCode = 400;
      message = "File upload error";
    }
  }

  res.status(statusCode).json({
    success: false,
    message: message,
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
};

module.exports = errorHandler;
