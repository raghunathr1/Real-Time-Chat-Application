const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");

const {
  sendMessage,
  getConversation,
  getConversations,
  searchMessages,
  getGroupMessages,
} = require("../controllers/messageController");

const {
  uploadMessageFile,
} = require("../middleware/uploadMiddleware");

router.post(
  "/send",
  protect,
  uploadMessageFile,
  sendMessage
);

router.get(
  "/conversations",
  protect,
  getConversations
);

// Group message history
router.get(
  "/groups/:groupId",
  protect,
  getGroupMessages
);

// Search: support both URL formats
router.get(
  "/search/:userId",
  protect,
  searchMessages
);

router.get(
  "/:userId/search",
  protect,
  searchMessages
);

// Private message history
router.get(
  "/:userId",
  protect,
  getConversation
);

module.exports = router;
