const mongoose = require("mongoose");

const fileSchema = new mongoose.Schema(
  {
    roomId: {
      type: String,
      required: true,
      index: true,
    },

    uploadedBy: {
      type: String,
      required: true,
    },

    uploadedById: {
      type: String,
      required: true,
    },

    fileName: {
      type: String,
      required: true,
    },

    fileUrl: {
      type: String,
      required: true,
    },

    fileType: {
      type: String,
      required: true,
    },

    fileSize: {
      type: Number,
      required: true,
    },

    filePublicId: {
      type: String,
    },

    // Optional: thumbnail for images/videos
    thumbnailUrl: {
      type: String,
    },

    // Optional: description
    description: {
      type: String,
      maxlength: 500,
    },

    // Download count
    downloadCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

// Index for faster queries
fileSchema.index({ roomId: 1, createdAt: -1 });

// Virtual for formatted file size
fileSchema.virtual("formattedSize").get(function () {
  const bytes = this.fileSize;
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
});

// Virtual for file extension
fileSchema.virtual("extension").get(function () {
  return this.fileName.split(".").pop();
});

// Virtual for file icon
fileSchema.virtual("icon").get(function () {
  const type = this.fileType;
  if (type.startsWith("image/")) return "🖼️";
  if (type.startsWith("video/")) return "🎬";
  if (type.startsWith("audio/")) return "🎵";
  if (type.includes("pdf")) return "📄";
  if (type.includes("word") || type.includes("document")) return "📝";
  if (type.includes("excel") || type.includes("sheet")) return "📊";
  if (type.includes("powerpoint") || type.includes("presentation")) return "📑";
  if (type.includes("zip") || type.includes("rar") || type.includes("7z"))
    return "📦";
  return "📎";
});

// Virtual for file color
fileSchema.virtual("color").get(function () {
  const type = this.fileType;
  if (type.startsWith("image/")) return "text-purple-500";
  if (type.startsWith("video/")) return "text-red-500";
  if (type.includes("pdf")) return "text-red-600";
  if (type.includes("word")) return "text-blue-600";
  if (type.includes("excel")) return "text-green-600";
  if (type.includes("powerpoint")) return "text-orange-600";
  if (type.includes("zip")) return "text-yellow-600";
  return "text-gray-500";
});

module.exports = mongoose.model("File", fileSchema);
