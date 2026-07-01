const express = require("express");
const upload = require("../middleware/upload");
const {
  uploadFile,
  getFilesByRoom,
  getFile,
  deleteFile,
  getFilesSummary,
  bulkDeleteFiles,
} = require("../controllers/fileController");

const router = express.Router();

// Debug - Check what upload is
console.log("📋 Upload middleware type:", typeof upload);
console.log("📋 Upload middleware:", upload);

// Upload file - uses .single() method
router.post("/upload", upload.single("file"), uploadFile);

// Get files by room
router.get("/room/:roomId", getFilesByRoom);

// Get file summary
router.get("/room/:roomId/summary", getFilesSummary);

// Get single file
router.get("/:fileId", getFile);

// Delete file
router.delete("/:fileId", deleteFile);

// Bulk delete files (Admin only)
router.post("/bulk-delete", bulkDeleteFiles);

module.exports = router;
