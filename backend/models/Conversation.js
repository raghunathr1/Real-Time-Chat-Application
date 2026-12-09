const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
  {
    conversationType: {
      type: String,
      enum: ["direct", "group"],
      default: "direct",
      required: true,
    },

    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],

    name: {
      type: String,
      trim: true,
      maxlength: 50,
      required: function () {
        return this.conversationType === "group";
      },
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: function () {
        return this.conversationType === "group";
      },
    },

    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: function () {
        return this.conversationType === "group";
      },
    },

    groupImage: {
      type: String,
      default: "",
      trim: true,
    },

    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },

    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

conversationSchema.pre("validate", function () {
  const ids = (this.members || []).map((member) =>
    member.toString()
  );

  if (new Set(ids).size !== ids.length) {
    this.invalidate("members", "Duplicate members are not allowed");
  }

  if (this.conversationType === "direct" && ids.length !== 2) {
    this.invalidate(
      "members",
      "Direct conversation requires exactly two members"
    );
  }

  if (this.conversationType === "group") {
    if (ids.length < 2) {
      this.invalidate(
        "members",
        "Group requires at least two members"
      );
    }

    if (!this.name?.trim()) {
      this.invalidate("name", "Group name is required");
    }

    if (
      this.createdBy &&
      !ids.includes(this.createdBy.toString())
    ) {
      this.invalidate("createdBy", "Creator must be a group member");
    }

    if (
      this.admin &&
      !ids.includes(this.admin.toString())
    ) {
      this.invalidate("admin", "Admin must be a group member");
    }
  }
});

conversationSchema.index({
  members: 1,
  updatedAt: -1,
});

conversationSchema.index({
  conversationType: 1,
  updatedAt: -1,
});

module.exports = mongoose.model(
  "Conversation",
  conversationSchema
);
