const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
  {
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],

    type: {
      type: String,
      enum: ["direct", "group"],
      default: "direct",
    },

    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
    },

    lastMessageAt: {
      type: Date,
      default: Date.now,
    },

    // For group conversations
    name: {
      type: String,
      default: "",
    },

    // For group conversations
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    // Unread counts per participant
    unreadCounts: {
      type: Map,
      of: Number,
      default: {},
    },
  },
  {
    timestamps: true,
  },
);

// Index for faster queries
conversationSchema.index({ participants: 1 });
conversationSchema.index({ lastMessageAt: -1 });

// Virtual for participant count
conversationSchema.virtual("participantCount").get(function () {
  return this.participants.length;
});

// Static method to find or create direct conversation
conversationSchema.statics.findOrCreateDirect = async function (
  user1Id,
  user2Id,
) {
  let conversation = await this.findOne({
    type: "direct",
    participants: { $all: [user1Id, user2Id], $size: 2 },
  });

  if (!conversation) {
    conversation = await this.create({
      type: "direct",
      participants: [user1Id, user2Id],
    });
  }

  return conversation;
};

module.exports = mongoose.model("Conversation", conversationSchema);
