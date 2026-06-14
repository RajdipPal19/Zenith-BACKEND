const { z } = require("zod");
const { ORG_ROLES } = require("../../constants/constant");

const inviteSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address format"),
    roles: z
      .array(z.enum([ORG_ROLES.MANAGER, ORG_ROLES.LEAD, ORG_ROLES.MEMBER]))
      .min(1, "At least one role is required")
      .optional(),
    role: z.enum([ORG_ROLES.MANAGER, ORG_ROLES.LEAD, ORG_ROLES.MEMBER]).optional(),
  }),
});

const verifyOtpSchema = z.object({
  body: z.object({
    token: z.string().min(1, "Invitation token is required"),
    email: z.string().email("Invalid email address format"),
    otp: z.string().length(6, "OTP must be exactly 6 digits"),
  }),
});

const sendOtpSchema = z.object({
  body: z.object({
    token: z.string().min(1, "Invitation token is required"),
  }),
});

const getUsersSchema = z.object({
  query: z.object({
    role: z
      .enum([ORG_ROLES.MANAGER, ORG_ROLES.LEAD, ORG_ROLES.MEMBER], {
        errorMap: () => ({ message: "Invalid role filter" }),
      })
      .optional(),
    status: z
      .enum(["REGISTERED", "PENDING"], {
        errorMap: () => ({ message: "Invalid status filter" }),
      })
      .optional(),
  }),
});

const changeUserRolesSchema = z.object({
  params: z.object({
    userId: z.string().min(1, "User id is required"),
  }),
  body: z.object({
    roles: z
      .array(
        z.enum([ORG_ROLES.MANAGER, ORG_ROLES.LEAD, ORG_ROLES.MEMBER], {
          errorMap: () => ({ message: "Invalid role" }),
        })
      )
      .min(1, "At least one role is required"),
  }),
});

module.exports = {
  inviteSchema,
  verifyOtpSchema,
  sendOtpSchema,
  getUsersSchema,
  changeUserRolesSchema,
};
