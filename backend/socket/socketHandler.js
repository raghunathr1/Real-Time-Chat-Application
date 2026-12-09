const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const Message = require("../models/Message");
const Conversation = require("../models/Conversation");

const getDirectId = (id1, id2) =>
  [id1.toString(), id2.toString()].sort().join("_");

const getUserRoom = (id) => `user:${id}`;
const getGroupRoom = (id) => `group:${id}`;

const validId = (id) =>
  Boolean(id && mongoose.Types.ObjectId.isValid(id.toString()));

const sendError = (socket, callback, message) => {
  const result = { success: false, message };

  socket.emit("message_error", result);

  if (typeof callback === "function") {
    callback(result);
  }
};

const getContent = (payload = {}) => {
  const text =
    typeof payload.text === "string"
      ? payload.text.trim()
      : "";

  let attachment = null;

  if (payload.attachment) {
    const file = payload.attachment;

    if (
      typeof file.url === "string" &&
      file.url.trim() &&
      typeof file.originalName === "string" &&
      file.originalName.trim() &&
      typeof file.mimeType === "string" &&
      Number.isFinite(Number(file.size)) &&
      Number(file.size) > 0
    ) {
      attachment = {
        url: file.url.trim(),
        originalName: file.originalName.trim(),
        mimeType: file.mimeType.trim(),
        size: Number(file.size),
      };
    }
  }

  let messageType = "text";

  if (attachment) {
    messageType =
      payload.messageType === "image" ||
      payload.messageType === "file"
        ? payload.messageType
        : attachment.mimeType.startsWith("image/")
          ? "image"
          : "file";
  }

  return { text, attachment, messageType };
};

const validContent = ({ text, attachment }) =>
  text.length <= 5000 && Boolean(text || attachment);

module.exports = (io) => {
  io.use(async (socket, next) => {
    try {
      const authToken =
        socket.handshake.auth?.token ||
        socket.handshake.auth?.accessToken;

      const headerToken =
        socket.handshake.headers?.authorization;

      const token =
        authToken ||
        (headerToken
          ? headerToken.replace(/^Bearer\s+/i, "")
          : null);

      if (!token) {
        return next(new Error("Authentication token required"));
      }

      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET
      );

      if (!decoded.id) {
        return next(new Error("Invalid authentication token"));
      }

      const user = await User.findById(decoded.id)
        .select("_id username");

      if (!user) {
        return next(new Error("User not found"));
      }

      socket.data.user = user;

      next();
    } catch (error) {
      console.error("Socket authentication error:", error);
      next(new Error("Socket authentication failed"));
    }
  });

  io.on("connection", async (socket) => {
    const currentUser = socket.data.user;
    const userId = currentUser._id.toString();
    const userRoom = getUserRoom(userId);

    socket.join(userRoom);

    console.log(`User connected: ${currentUser.username}`);

    try {
      await User.findByIdAndUpdate(userId, {
        isOnline: true,
      });

      io.emit("user_status_changed", {
        userId,
        username: currentUser.username,
        isOnline: true,
        lastSeen: null,
      });
    } catch (error) {
      console.error("Online status error:", error);
    }

    // Join existing groups
    try {
      const groups = await Conversation.find({
        conversationType: "group",
        members: userId,
      }).select("_id");

      for (const group of groups) {
        socket.join(getGroupRoom(group._id));
      }

      console.log(
        `${currentUser.username} joined ${groups.length} groups`
      );
    } catch (error) {
      console.error("Group room error:", error);
    }

    // Join group
    socket.on("join_group", async (payload, callback) => {
      try {
        const groupId = payload?.groupId;

        if (!validId(groupId)) {
          return sendError(socket, callback, "Invalid group ID");
        }

        const group = await Conversation.findOne({
          _id: groupId,
          conversationType: "group",
          members: userId,
        }).select("_id");

        if (!group) {
          return sendError(
            socket,
            callback,
            "You are not a member of this group"
          );
        }

        socket.join(getGroupRoom(groupId));

        if (typeof callback === "function") {
          callback({
            success: true,
            message: "Joined group successfully",
            groupId,
          });
        }
      } catch (error) {
        console.error("Join group error:", error);
        sendError(socket, callback, "Unable to join group");
      }
    });

    socket.on("leave_group", (payload) => {
      const groupId = payload?.groupId;

      if (validId(groupId)) {
        socket.leave(getGroupRoom(groupId));
      }
    });

    // Private messages
    socket.on(
      "send_private_message",
      async (payload, callback) => {
        try {
          const receiverId = payload?.receiverId;

          if (!validId(receiverId)) {
            return sendError(
              socket,
              callback,
              "Valid receiver is required"
            );
          }

          const receiver = receiverId.toString();

          if (receiver === userId) {
            return sendError(
              socket,
              callback,
              "You cannot message yourself"
            );
          }

          const content = getContent(payload);

          if (!validContent(content)) {
            return sendError(
              socket,
              callback,
              "A valid message or attachment is required"
            );
          }

          const target = await User.findById(receiver)
            .select("_id username");

          if (!target) {
            return sendError(
              socket,
              callback,
              "Receiver not found"
            );
          }

          const message = await Message.create({
            sender: userId,
            receiver,
            conversationType: "direct",
            text: content.text,
            messageType: content.messageType,
            attachment: content.attachment,
            conversationId: getDirectId(userId, receiver),
          });

          const populated = await Message.findById(message._id)
            .populate("sender", "username")
            .populate("receiver", "username");

          io.to(getUserRoom(userId))
            .to(getUserRoom(receiver))
            .emit("new_private_message", populated);

          if (typeof callback === "function") {
            callback({
              success: true,
              data: populated,
            });
          }
        } catch (error) {
          console.error("Private message error:", error);
          sendError(socket, callback, "Unable to send private message");
        }
      }
    );

    // Private typing
    const privateTyping = (payload, isTyping) => {
      const receiverId =
        payload?.receiverId || payload?.userId;

      if (
        !validId(receiverId) ||
        receiverId.toString() === userId
      ) {
        return;
      }

      const data = {
        userId,
        username: currentUser.username,
        isTyping,
        conversationId: getDirectId(userId, receiverId),
      };

      io.to(getUserRoom(receiverId)).emit(
        "user_typing",
        data
      );

      io.to(getUserRoom(receiverId)).emit(
        isTyping ? "typing" : "stop_typing",
        data
      );
    };

    socket.on("typing_start", (payload) => {
      privateTyping(payload, true);
    });

    socket.on("typing_stop", (payload) => {
      privateTyping(payload, false);
    });

    socket.on("typing", (payload) => {
      privateTyping(payload, true);
    });

    socket.on("stop_typing", (payload) => {
      privateTyping(payload, false);
    });

    // Group typing start
    socket.on("group_typing_start", async (payload) => {
      try {
        const groupId = payload?.groupId;

        if (!validId(groupId)) return;

        const group = await Conversation.findOne({
          _id: groupId,
          conversationType: "group",
          members: userId,
        }).select("_id");

        if (!group) return;

        socket.join(getGroupRoom(groupId));

        socket.to(getGroupRoom(groupId)).emit(
          "group_user_typing",
          {
            groupId: groupId.toString(),
            userId,
            username: currentUser.username,
            isTyping: true,
          }
        );
      } catch (error) {
        console.error("Group typing error:", error);
      }
    });

    // Group typing stop
    socket.on("group_typing_stop", async (payload) => {
      try {
        const groupId = payload?.groupId;

        if (!validId(groupId)) return;

        const group = await Conversation.findOne({
          _id: groupId,
          conversationType: "group",
          members: userId,
        }).select("_id");

        if (!group) return;

        socket.to(getGroupRoom(groupId)).emit(
          "group_user_typing",
          {
            groupId: groupId.toString(),
            userId,
            username: currentUser.username,
            isTyping: false,
          }
        );
      } catch (error) {
        console.error("Group typing stop error:", error);
      }
    });

    // Send group message
    socket.on(
      "send_group_message",
      async (payload, callback) => {
        try {
          const groupId = payload?.groupId;

          if (!validId(groupId)) {
            return sendError(socket, callback, "Invalid group ID");
          }

          const content = getContent(payload);

          if (!validContent(content)) {
            return sendError(
              socket,
              callback,
              "A valid message or attachment is required"
            );
          }

          const group = await Conversation.findOne({
            _id: groupId,
            conversationType: "group",
            members: userId,
          }).select("_id name");

          if (!group) {
            return sendError(
              socket,
              callback,
              "You are not a member of this group"
            );
          }

          socket.join(getGroupRoom(groupId));

          const message = await Message.create({
            sender: userId,
            receiver: null,
            conversationType: "group",
            text: content.text,
            messageType: content.messageType,
            attachment: content.attachment,
            conversationId: group._id.toString(),
            deliveredTo: [userId],
            readBy: [userId],
          });

          await Conversation.findByIdAndUpdate(groupId, {
            $set: {
              lastMessage: message._id,
              lastMessageAt: message.createdAt,
            },
          });

          const populated = await Message.findById(message._id)
            .populate("sender", "username");

          const data = {
            ...populated.toObject(),
            groupName: group.name,
          };

          io.to(getGroupRoom(groupId)).emit(
            "new_group_message",
            data
          );

          if (typeof callback === "function") {
            callback({
              success: true,
              data: populated,
            });
          }
        } catch (error) {
          console.error("Group message error:", error);
          sendError(socket, callback, "Unable to send group message");
        }
      }
    );

    // Group delivery receipt
    socket.on("group_message_delivered", async (payload) => {
      try {
        const messageId = payload?.messageId;

        if (!validId(messageId)) return;

        const message = await Message.findOne({
          _id: messageId,
          conversationType: "group",
          sender: { $ne: userId },
        }).select("sender conversationId");

        if (!message) return;

        const group = await Conversation.exists({
          _id: message.conversationId,
          conversationType: "group",
          members: userId,
        });

        if (!group) return;

        await Message.updateOne(
          { _id: messageId },
          {
            $addToSet: {
              deliveredTo: userId,
            },
          }
        );

        const updated = await Message.findById(messageId)
          .select("deliveredTo readBy");

        io.to(getUserRoom(message.sender)).emit(
          "group_message_status_updated",
          {
            messageId,
            groupId: message.conversationId,
            deliveredTo: updated.deliveredTo,
            readBy: updated.readBy,
          }
        );
      } catch (error) {
        console.error("Group delivery error:", error);
      }
    });

    // Group read receipt
    socket.on("mark_group_messages_read", async (payload) => {
      try {
        const groupId = payload?.groupId;

        if (!validId(groupId)) return;

        const group = await Conversation.findOne({
          _id: groupId,
          conversationType: "group",
          members: userId,
        }).select("_id");

        if (!group) return;

        const unread = await Message.find({
          conversationId: groupId.toString(),
          conversationType: "group",
          sender: { $ne: userId },
          readBy: { $ne: userId },
        }).select("_id sender");

        if (!unread.length) return;

        const ids = unread.map((message) => message._id);

        await Message.updateMany(
          {
            _id: { $in: ids },
          },
          {
            $addToSet: {
              deliveredTo: userId,
              readBy: userId,
            },
          }
        );

        const senders = new Map();

        for (const message of unread) {
          const senderId = message.sender.toString();

          if (!senders.has(senderId)) {
            senders.set(senderId, []);
          }

          senders.get(senderId).push(
            message._id.toString()
          );
        }

        for (const [senderId, messageIds] of senders) {
          io.to(getUserRoom(senderId)).emit(
            "group_messages_read",
            {
              groupId: groupId.toString(),
              readerId: userId,
              messageIds,
            }
          );
        }
      } catch (error) {
        console.error("Group read error:", error);
      }
    });

    // Private delivery receipt
    socket.on("message_delivered", async (payload) => {
      try {
        const messageId = payload?.messageId;

        if (!validId(messageId)) return;

        const message = await Message.findOneAndUpdate(
          {
            _id: messageId,
            receiver: userId,
          },
          {
            $set: {
              isDelivered: true,
              deliveredAt: new Date(),
            },
          },
          { new: true }
        ).select("sender isRead");

        if (!message) return;

        io.to(getUserRoom(message.sender)).emit(
          "message_status_updated",
          {
            messageId,
            isDelivered: true,
            isRead: message.isRead,
          }
        );
      } catch (error) {
        console.error("Delivery error:", error);
      }
    });

    // Private read receipt
    socket.on("mark_messages_read", async (payload) => {
      try {
        const senderId = payload?.senderId;

        if (!validId(senderId) || senderId.toString() === userId) {
          return;
        }

        const unread = await Message.find({
          sender: senderId,
          receiver: userId,
          isRead: false,
          $or: [
            { conversationType: "direct" },
            { conversationType: { $exists: false } },
          ],
        }).select("_id");

        if (!unread.length) return;

        const ids = unread.map((message) => message._id);

        await Message.updateMany(
          {
            _id: { $in: ids },
            receiver: userId,
          },
          {
            $set: {
              isDelivered: true,
              isRead: true,
              deliveredAt: new Date(),
              readAt: new Date(),
            },
          }
        );

        io.to(getUserRoom(senderId)).emit(
          "messages_read",
          {
            readerId: userId,
            messageIds: ids.map((id) => id.toString()),
            isDelivered: true,
            isRead: true,
          }
        );
      } catch (error) {
        console.error("Private read error:", error);
      }
    });

    // Disconnect
    socket.on("disconnect", async () => {
      try {
        const remaining = await io
          .in(userRoom)
          .fetchSockets();

        if (remaining.length > 0) return;

        const lastSeen = new Date();

        await User.findByIdAndUpdate(userId, {
          isOnline: false,
          lastseen: lastSeen,
        });

        io.emit("user_status_changed", {
          userId,
          username: currentUser.username,
          isOnline: false,
          lastSeen,
        });

        console.log(`${currentUser.username} is Offline`);
      } catch (error) {
        console.error("Disconnect error:", error);
      }
    });
  });
};
