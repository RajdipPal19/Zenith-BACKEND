const mongoose = require("mongoose");
const { TICKET_STATUS, TICKET_PRIORITY } = require("../constants/constant");

const ticketSchema = new mongoose.Schema(
  {
    issueId: {
      type: String,
      required: true,
    },

    issueNumber: {
      type: Number,
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
    },

    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },

    assigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    status: {
      type: String,
      enum: Object.values(TICKET_STATUS),
      default: TICKET_STATUS.OPEN,
    },

    priority: {
      type: String,
      enum: Object.values(TICKET_PRIORITY),
      default: TICKET_PRIORITY.MEDIUM,
    },

    estimateHours: {
      type: Number,
      default: 0,
      min: 0,
    },

    timeSpentHours: {
      type: Number,
      default: 0,
      min: 0,
    },

    dueDate: {
      type: Date,
      default: null,
    },

    order: {
      type: Number,
      default: 0,
    },

    closedAt: {
      type: Date,
      default: null,
    },

    isClosed: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

ticketSchema.index({ projectId: 1, issueNumber: 1 }, { unique: true });
ticketSchema.index({ projectId: 1, order: 1 });

module.exports = mongoose.model("Ticket", ticketSchema);
