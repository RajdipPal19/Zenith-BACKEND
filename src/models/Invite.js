const mongoose = require("mongoose");
const { ORG_ROLES } = require("../constants/constant");

const inviteSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    token: {
      type: String,
      required: true,
      unique: true,
    },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      enum: Object.values(ORG_ROLES),
      default: ORG_ROLES.MEMBER,
    },
    roles: {
      type: [{ type: String, enum: Object.values(ORG_ROLES) }],
      default: [ORG_ROLES.MEMBER],
    },
    status: {
      type: String,
      enum: ["PENDING", "OTP_VERIFIED", "ACCEPTED", "EXPIRED", "REVOKED"],
      default: "PENDING",
    },
    otp: {
      type: String,
    },
    otpExpiresAt: {
      type: Date,
    },
    failedAttempts: {
      type: Number,
      default: 0,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    acceptedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
  }
);

const normalizeRoles = (roles) => {
  const source = Array.isArray(roles) && roles.length ? roles : [ORG_ROLES.MEMBER];
  const mapped = source.map((r) =>
    r === "MAINTAINER" || r === "EXECUTOR" ? ORG_ROLES.MEMBER : r
  );
  return Array.from(new Set(mapped));
};

inviteSchema.post("init", function (doc) {
  if (doc.role === "MAINTAINER" || doc.role === "EXECUTOR") {
    doc.role = ORG_ROLES.MEMBER;
  }
  doc.roles = normalizeRoles(doc.roles || (doc.role ? [doc.role] : []));
});

inviteSchema.pre("save", function () {
  if (this.role === "MAINTAINER" || this.role === "EXECUTOR") {
    this.role = ORG_ROLES.MEMBER;
  }
  this.roles = normalizeRoles(this.roles || (this.role ? [this.role] : []));
});

module.exports = mongoose.model("Invite", inviteSchema);
