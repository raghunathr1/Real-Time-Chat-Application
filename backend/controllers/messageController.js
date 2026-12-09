const mongoose = require("mongoose");
const fs = require("fs");

const Message = require("../models/Message");
const User = require("../models/User");
const Conversation = require("../models/Conversation");

const getConversationId = (id1, id2) =>
  [id1.toString(), id2.toString()].sort().join("_");

const removeUploadedFile = (file) => {
  if (!file?.path) return;

  fs.unlink(file.path, (error) => {
    if (error) console.error("File cleanup:", error);
  });
};

const parseLimit = (value) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed)
    ? Math.min(Math.max(parsed, 1), 50)
    : 30;
};

const getCursorFilter = (query) => {
  if (!query.before && query.beforeId) {
    return { error: "A date cursor is required with beforeId" };
  }

  if (!query.before) return { filter: null };

  const beforeDate = new Date(query.before);

  if (Number.isNaN(beforeDate.getTime())) {
    return { error: "Invalid pagination cursor" };
  }

  const conditions = [
    {
      createdAt: { $lt: beforeDate },
    },
  ];

  if (query.beforeId) {
    if (!mongoose.Types.ObjectId.isValid(query.beforeId)) {
      return { error: "Invalid pagination message ID" };
    }

    conditions.push({
      createdAt: beforeDate,
      _id: {
        $lt: new mongoose.Types.ObjectId(query.beforeId),
      },
    });
  }

  return {
    filter: { $or: conditions },
  };
};

// SEND PRIVATE MESSAGE

const sendMessage = async (req, res) => {
  try {
    const senderId = req.user._id;
    const { receiverId } = req.body;

    const text =
      typeof req.body.text === "string"
        ? req.body.text.trim()
        : "";

    if (
      !receiverId ||
      !mongoose.Types.ObjectId.isValid(receiverId)
    ) {
      removeUploadedFile(req.file);

      return res.status(400).json({
        success: false,
        message: "Valid receiver ID is required",
      });
    }

    if (text.length > 5000 || (!text && !req.file)) {
      removeUploadedFile(req.file);

      return res.status(400).json({
        success: false,
        message: !text && !req.file
          ? "Message text or attachment is required"
          : "Message cannot exceed 5000 characters",
      });
    }

    if (senderId.toString() === receiverId.toString()) {
      removeUploadedFile(req.file);

      return res.status(400).json({
        success: false,
        message: "You cannot message yourself",
      });
    }

    const receiver = await User.findById(receiverId)
      .select("_id username isOnline lastSeen");

    if (!receiver) {
      removeUploadedFile(req.file);

      return res.status(404).json({
        success: false,
        message: "Receiver not found",
      });
    }

    const conversationId = getConversationId(
      senderId,
      receiverId
    );

    let attachment = null;
    let messageType = "text";

    if (req.file) {
      const baseUrl = (
        process.env.SERVER_URL ||
        `${req.protocol}://${req.get("host")}`
      ).replace(/\/$/, "");

      const isImage = req.file.mimetype.startsWith("image/");

      messageType = isImage ? "image" : "file";

      attachment = {
        url: `${baseUrl}/uploads/messages/${req.file.filename}`,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
      };
    }

    const message = await Message.create({
      sender: senderId,
      receiver: receiverId,
      conversationType: "direct",
      text,
      messageType,
      attachment,
      conversationId,
    });

    const populatedMessage = await Message.findById(message._id)
      .populate("sender", "username")
      .populate("receiver", "username");

    const io = req.app.get("io");

    if (io) {
      io.to(`user:${senderId}`)
        .to(`user:${receiverId}`)
        .emit("new_private_message", populatedMessage);
    }

    return res.status(201).json({
      success: true,
      message: "Message sent successfully",
      data: populatedMessage,
    });
  } catch (error) {
    removeUploadedFile(req.file);
    console.error("Send message error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to send message",
    });
  }
};

// GET PRIVATE CONVERSATIONS

const getConversations = async (req, res) => {
  try {
    const currentUserId = req.user._id;

    const directTypeFilter = {
      $or: [
        { conversationType: "direct" },
        { conversationType: { $exists: false } },
      ],
    };

    const [allMessages, unreadMessages] = await Promise.all([
      Message.find({
        $and: [
          directTypeFilter,
          {
            $or: [
              { sender: currentUserId },
              { receiver: currentUserId },
            ],
          },
        ],
      })
        .populate("sender", "username isOnline lastSeen lastseen")
        .populate("receiver", "username isOnline lastSeen lastseen")
        .sort({ createdAt: -1, _id: -1 }),

      Message.aggregate([
        {
          $match: {
            receiver: currentUserId,
            isRead: false,
            ...directTypeFilter,
          },
        },
        {
          $group: {
            _id: "$sender",
            unreadCount: { $sum: 1 },
          },
        },
      ]),
    ]);

    const unreadMap = new Map();

    for (const item of unreadMessages) {
      unreadMap.set(
        item._id.toString(),
        item.unreadCount
      );
    }

    const conversationMap = new Map();

    for (const message of allMessages) {
      if (!message.sender || !message.receiver) continue;

      const senderId = message.sender._id.toString();

      const otherUser =
        senderId === currentUserId.toString()
          ? message.receiver
          : message.sender;

      const otherId = otherUser._id.toString();

      if (!conversationMap.has(otherId)) {
        conversationMap.set(otherId, {
          user: otherUser,
          lastMessage: {
            _id: message._id,
            text: message.text,
            senderId,
            createdAt: message.createdAt,
            messageType: message.messageType,
            attachment: message.attachment,
            isDelivered: message.isDelivered,
            isRead: message.isRead,
          },
          updatedAt: message.createdAt,
          unreadCount: unreadMap.get(otherId) || 0,
        });
      }
    }

    const conversations = Array.from(
      conversationMap.values()
    );

    return res.status(200).json({
      success: true,
      count: conversations.length,
      conversations,
    });
  } catch (error) {
    console.error("Get conversations error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch conversations",
    });
  }
};// GET PRIVATE CHAT WITH PAGINATION
const getConversation = async (req, res) => {
  try {
    const currentUserId = req.user._id;
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: "Valid user ID is required",
      });
    }

    if (currentUserId.toString() === userId) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation",
      });
    }

    const otherUser = await User.findById(userId)
      .select("_id username isOnline lastSeen lastseen");

    if (!otherUser) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const conversationId = getConversationId(
      currentUserId,
      userId
    );

    const limit = parseLimit(req.query.limit);

    const cursor = getCursorFilter(req.query);

    if (cursor.error) {
      return res.status(400).json({
        success: false,
        message: cursor.error,
      });
    }

    const filters = [
      { conversationId },
      {
        $or: [
          { conversationType: "direct" },
          { conversationType: { $exists: false } },
        ],
      },
      {
        $or: [
          {
            sender: currentUserId,
            receiver: userId,
          },
          {
            sender: userId,
            receiver: currentUserId,
          },
        ],
      },
    ];

    if (cursor.filter) {
      filters.push(cursor.filter);
    }

    const fetchedMessages = await Message.find({
      $and: filters,
    })
      .populate("sender", "username")
      .populate("receiver", "username")
      .sort({
        createdAt: -1,
        _id: -1,
      })
      .limit(limit + 1);

    const hasMore = fetchedMessages.length > limit;
    const pageMessages = fetchedMessages.slice(0, limit);

    const oldestMessage =
      pageMessages[pageMessages.length - 1];

    const nextCursor = oldestMessage
      ? {
          before: oldestMessage.createdAt.toISOString(),
          beforeId: oldestMessage._id.toString(),
        }
      : null;

    pageMessages.reverse();

    return res.status(200).json({
      success: true,
      conversation: {
        user: otherUser,
        conversationId,
      },
      messages: pageMessages,
      pagination: {
        limit,
        hasMore,
        nextCursor,
      },
    });
  } catch (error) {
    console.error("Get conversation error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch conversation",
    });
  }
};

// GET GROUP MESSAGES WITH PAGINATION

const getGroupMessages = async (req, res) => {
  try {
    const currentUserId = req.user._id;
    const { groupId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(groupId)) {
      return res.status(400).json({
        success: false,
        message: "Valid group ID is required",
      });
    }

    // Verify group and membership
    const group = await Conversation.findOne({
      _id: groupId,
      conversationType: "group",
      members: currentUserId,
    })
      .populate("members", "username isOnline lastSeen lastseen")
      .populate("admin", "username")
      .populate("createdBy", "username");

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found or you are not a member",
      });
    }

    const limit = parseLimit(req.query.limit);

    const cursor = getCursorFilter(req.query);

    if (cursor.error) {
      return res.status(400).json({
        success: false,
        message: cursor.error,
      });
    }

    const filters = [
      {
        conversationId: group._id.toString(),
        conversationType: "group",
      },
    ];

    if (cursor.filter) {
      filters.push(cursor.filter);
    }

    const fetchedMessages = await Message.find({
      $and: filters,
    })
      .populate("sender", "username")
      .sort({
        createdAt: -1,
        _id: -1,
      })
      .limit(limit + 1);

    const hasMore = fetchedMessages.length > limit;

    const pageMessages = fetchedMessages.slice(0, limit);

    const oldestMessage =
      pageMessages[pageMessages.length - 1];

    const nextCursor = oldestMessage
      ? {
          before: oldestMessage.createdAt.toISOString(),
          beforeId: oldestMessage._id.toString(),
        }
      : null;

    pageMessages.reverse();

    return res.status(200).json({
      success: true,
      conversation: {
        _id: group._id,
        conversationType: "group",
        name: group.name,
        groupImage: group.groupImage,
        members: group.members,
        admin: group.admin,
        createdBy: group.createdBy,
      },
      messages: pageMessages,
      pagination: {
        limit,
        hasMore,
        nextCursor,
      },
    });
  } catch (error) {
    console.error("Get group messages error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch group messages",
    });
  }
};

// SEARCH PRIVATE MESSAGES

const searchMessages = async (req, res) => {
  try {
    const currentUserId = req.user._id;
    const { userId } = req.params;

    const searchQuery =
      typeof req.query.query === "string"
        ? req.query.query.trim()
        : "";

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: "Valid user ID is required",
      });
    }

    if (!searchQuery || searchQuery.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Search query must be between 1 and 100 characters",
      });
    }

    if (currentUserId.toString() === userId) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation",
      });
    }

    const conversationId = getConversationId(
      currentUserId,
      userId
    );

    const safeQuery = searchQuery.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    const messages = await Message.find({
      $and: [
        { conversationId },
        {
          $or: [
            { conversationType: "direct" },
            { conversationType: { $exists: false } },
          ],
        },
        {
          $or: [
            {
              sender: currentUserId,
              receiver: userId,
            },
            {
              sender: userId,
              receiver: currentUserId,
            },
          ],
        },
        {
          $or: [
            {
              text: {
                $regex: safeQuery,
                $options: "i",
              },
            },
            {
              "attachment.originalName": {
                $regex: safeQuery,
                $options: "i",
              },
            },
          ],
        },
      ],
    })
      .populate("sender", "username")
      .populate("receiver", "username")
      .sort({ createdAt: -1 })
      .limit(100);

    return res.status(200).json({
      success: true,
      count: messages.length,
      messages,
    });
  } catch (error) {
    console.error("Search messages error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to search messages",
    });
  }
};

module.exports = {
  sendMessage,
  getConversation,
  getConversations,
  searchMessages,
  getGroupMessages,
};
