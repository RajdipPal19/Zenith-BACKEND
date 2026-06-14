const { z } = require("zod");
const { TICKET_STATUS, TICKET_PRIORITY } = require("../../constants/constant");

const statusEnum = z.enum(Object.values(TICKET_STATUS), {
  errorMap: () => ({ message: "Invalid ticket status" }),
});

const priorityEnum = z.enum(Object.values(TICKET_PRIORITY), {
  errorMap: () => ({ message: "Invalid ticket priority" }),
});

const dateField = z
  .string()
  .datetime()
  .or(z.string())
  .or(z.date())
  .nullable()
  .optional();

const createTicketSchema = z.object({
  body: z.object({
    title: z.string().min(1, "Title is required"),
    description: z.string().optional(),
    assigneeId: z.string().nullable().optional(),
    priority: priorityEnum.optional(),
    estimateHours: z
      .number()
      .min(0, "Estimate hours cannot be negative")
      .optional(),
    dueDate: dateField,
  }),
});

const updateTicketSchema = z.object({
  body: z.object({
    title: z.string().min(1, "Title is required").optional(),
    description: z.string().optional(),
    assigneeId: z.string().nullable().optional(),
    priority: priorityEnum.optional(),
    estimateHours: z
      .number()
      .min(0, "Estimate hours cannot be negative")
      .optional(),
    dueDate: dateField,
  }),
});

const updateStatusSchema = z.object({
  body: z.object({
    status: statusEnum,
  }),
});

const updateTimeSchema = z.object({
  body: z.object({
    timeSpentHours: z.number().min(0, "Time spent hours cannot be negative"),
  }),
});

const reorderTicketsSchema = z.object({
  body: z.object({
    orderedIds: z
      .array(z.string())
      .min(1, "orderedIds must contain at least one ticket id"),
  }),
});

module.exports = {
  createTicketSchema,
  updateTicketSchema,
  updateStatusSchema,
  updateTimeSchema,
  reorderTicketsSchema,
};
