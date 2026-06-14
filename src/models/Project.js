const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    key: {
      type: String,
      required: true,
      uppercase: true,
      unique: true,
    },

    description: {
      type: String,
      default: "",
    },

    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
    },

    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    status: {
      type: String,
      enum: ["ACTIVE", "ARCHIVED", "COMPLETED"],
      default: "ACTIVE",
    },

    visibility: {
      type: String,
      enum: ["PRIVATE", "PUBLIC"],
      default: "PRIVATE",
    },

    settings: {
      allowGuestAccess: {
        type: Boolean,
        default: false,
      },

      taskPrefix: {
        type: String,
        default: "",
      },

      defaultBoard: {
        type: String,
        default: "Kanban",
      },
    },

    stats: {
      totalTasks: {
        type: Number,
        default: 0,
      },

      completedTasks: {
        type: Number,
        default: 0,
      },

      totalMembers: {
        type: Number,
        default: 0,
      },
    },

    tags: [String],

    startDate: Date,

    dueDate: Date,

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Project", projectSchema);