const { z } = require("zod");
const { PROJECT_ROLES } = require("../../constants/constant");

const createProjectSchema = z.object({
  body: z.object({
    name: z.string().min(1, "Project name is required"),
    key: z.string().optional(),
    description: z.string().optional(),
    organizationId: z.string().optional(),
    visibility: z.enum(["PRIVATE", "PUBLIC"]).optional(),
    settings: z.object({
      allowGuestAccess: z.boolean().optional(),
      taskPrefix: z.string().optional(),
      defaultBoard: z.string().optional(),
    }).optional(),
    startDate: z.string().datetime().or(z.string()).or(z.date()).optional(),
    dueDate: z.string().datetime().or(z.string()).or(z.date()).optional(),
    members: z.array(z.string()).optional(),
  }),
});

const updateProjectSchema = z.object({
  body: z.object({
    name: z.string().min(1, "Project name is required").optional(),
    description: z.string().optional(),
    visibility: z.enum(["PRIVATE", "PUBLIC"]).optional(),
    settings: z.object({
      allowGuestAccess: z.boolean().optional(),
      defaultBoard: z.string().optional(),
    }).optional(),
    startDate: z.string().datetime().or(z.string()).or(z.date()).optional(),
    dueDate: z.string().datetime().or(z.string()).or(z.date()).optional(),
  }),
});

const addMemberSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address format"),
    role: z.enum([
      PROJECT_ROLES.PROJECT_OWNER,
      PROJECT_ROLES.PROJECT_MAINTAINER,
      PROJECT_ROLES.PROJECT_EXECUTOR,
    ], {
      errorMap: () => ({ message: "Invalid project role" }),
    }),
  }),
});

const updateMemberRoleSchema = z.object({
  body: z.object({
    role: z.enum([
      PROJECT_ROLES.PROJECT_OWNER,
      PROJECT_ROLES.PROJECT_MAINTAINER,
      PROJECT_ROLES.PROJECT_EXECUTOR,
    ], {
      errorMap: () => ({ message: "Invalid project role" }),
    }),
  }),
});

module.exports = {
  createProjectSchema,
  updateProjectSchema,
  addMemberSchema,
  updateMemberRoleSchema,
};
