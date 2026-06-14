const mongoose = require("mongoose");
const { TICKET_ACTIVITY_TYPES } = require("../constants/constant");

const ticketActivitySchema = new mongoose.Schema(
  {
    ticketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ticket",
      required: true,
    },

    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    type: {
      type: String,
      enum: Object.values(TICKET_ACTIVITY_TYPES),
      required: true,
    },

    field: {
      type: String,
      default: null,
    },

    oldValue: {
      type: String,
      default: null,
    },

    newValue: {
      type: String,
      default: null,
    },

    message: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

ticketActivitySchema.index({ ticketId: 1, createdAt: -1 });

module.exports = mongoose.model("TicketActivity", ticketActivitySchema);
