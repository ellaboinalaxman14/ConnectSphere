const cloudinary = require("../config/cloudinary");
const streamifier = require("streamifier");
const File = require("../models/File");
const { validateFile, sanitize } = require("../utils/validators");
const securityConfig = require("../config/security");

// ============= HELPER FUNCTIONS =============

/**
 * Upload file to Cloudinary
 * @param {Buffer} buffer - File buffer
 * @param {Object} options - Cloudinary upload options
 * @returns {Promise} Cloudinary upload result
 */
const uploadToCloudinary = (buffer, options = {}) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        resource_type: "auto",
        folder: options.folder || "meeting-files",
        use_filename: true,
        unique_filename: true,
        ...options,
      },
      (error, result) => {
        if (error) reject(error);
        resolve(result);
      },
    );

    streamifier.createReadStream(buffer).pipe(stream);
  });
};

/**
 * Sanitize file name - remove special characters
 * @param {string} fileName - Original file name
 * @returns {string} Sanitized file name
 */
const sanitizeFileName = (fileName) => {
  if (!fileName) return "file";
  // Remove special characters and replace spaces
  let sanitized = fileName.replace(/[^a-zA-Z0-9.\s-]/g, "");
  sanitized = sanitized.replace(/\s+/g, "_");
  return sanitized || "file";
};

/**
 * Get file icon based on file type
 * @param {string} fileType - MIME type
 * @returns {string} Emoji icon
 */
const getFileIcon = (fileType) => {
  if (!fileType) return "📎";

  if (fileType.startsWith("image/")) return "🖼️";
  if (fileType.startsWith("video/")) return "🎬";
  if (fileType.startsWith("audio/")) return "🎵";
  if (fileType.includes("pdf")) return "📄";
  if (fileType.includes("word") || fileType.includes("document")) return "📝";
  if (fileType.includes("excel") || fileType.includes("sheet")) return "📊";
  if (fileType.includes("powerpoint") || fileType.includes("presentation"))
    return "📑";
  if (
    fileType.includes("zip") ||
    fileType.includes("rar") ||
    fileType.includes("7z")
  )
    return "📦";
  if (fileType.includes("text")) return "📃";
  return "📎";
};

// ============= CONTROLLER FUNCTIONS =============

// -------- UPLOAD FILE --------
const uploadFile = async (req, res) => {
  try {
    // ============= VALIDATION =============

    // Check if file exists
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file uploaded",
      });
    }

    // Validate file (type, size)
    const fileValidation = validateFile(
      req.file,
      securityConfig.upload.allowedTypes,
      securityConfig.upload.maxSize,
    );

    if (!fileValidation.valid) {
      return res.status(400).json({
        success: false,
        message: fileValidation.message,
      });
    }

    // Validate roomId
    const { roomId, userName, description } = req.body;
    if (!roomId || !roomId.trim()) {
      return res.status(400).json({
        success: false,
        message: "Room ID is required",
      });
    }

    if (!userName || !userName.trim()) {
      return res.status(400).json({
        success: false,
        message: "User Name is required",
      });
    }

    // Sanitize inputs
    const sanitizedRoomId = sanitize(roomId.trim());
    const sanitizedUserName = sanitize(userName.trim());
    const sanitizedDescription = description
      ? sanitize(description.trim())
      : "";

    // Sanitize file name
    const sanitizedFileName = sanitizeFileName(req.file.originalname);

    // ============= UPLOAD TO CLOUDINARY =============

    console.log(
      `📤 Uploading file: ${sanitizedFileName} to room ${sanitizedRoomId}`,
    );

    const uploadResult = await uploadToCloudinary(req.file.buffer, {
      folder: `meeting-files/${sanitizedRoomId}`,
      public_id: `${Date.now()}_${sanitizedFileName.split(".").slice(0, -1).join("_")}`,
      use_filename: true,
      unique_filename: true,
    });

    console.log(`✅ File uploaded to Cloudinary: ${uploadResult.public_id}`);

    // ============= SAVE TO DATABASE =============

    const file = await File.create({
      roomId: sanitizedRoomId,
      uploadedBy: sanitizedUserName,
      uploadedById: req.body.userId || "anonymous",
      fileName: sanitizedFileName,
      fileUrl: uploadResult.secure_url,
      fileType: req.file.mimetype,
      fileSize: req.file.size,
      filePublicId: uploadResult.public_id,
      description: sanitizedDescription,
      thumbnailUrl: uploadResult.thumbnail_url || null,
      // Additional Cloudinary metadata
      cloudinaryInfo: {
        format: uploadResult.format,
        width: uploadResult.width,
        height: uploadResult.height,
        bytes: uploadResult.bytes,
        created_at: uploadResult.created_at,
      },
    });

    // ============= EMIT SOCKET EVENT =============

    const io = req.app.get("io");
    if (io) {
      io.to(sanitizedRoomId).emit("file-shared", {
        file: file,
        roomId: sanitizedRoomId,
        uploadedBy: sanitizedUserName,
        timestamp: new Date().toISOString(),
      });
      console.log(`📤 File share event emitted to room ${sanitizedRoomId}`);
    }

    // ============= RESPONSE =============

    res.status(201).json({
      success: true,
      message: "File uploaded successfully",
      file: {
        _id: file._id,
        fileName: file.fileName,
        fileUrl: file.fileUrl,
        fileType: file.fileType,
        fileSize: file.fileSize,
        formattedSize: file.formattedSize,
        uploadedBy: file.uploadedBy,
        createdAt: file.createdAt,
        icon: file.icon,
        description: file.description,
      },
    });
  } catch (error) {
    console.error("❌ Upload file error:", error);

    // Handle specific Cloudinary errors
    if (error.message && error.message.includes("Cloudinary")) {
      return res.status(500).json({
        success: false,
        message: "Failed to upload to cloud storage",
        error:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to upload file",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// -------- GET FILES BY ROOM --------
const getFilesByRoom = async (req, res) => {
  try {
    const { roomId } = req.params;
    const { limit = 50, page = 1 } = req.query;

    if (!roomId) {
      return res.status(400).json({
        success: false,
        message: "Room ID is required",
      });
    }

    const sanitizedRoomId = sanitize(roomId.trim());

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [files, total] = await Promise.all([
      File.find({ roomId: sanitizedRoomId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      File.countDocuments({ roomId: sanitizedRoomId }),
    ]);

    // Add virtuals to response
    const filesWithVirtuals = files.map((file) => ({
      ...file,
      formattedSize: file.formattedSize,
      icon: file.icon,
      extension: file.extension,
    }));

    res.status(200).json({
      success: true,
      files: filesWithVirtuals,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit)),
      },
      count: files.length,
    });
  } catch (error) {
    console.error("❌ Get files error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get files",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// -------- GET SINGLE FILE --------
const getFile = async (req, res) => {
  try {
    const { fileId } = req.params;

    if (!fileId) {
      return res.status(400).json({
        success: false,
        message: "File ID is required",
      });
    }

    const file = await File.findById(fileId);
    if (!file) {
      return res.status(404).json({
        success: false,
        message: "File not found",
      });
    }

    // Increment download count
    file.downloadCount = (file.downloadCount || 0) + 1;
    await file.save();

    // Emit download event
    const io = req.app.get("io");
    if (io) {
      io.to(file.roomId).emit("file-downloaded", {
        fileId: file._id,
        roomId: file.roomId,
        fileName: file.fileName,
        downloadedBy: req.user?.name || "Anonymous",
        downloadedById: req.user?.id || "anonymous",
        timestamp: new Date().toISOString(),
      });
    }

    res.status(200).json({
      success: true,
      file: {
        ...file.toObject(),
        formattedSize: file.formattedSize,
        icon: file.icon,
      },
    });
  } catch (error) {
    console.error("❌ Get file error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get file",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// -------- DELETE FILE --------
const deleteFile = async (req, res) => {
  try {
    const { fileId } = req.params;
    const { userId } = req.body;

    if (!fileId) {
      return res.status(400).json({
        success: false,
        message: "File ID is required",
      });
    }

    const file = await File.findById(fileId);
    if (!file) {
      return res.status(404).json({
        success: false,
        message: "File not found",
      });
    }

    // Check if user is the uploader (or admin in future)
    if (file.uploadedById !== userId && file.uploadedById !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Not authorized to delete this file",
      });
    }

    // ============= DELETE FROM CLOUDINARY =============
    if (file.filePublicId) {
      try {
        const result = await cloudinary.uploader.destroy(file.filePublicId);
        console.log(
          `🗑️ File deleted from Cloudinary: ${file.filePublicId}`,
          result,
        );
      } catch (cloudinaryError) {
        console.error("❌ Cloudinary delete error:", cloudinaryError);
        // Continue with database deletion even if Cloudinary fails
      }
    }

    // ============= DELETE FROM DATABASE =============
    await file.deleteOne();

    // ============= NOTIFY ROOM =============
    const io = req.app.get("io");
    if (io) {
      io.to(file.roomId).emit("file-deleted", {
        fileId: fileId,
        roomId: file.roomId,
        fileName: file.fileName,
        deletedBy: userId,
        timestamp: new Date().toISOString(),
      });
      console.log(`📤 File deletion event emitted to room ${file.roomId}`);
    }

    res.status(200).json({
      success: true,
      message: "File deleted successfully",
    });
  } catch (error) {
    console.error("❌ Delete file error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete file",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// -------- GET FILES SUMMARY --------
const getFilesSummary = async (req, res) => {
  try {
    const { roomId } = req.params;

    if (!roomId) {
      return res.status(400).json({
        success: false,
        message: "Room ID is required",
      });
    }

    const sanitizedRoomId = sanitize(roomId.trim());

    const [totalFiles, totalSize, fileTypes, recentFiles] = await Promise.all([
      File.countDocuments({ roomId: sanitizedRoomId }),
      File.aggregate([
        { $match: { roomId: sanitizedRoomId } },
        { $group: { _id: null, total: { $sum: "$fileSize" } } },
      ]),
      File.aggregate([
        { $match: { roomId: sanitizedRoomId } },
        {
          $group: {
            _id: "$fileType",
            count: { $sum: 1 },
            size: { $sum: "$fileSize" },
          },
        },
        { $sort: { count: -1 } },
      ]),
      File.find({ roomId: sanitizedRoomId })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      summary: {
        totalFiles,
        totalSize: totalSize[0]?.total || 0,
        formattedTotalSize: totalSize[0]?.total
          ? (totalSize[0].total / 1024 / 1024).toFixed(2) + " MB"
          : "0 MB",
        fileTypes: fileTypes.map((type) => ({
          type: type._id,
          count: type.count,
          size: type.size,
          formattedSize: (type.size / 1024 / 1024).toFixed(2) + " MB",
        })),
        recentFiles: recentFiles.map((file) => ({
          _id: file._id,
          fileName: file.fileName,
          uploadedBy: file.uploadedBy,
          createdAt: file.createdAt,
          icon: file.icon,
        })),
      },
    });
  } catch (error) {
    console.error("❌ Get files summary error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get files summary",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// -------- BULK DELETE FILES (Admin only) --------
const bulkDeleteFiles = async (req, res) => {
  try {
    const { roomId, fileIds } = req.body;
    const { userId } = req.body;

    if (!roomId) {
      return res.status(400).json({
        success: false,
        message: "Room ID is required",
      });
    }

    if (!fileIds || !Array.isArray(fileIds) || fileIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "File IDs are required",
      });
    }

    // Get all files
    const files = await File.find({ _id: { $in: fileIds }, roomId });

    if (files.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No files found to delete",
      });
    }

    // Delete from Cloudinary
    for (const file of files) {
      if (file.filePublicId) {
        try {
          await cloudinary.uploader.destroy(file.filePublicId);
        } catch (error) {
          console.error(`Failed to delete ${file.filePublicId}:`, error);
        }
      }
    }

    // Delete from database
    await File.deleteMany({ _id: { $in: fileIds }, roomId });

    // Notify room
    const io = req.app.get("io");
    if (io) {
      io.to(roomId).emit("files-bulk-deleted", {
        fileIds: fileIds,
        roomId: roomId,
        deletedBy: userId,
        timestamp: new Date().toISOString(),
      });
    }

    res.status(200).json({
      success: true,
      message: `${files.length} files deleted successfully`,
      deletedCount: files.length,
    });
  } catch (error) {
    console.error("❌ Bulk delete error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete files",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ============= EXPORT CONTROLLERS =============

module.exports = {
  uploadFile,
  getFilesByRoom,
  getFile,
  deleteFile,
  getFilesSummary,
  bulkDeleteFiles,
};
