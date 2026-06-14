const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../../models/User");
const Invite = require("../../models/Invite");
const { sendInviteEmail, sendOtpEmail, sendRoleChangeEmail } = require("../../utils/email");

const generateToken = (user) => {
  const secret = process.env.JWT_SECRET || "default_jwt_secret";
  const expiresIn = process.env.JWT_EXPIRES_IN || "15m";
  return jwt.sign({ id: user._id, roles: user.roles }, secret, { expiresIn });
};

const generateRefreshToken = (user) => {
  const secret = process.env.JWT_REFRESH_SECRET || "default_refresh_secret";
  const expiresIn = process.env.JWT_REFRESH_EXPIRES_IN || "7d";
  const jti = crypto.randomUUID();
  return jwt.sign({ id: user._id, jti }, secret, { expiresIn });
};

const REFRESH_GRACE_MS = 60 * 1000;

exports.googleCallback = async (user) => {
  const token = generateToken(user);
  const refreshToken = generateRefreshToken(user);

  user.refreshToken = refreshToken;
  user.previousRefreshToken = null;
  user.refreshTokenRotatedAt = new Date();
  await user.save();

  return {
    success: true,
    message: "Google OAuth login successful",
    token,
    refreshToken,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      roles: user.roles,
    },
  };
};

exports.refresh = async (cookies) => {
  const refreshToken = cookies && cookies.refreshToken;
  if (!refreshToken) {
    const error = new Error("Refresh token missing");
    error.statusCode = 401;
    throw error;
  }

  const secret = process.env.JWT_REFRESH_SECRET || "default_refresh_secret";
  let decoded;
  try {
    decoded = jwt.verify(refreshToken, secret);
  } catch (err) {
    const error = new Error("Invalid or expired refresh token");
    error.statusCode = 401;
    throw error;
  }

  const user = await User.findById(decoded.id);
  if (!user) {
    const error = new Error("Invalid refresh token session");
    error.statusCode = 401;
    throw error;
  }

  const isCurrent = user.refreshToken === refreshToken;
  const isWithinGrace =
    !!user.previousRefreshToken &&
    user.previousRefreshToken === refreshToken &&
    !!user.refreshTokenRotatedAt &&
    Date.now() - user.refreshTokenRotatedAt.getTime() < REFRESH_GRACE_MS;

  if (!isCurrent && !isWithinGrace) {
    const error = new Error("Invalid refresh token session");
    error.statusCode = 401;
    throw error;
  }

  let newRefreshToken;
  if (isCurrent) {
    newRefreshToken = generateRefreshToken(user);
    user.previousRefreshToken = user.refreshToken;
    user.refreshToken = newRefreshToken;
    user.refreshTokenRotatedAt = new Date();
    await user.save();
  } else {
    newRefreshToken = user.refreshToken;
  }

  const newAccessToken = generateToken(user);

  return {
    success: true,
    token: newAccessToken,
    refreshToken: newRefreshToken,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      roles: user.roles,
    },
  };
};

exports.logout = async (cookies) => {
  const refreshToken = cookies && cookies.refreshToken;
  if (refreshToken) {
    const secret = process.env.JWT_REFRESH_SECRET || "default_refresh_secret";
    try {
      const decoded = jwt.verify(refreshToken, secret);
      const user = await User.findById(decoded.id);
      if (
        user &&
        (user.refreshToken === refreshToken ||
          user.previousRefreshToken === refreshToken)
      ) {
        user.refreshToken = null;
        user.previousRefreshToken = null;
        user.refreshTokenRotatedAt = null;
        await user.save();
      }
    } catch (err) {
    }
  }
  return { success: true, message: "Logged out successfully" };
};

exports.inviteUser = async (data, invitedBy) => {
  const { email } = data;
  let roles = data.roles;
  if (!roles && data.role) {
    roles = [data.role];
  }
  if (!roles || roles.length === 0) {
    roles = ["MEMBER"];
  }

  await Invite.updateMany(
    { email: email.toLowerCase(), status: { $in: ["PENDING", "OTP_VERIFIED"] } },
    { status: "REVOKED" }
  );

  const token = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  const firstRole = roles[0] || "MEMBER";

  const invite = await Invite.create({
    email: email.toLowerCase(),
    token,
    invitedBy: invitedBy._id,
    role: firstRole,
    roles,
    status: "PENDING",
    expiresAt,
  });

  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
  const inviteLink = `${frontendUrl}/accept-invite?token=${token}`;

  await sendInviteEmail(email.toLowerCase(), inviteLink, invitedBy.name);

  return {
    success: true,
    message: "Invitation sent successfully",
    data: {
      id: invite._id,
      email: invite.email,
      token: invite.token,
      role: invite.role,
      roles: invite.roles,
      status: invite.status,
      expiresAt: invite.expiresAt,
    },
  };
};

exports.sendOtp = async (data) => {
  const { token } = data;

  const invite = await Invite.findOne({ token });
  if (!invite) {
    const error = new Error("Invitation not found");
    error.statusCode = 404;
    throw error;
  }

  if (invite.expiresAt < new Date()) {
    invite.status = "EXPIRED";
    await invite.save();
    const error = new Error("This invitation link has expired");
    error.statusCode = 400;
    throw error;
  }

  if (invite.status !== "PENDING") {
    const error = new Error(`Invitation is already ${invite.status.toLowerCase()}`);
    error.statusCode = 400;
    throw error;
  }

  const otp = crypto.randomInt(100000, 999999).toString();
  const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

  invite.otp = otp;
  invite.otpExpiresAt = otpExpiresAt;
  invite.failedAttempts = 0;
  await invite.save();

  await sendOtpEmail(invite.email, otp);

  return {
    success: true,
    message: "Verification code (OTP) sent to your email address.",
  };
};

exports.getInviteStatus = async (token) => {
  const invite = await Invite.findOne({ token });
  if (!invite) {
    const error = new Error("Invitation not found");
    error.statusCode = 404;
    throw error;
  }

  if (
    (invite.status === "PENDING" || invite.status === "OTP_VERIFIED") &&
    invite.expiresAt < new Date()
  ) {
    invite.status = "EXPIRED";
    await invite.save();
  }

  return {
    success: true,
    data: {
      email: invite.email,
      role: invite.role,
      roles: invite.roles || [invite.role],
      status: invite.status,
      expiresAt: invite.expiresAt,
    },
  };
};

exports.verifyOtp = async (data) => {
  const { token, email, otp } = data;

  const invite = await Invite.findOne({ token });
  if (!invite) {
    const error = new Error("Invitation not found");
    error.statusCode = 404;
    throw error;
  }

  if (invite.failedAttempts >= 5 || invite.status === "REVOKED") {
    invite.status = "REVOKED";
    await invite.save();
    const error = new Error("This invitation has been locked due to too many failed OTP attempts. Please request a new invite.");
    error.statusCode = 400;
    throw error;
  }

  if (invite.status === "PENDING" && invite.expiresAt < new Date()) {
    invite.status = "EXPIRED";
    await invite.save();
  }

  if (invite.status !== "PENDING") {
    const error = new Error(`Invitation is already ${invite.status.toLowerCase()}`);
    error.statusCode = 400;
    throw error;
  }

  if (invite.email !== email.toLowerCase()) {
    const error = new Error("Email address does not match invitation record");
    error.statusCode = 400;
    throw error;
  }

  if (!invite.otp || !invite.otpExpiresAt) {
    const error = new Error("No OTP has been sent for this invitation");
    error.statusCode = 400;
    throw error;
  }

  if (invite.otpExpiresAt < new Date()) {
    const error = new Error("OTP has expired. Please request a new code.");
    error.statusCode = 400;
    throw error;
  }

  if (invite.otp !== otp) {
    invite.failedAttempts += 1;
    if (invite.failedAttempts >= 5) {
      invite.status = "REVOKED";
      await invite.save();
      const error = new Error("Invalid OTP. Too many failed attempts. This invitation has been locked.");
      error.statusCode = 400;
      throw error;
    } else {
      await invite.save();
      const error = new Error(`Invalid OTP. You have ${5 - invite.failedAttempts} attempts remaining.`);
      error.statusCode = 400;
      throw error;
    }
  }

  invite.status = "OTP_VERIFIED";
  await invite.save();

  return {
    success: true,
    message: "Email and OTP verified successfully. Please sign in with Google to complete registration.",
  };
};

exports.getUsers = async (filters = {}) => {
  const query = {};
  if (filters.role) {
    query.roles = filters.role;
  }

  let users = [];
  if (!filters.status || filters.status === "REGISTERED") {
    users = await User.find(query, "name email roles createdAt").sort({ createdAt: -1 });
  }

  let invites = [];
  if (!filters.status || filters.status === "PENDING") {
    const inviteQuery = { status: { $in: ["PENDING", "OTP_VERIFIED"] } };
    if (filters.role) {
      inviteQuery.roles = filters.role;
    }
    invites = await Invite.find(inviteQuery).sort({ createdAt: -1 });
  }

  const registeredEmails = new Set(users.map(u => u.email.toLowerCase()));
  const filteredInvites = invites.filter(inv => !registeredEmails.has(inv.email.toLowerCase()));

  const userList = users.map(u => ({
    id: u._id,
    name: u.name,
    email: u.email,
    roles: u.roles,
    status: "REGISTERED",
    joinedDate: u.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
  }));

  const invitedList = filteredInvites.map(inv => ({
    id: inv._id,
    name: "Pending Invitation",
    email: inv.email,
    roles: inv.roles,
    status: inv.status,
    joinedDate: `Invited (${inv.status})`,
  }));

  return [...userList, ...invitedList];
};

exports.changeUserRoles = async (targetUserId, roles, actingUser) => {
  if (String(actingUser._id) === String(targetUserId)) {
    const error = new Error("You cannot change your own roles");
    error.statusCode = 400;
    throw error;
  }

  const user = await User.findById(targetUserId);
  if (!user) {
    const invite = await Invite.findById(targetUserId);
    if (invite && ["PENDING", "OTP_VERIFIED"].includes(invite.status)) {
      const newRoles = Array.from(new Set(roles));
      invite.roles = newRoles;
      invite.role = newRoles[0] || "MEMBER";
      await invite.save();
      return {
        success: true,
        message: "Invitation roles updated successfully",
        data: {
          id: invite._id,
          name: "Pending Invitation",
          email: invite.email,
          roles: invite.roles,
          joinedDate: `Invited (${invite.status})`,
        },
      };
    }

    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  const previousRoles = user.roles || [];
  const newRoles = Array.from(new Set(roles));

  const unchanged =
    previousRoles.length === newRoles.length &&
    previousRoles.every((r) => newRoles.includes(r));

  if (unchanged) {
    return {
      success: true,
      message: "User already has these roles",
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        roles: user.roles,
      },
    };
  }

  user.roles = newRoles;
  await user.save();

  try {
    await sendRoleChangeEmail(user.email, user.name, previousRoles, user.roles, actingUser.name);
  } catch (err) {
    console.error("Failed to send role change email:", err.message);
  }

  return {
    success: true,
    message: "User roles updated successfully",
    data: {
      id: user._id,
      name: user.name,
      email: user.email,
      roles: user.roles,
    },
  };
};

exports.whoami = async (userId) => {
  const user = await User.findById(userId).populate("projects", "name key status");
  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }
  return {
    success: true,
    data: {
      id: user._id,
      name: user.name,
      email: user.email,
      roles: user.roles,
      projects: user.projects,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
  };
};