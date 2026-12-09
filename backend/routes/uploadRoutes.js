const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const protect = authMiddleware.protect || authMiddleware;

const uploadMiddleware = require("../middleware/upload");
const upload = uploadMiddleware.upload || uploadMiddleware;

const uploadController = require("../controllers/uploadController");
const uploadImage =
  uploadController.uploadImage || uploadController;

if (typeof protect !== "function") {
  throw new Error("Invalid protect middleware export.");
}

if (typeof upload.single !== "function") {
  throw new Error("Invalid Multer upload middleware export.");
}

if (typeof uploadImage !== "function") {
  throw new Error("Invalid uploadImage controller export.");
}

router.post(
  "/image",
  protect,
  upload.single("image"),
  uploadImage
);

module.exports = router;