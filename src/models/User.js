const mongoose = require("mongoose");
const { ORG_ROLES } = require("../constants/constant");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    roles: {
      type: [{ type: String, enum: Object.values(ORG_ROLES) }],
      default: [ORG_ROLES.MEMBER],
    },
    googleId: {
      type: String,
      required: true,
      unique: true,
    },
    refreshToken: {
      type: String,
      default: null,
    },
    previousRefreshToken: {
      type: String,
      default: null,
    },
    refreshTokenRotatedAt: {
      type: Date,
      default: null,
    },
    projects: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: "Project",
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

const normalizeRoles = (roles) => {
  const source = Array.isArray(roles) && roles.length ? roles : [ORG_ROLES.MEMBER];
  const mapped = source.map((r) =>
    r === "MAINTAINER" || r === "EXECUTOR" ? ORG_ROLES.MEMBER : r
  );
  return Array.from(new Set(mapped));
};

userSchema.post("init", function (doc) {
  doc.roles = normalizeRoles(doc.roles);
});

userSchema.pre("save", function () {
  this.roles = normalizeRoles(this.roles);
});

module.exports = mongoose.model("User", userSchema);
