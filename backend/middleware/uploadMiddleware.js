
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

// Upload directory
const uploadDirectory = path.join(
  __dirname,
  "..",
  "uploads",
  "messages"
);

// Create directory automatically
if (!fs.existsSync(uploadDirectory)) {
  fs.mkdirSync(uploadDirectory, {
    recursive: true,
  });
}

// Allowed file types and extensions
const allowedFiles = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/gif": [".gif"],
  "image/webp": [".webp"],

  "application/pdf": [".pdf"],
  "application/msword": [".doc"],

  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [
    ".docx",
  ],

  "application/vnd.ms-excel": [".xls"],

  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [
    ".xlsx",
  ],

  "text/plain": [".txt"],
  "text/csv": [".csv"],
};

// Storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDirectory);
  },

  filename: (req, file, cb) => {
    const extension = path.extname(
      file.originalname
    ).toLowerCase();

    const uniqueName =
      `${Date.now()}-${crypto.randomUUID()}${extension}`;

    cb(null, uniqueName);
  },
});

// File validation
const fileFilter = (req, file, cb) => {
  const extension = path.extname(
    file.originalname
  ).toLowerCase();

  const allowedExtensions =
    allowedFiles[file.mimetype];

  if (
    !allowedExtensions ||
    !allowedExtensions.includes(extension)
  ) {
    return cb(
      new Error("This file type is not supported")
    );
  }

  cb(null, true);
};

// Multer configuration
const upload = multer({
  storage,
  fileFilter,

  limits: {
    fileSize: 10 * 1024 * 1024,
  },
});

// Handle upload errors
const uploadMessageFile = (req, res, next) => {
  upload.single("file")(req, res, (error) => {
    if (error) {
      let message = error.message;

      if (error.code === "LIMIT_FILE_SIZE") {
        message = "File size cannot exceed 10 MB";
      }

      return res.status(400).json({
        success: false,
        message,
      });
    }

    next();
  });
};

module.exports = {
  uploadMessageFile,
};
