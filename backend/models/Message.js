const mongoose = require("mongoose");
const attachmentSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
    },

    originalName: {
      type: String,
      required: true,
    },

    mimeType: {
      type: String,
      required: true,
    },

    size: {
      type: Number,
      required: true,
    },
  },
  {
    _id: false,
  }
);

const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    conversationType: {
      type: String,
      enum: ["direct", "group"],
      default: "direct",
      required: true,
    },

    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: function () {
        return this.conversationType === "direct";
      },
      default: null,
    },

    text: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: "",
    },

    messageType: {
      type: String,
      enum: ["text", "image", "file"],
      default: "text",
    },

    attachment: {
      type: attachmentSchema,
      default: null,
    },

    conversationId: {
      type: String,
      required: true,
      index: true,
    },

    isDelivered: {
      type: Boolean,
      default: false,
    },

    isRead: {
      type: Boolean,
      default: false,
    },

    deliveredAt: {
      type: Date,
      default: null,
    },

    readAt: {
      type: Date,
      default: null,
    },

    deliveredTo: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    timestamps: true,
  }
);

messageSchema.pre("validate", function () {
  if (this.conversationType === "direct") {
    if (!this.receiver) {
      this.invalidate(
        "receiver",
        "Receiver is required for direct messages"
      );
    }

    if (
      this.sender &&
      this.receiver &&
      this.sender.toString() === this.receiver.toString()
    ) {
      this.invalidate(
        "receiver",
        "You cannot message yourself"
      );
    }
  }
  if (
    this.conversationType === "group" &&
    this.receiver
  ) {
    this.invalidate(
      "receiver",
      "Group messages do not have a single receiver"
    );
  }
  if (
    !this.text?.trim() &&
    !this.attachment?.url
  ) {
    this.invalidate(
      "text",
      "Message must contain text or an attachment"
    );
  }
});

messageSchema.index({
  conversationId: 1,
  createdAt: -1,
  _id: -1,
})
messageSchema.index({
  receiver: 1,
  sender: 1,
  isRead: 1,
});

messageSchema.index({
  conversationId: 1,
  conversationType: 1,
  createdAt: -1,
});

module.exports = mongoose.model("Message", messageSchema);
