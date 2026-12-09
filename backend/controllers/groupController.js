const mongoose = require("mongoose");

const User = require("../models/User");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");

const getId = (value) => {
  if (!value) return "";

  if (value._id) return value._id.toString();

  return value.toString();
};

const getUserRoom = (id) => `user:${id}`;
const getGroupRoom = (id) => `group:${id}`;

const validIds = (ids) =>
  ids.every((id) => mongoose.Types.ObjectId.isValid(id));

const populateGroup = async (group) => {
  await group.populate([
    {
      path: "members",
      select: "username isOnline lastseen",
    },
    {
      path: "admin",
      select: "username",
    },
    {
      path: "createdBy",
      select: "username",
    },
    {
      path: "lastMessage",
      select: "text messageType attachment sender createdAt",
      populate: {
        path: "sender",
        select: "username",
      },
    },
  ]);

  return group;
};

const joinOnlineMembers = async (io, groupId, memberIds) => {
  if (!io) return;

  const room = getGroupRoom(groupId);

  await Promise.all(
    memberIds.map((id) =>
      io.in(getUserRoom(id)).socketsJoin(room)
    )
  );
};

const getGroupById = async (groupId, userId) => {
  return Conversation.findOne({
    _id: groupId,
    conversationType: "group",
    members: userId,
  });
};

// CREATE GROUP
const createGroup = async (req, res) => {
  try {
    const currentUserId = getId(req.user?._id);

    const { name } = req.body;

    const groupImage =
      typeof req.body.groupImage === "string"
        ? req.body.groupImage.trim()
        : "";

    const requestedMembers =
      req.body.members ?? req.body.memberIds;

    if (!currentUserId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length > 50
    ) {
      return res.status(400).json({
        success: false,
        message: "Group name must be between 1 and 50 characters",
      });
    }

    if (!Array.isArray(requestedMembers)) {
      return res.status(400).json({
        success: false,
        message: "Please select group members",
      });
    }

    const selectedIds = requestedMembers.map(getId);

    if (!validIds(selectedIds)) {
      return res.status(400).json({
        success: false,
        message: "One or more member IDs are invalid",
      });
    }

    const memberIds = [
      ...new Set([currentUserId, ...selectedIds]),
    ];

    if (memberIds.length < 3) {
      return res.status(400).json({
        success: false,
        message: "A group must have at least three members",
      });
    }

    const users = await User.find({
      _id: { $in: memberIds },
    }).select("_id");

    if (users.length !== memberIds.length) {
      return res.status(400).json({
        success: false,
        message: "One or more users do not exist",
      });
    }

    const group = await Conversation.create({
      conversationType: "group",
      name: name.trim(),
      members: memberIds,
      createdBy: currentUserId,
      admin: currentUserId,
      groupImage,
    });

    await populateGroup(group);

    const io = req.app.get("io");

    if (io) {
      await joinOnlineMembers(
        io,
        group._id.toString(),
        memberIds
      );

      io.to(getGroupRoom(group._id)).emit(
        "group_created",
        { group }
      );
    }

    return res.status(201).json({
      success: true,
      message: "Group created successfully",
      group,
    });
  } catch (error) {
    console.error("Create group error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create group",
    });
  }
};

// GET MY GROUPS WITH UNREAD COUNTS
const getMyGroups = async (req, res) => {
  try {
    const currentUserId = req.user._id;

    const groups = await Conversation.find({
      conversationType: "group",
      members: currentUserId,
    })
      .populate("members", "username isOnline lastseen")
      .populate("admin", "username")
      .populate("createdBy", "username")
      .populate({
        path: "lastMessage",
        select: "text messageType attachment sender createdAt",
        populate: {
          path: "sender",
          select: "username",
        },
      })
      .sort({
        lastMessageAt: -1,
        updatedAt: -1,
      });

    const groupIds = groups.map((group) =>
      group._id.toString()
    );

    let unreadMap = new Map();

    if (groupIds.length > 0) {
      const unreadCounts = await Message.aggregate([
        {
          $match: {
            conversationType: "group",
            conversationId: { $in: groupIds },
            sender: { $ne: currentUserId },
            readBy: { $ne: currentUserId },
          },
        },
        {
          $group: {
            _id: "$conversationId",
            count: { $sum: 1 },
          },
        },
      ]);

      unreadMap = new Map(
        unreadCounts.map((item) => [
          item._id.toString(),
          item.count,
        ])
      );
    }

    const groupsWithUnreadCount = groups.map((group) => ({
      ...group.toObject(),
      unreadCount:
        unreadMap.get(group._id.toString()) || 0,
    }));

    return res.status(200).json({
      success: true,
      count: groups.length,
      groups: groupsWithUnreadCount,
    });
  } catch (error) {
    console.error("Get groups error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch groups",
    });
  }
};

// GET GROUP DETAILS
const getGroupDetails = async (req, res) => {
  try {
    const { groupId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(groupId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid group ID",
      });
    }

    const group = await getGroupById(
      groupId,
      req.user._id
    );

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found or you are not a member",
      });
    }

    await populateGroup(group);

    return res.status(200).json({
      success: true,
      group,
    });
  } catch (error) {
    console.error("Group details error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch group details",
    });
  }
};

// ADD GROUP MEMBERS
const addGroupMembers = async (req, res) => {
  try {
    const currentUserId = getId(req.user?._id);
    const { groupId } = req.params;

    const requestedMembers =
      req.body.members ?? req.body.memberIds;

    if (!mongoose.Types.ObjectId.isValid(groupId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid group ID",
      });
    }

    if (
      !Array.isArray(requestedMembers) ||
      requestedMembers.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Select at least one member",
      });
    }

    const selectedIds = requestedMembers.map(getId);

    if (!validIds(selectedIds)) {
      return res.status(400).json({
        success: false,
        message: "One or more member IDs are invalid",
      });
    }

    const group = await Conversation.findOne({
      _id: groupId,
      conversationType: "group",
    });

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found",
      });
    }

    if (getId(group.admin) !== currentUserId) {
      return res.status(403).json({
        success: false,
        message: "Only the group admin can add members",
      });
    }

    const existingIds = group.members.map(getId);

    const newIds = [
      ...new Set(selectedIds),
    ].filter((id) => !existingIds.includes(id));

    if (!newIds.length) {
      return res.status(400).json({
        success: false,
        message: "Selected users are already group members",
      });
    }

    const users = await User.find({
      _id: { $in: newIds },
    }).select("_id");

    if (users.length !== newIds.length) {
      return res.status(400).json({
        success: false,
        message: "One or more users do not exist",
      });
    }

    await Conversation.updateOne(
      {
        _id: groupId,
        conversationType: "group",
        admin: req.user._id,
      },
      {
        $addToSet: {
          members: { $each: newIds },
        },
      }
    );

    const updatedGroup = await Conversation.findById(groupId);

    await populateGroup(updatedGroup);

    const io = req.app.get("io");

    if (io) {
      await joinOnlineMembers(
        io,
        groupId,
        newIds
      );

      io.to(getGroupRoom(groupId)).emit(
        "group_members_added",
        {
          group: updatedGroup,
          addedMemberIds: newIds,
        }
      );
    }

    return res.status(200).json({
      success: true,
      message: "Members added successfully",
      group: updatedGroup,
    });
  } catch (error) {
    console.error("Add group members error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to add group members",
    });
  }
};

module.exports = {
  createGroup,
  getMyGroups,
  getGroupDetails,
  addGroupMembers,
};