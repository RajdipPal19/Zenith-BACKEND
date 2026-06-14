const Ticket = require("../../models/Ticket");
const TicketActivity = require("../../models/TicketActivity");
const ProjectMember = require("../../models/ProjectMember");
const Counter = require("../../models/Counter");
const {
  PROJECT_ROLES,
  TICKET_STATUS,
  TICKET_ACTIVITY_TYPES,
  ASSIGNABLE_PROJECT_ROLES,
} = require("../../constants/constant");

const POPULATE_USER = "name email";

const httpError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const isMaintainerPlus = (role) =>
  role === PROJECT_ROLES.PROJECT_OWNER ||
  role === PROJECT_ROLES.PROJECT_MAINTAINER;

const isSameId = (a, b) => String(a ?? "") === String(b ?? "");

const logActivity = async ({
  ticketId,
  projectId,
  userId,
  type,
  field = null,
  oldValue = null,
  newValue = null,
  message = "",
}) => {
  await TicketActivity.create({
    ticketId,
    projectId,
    userId,
    type,
    field,
    oldValue: oldValue === null || oldValue === undefined ? null : String(oldValue),
    newValue: newValue === null || newValue === undefined ? null : String(newValue),
    message,
  });
};

const populateTicket = (ticketId) =>
  Ticket.findById(ticketId)
    .populate("assigneeId", POPULATE_USER)
    .populate("reporterId", POPULATE_USER)
    .exec();

const validateAssignee = async (projectId, assigneeId) => {
  if (!assigneeId) return null;

  const membership = await ProjectMember.findOne({
    projectId,
    userId: assigneeId,
    isDeleted: { $ne: true },
  });
  if (!membership) {
    throw httpError("Assignee must be a member of this project", 400);
  }
  if (!ASSIGNABLE_PROJECT_ROLES.includes(membership.role)) {
    throw httpError("Selected user cannot be assigned tickets", 400);
  }
  return membership;
};

const assertCanMutate = (ticket, member, { allowAssigneeOnly = true } = {}) => {
  if (isMaintainerPlus(member.role)) return;

  if (!allowAssigneeOnly) {
    throw httpError("You do not have permission to perform this action", 403);
  }
  if (!ticket.assigneeId || !isSameId(ticket.assigneeId, member.userId)) {
    throw httpError(
      "You can only modify tickets that are assigned to you",
      403
    );
  }
};

exports.getAssignableMembers = async (projectId) => {
  const members = await ProjectMember.find({
    projectId,
    role: { $in: ASSIGNABLE_PROJECT_ROLES },
  })
    .populate("userId", POPULATE_USER)
    .exec();

  const memberMap = new Map();
  members.forEach((m) => {
    if (m.userId) {
      memberMap.set(m.userId._id.toString(), {
        _id: m.userId._id,
        name: m.isDeleted ? `${m.userId.name} (Removed)` : m.userId.name,
        email: m.userId.email,
        role: m.role,
        isInactive: m.isDeleted || false,
      });
    }
  });

  const tickets = await Ticket.find({ projectId, assigneeId: { $ne: null } })
    .populate("assigneeId", POPULATE_USER)
    .exec();

  tickets.forEach((t) => {
    if (t.assigneeId) {
      const uId = t.assigneeId._id.toString();
      if (!memberMap.has(uId)) {
        memberMap.set(uId, {
          _id: t.assigneeId._id,
          name: `${t.assigneeId.name} (Removed)`,
          email: t.assigneeId.email,
          role: "PROJECT_EXECUTOR",
          isInactive: true,
        });
      }
    }
  });

  return Array.from(memberMap.values());
};

exports.createTicket = async (project, data, reporterId) => {
  const { title, description, assigneeId, priority, estimateHours, dueDate } =
    data;

  await validateAssignee(project._id, assigneeId);

  const seq = await Counter.getNextSequence("ticketIssue", project._id);
  const issueId = `${project.key}-${seq}`;

  const last = await Ticket.findOne({ projectId: project._id })
    .sort({ order: -1 })
    .select("order")
    .exec();
  const order = (last?.order ?? 0) + 1;

  const ticket = await Ticket.create({
    issueId,
    issueNumber: seq,
    title,
    description: description || "",
    projectId: project._id,
    assigneeId: assigneeId || null,
    reporterId,
    priority: priority || undefined,
    estimateHours: estimateHours ?? 0,
    dueDate: dueDate || null,
    order,
  });

  await logActivity({
    ticketId: ticket._id,
    projectId: project._id,
    userId: reporterId,
    type: TICKET_ACTIVITY_TYPES.CREATED,
    message: `created this ticket`,
  });

  return populateTicket(ticket._id);
};

exports.getTickets = async (projectId, filters = {}) => {
  const { search, status, priority, assigneeId } = filters;

  const query = { projectId };

  if (status) query.status = status;
  if (priority) query.priority = priority;
  if (assigneeId) {
    query.assigneeId = assigneeId === "unassigned" ? null : assigneeId;
  }
  if (search && search.trim()) {
    const term = search.trim();
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query.$or = [
      { title: { $regex: escaped, $options: "i" } },
      { issueId: { $regex: escaped, $options: "i" } },
    ];
  }

  return Ticket.find(query)
    .populate("assigneeId", POPULATE_USER)
    .populate("reporterId", POPULATE_USER)
    .sort({ order: 1, createdAt: -1 })
    .exec();
};

exports.getProjectActivity = async (projectId, limit = 40) => {
  return TicketActivity.find({ projectId })
    .populate("userId", POPULATE_USER)
    .populate("ticketId", "issueId title")
    .sort({ createdAt: -1 })
    .limit(limit)
    .exec();
};

exports.getTicketById = async (projectId, ticketId) => {
  const ticket = await Ticket.findOne({ _id: ticketId, projectId })
    .populate("assigneeId", POPULATE_USER)
    .populate("reporterId", POPULATE_USER)
    .exec();

  if (!ticket) {
    throw httpError("Ticket not found", 404);
  }

  const activities = await TicketActivity.find({ ticketId })
    .populate("userId", POPULATE_USER)
    .sort({ createdAt: -1 })
    .exec();

  return { ...ticket.toObject(), activities };
};

const getTicketOrFail = async (projectId, ticketId) => {
  const ticket = await Ticket.findOne({ _id: ticketId, projectId });
  if (!ticket) {
    throw httpError("Ticket not found", 404);
  }
  return ticket;
};

exports.updateTicket = async (projectId, ticketId, data, member) => {
  const ticket = await getTicketOrFail(projectId, ticketId);

  const changingAssignee =
    data.assigneeId !== undefined &&
    !isSameId(data.assigneeId, ticket.assigneeId);

  assertCanMutate(ticket, member);

  if (changingAssignee && !isMaintainerPlus(member.role)) {
    throw httpError("You do not have permission to reassign this ticket", 403);
  }

  const activities = [];

  if (changingAssignee) {
    await validateAssignee(projectId, data.assigneeId);
    activities.push({
      type: TICKET_ACTIVITY_TYPES.ASSIGNEE_CHANGED,
      field: "assignee",
      oldValue: ticket.assigneeId,
      newValue: data.assigneeId,
      message: "changed the assignee",
    });
    ticket.assigneeId = data.assigneeId || null;
  }

  if (data.priority !== undefined && data.priority !== ticket.priority) {
    activities.push({
      type: TICKET_ACTIVITY_TYPES.PRIORITY_CHANGED,
      field: "priority",
      oldValue: ticket.priority,
      newValue: data.priority,
      message: `changed priority from ${ticket.priority} to ${data.priority}`,
    });
    ticket.priority = data.priority;
  }

  if (
    data.estimateHours !== undefined &&
    data.estimateHours !== ticket.estimateHours
  ) {
    activities.push({
      type: TICKET_ACTIVITY_TYPES.ESTIMATE_CHANGED,
      field: "estimateHours",
      oldValue: ticket.estimateHours,
      newValue: data.estimateHours,
      message: `changed the estimate from ${ticket.estimateHours}h to ${data.estimateHours}h`,
    });
    ticket.estimateHours = data.estimateHours;
  }

  if (data.title !== undefined) ticket.title = data.title;
  if (data.description !== undefined) ticket.description = data.description;
  if (data.dueDate !== undefined) ticket.dueDate = data.dueDate || null;

  await ticket.save();

  for (const a of activities) {
    await logActivity({
      ticketId: ticket._id,
      projectId,
      userId: member.userId,
      ...a,
    });
  }

  return populateTicket(ticket._id);
};

exports.changeStatus = async (projectId, ticketId, status, member) => {
  const ticket = await getTicketOrFail(projectId, ticketId);

  assertCanMutate(ticket, member);

  if (status === ticket.status) {
    return populateTicket(ticket._id);
  }

  const previous = ticket.status;
  ticket.status = status;

  if (status === TICKET_STATUS.CLOSED) {
    ticket.isClosed = true;
    ticket.closedAt = ticket.closedAt || new Date();
  } else if (ticket.isClosed) {
    ticket.isClosed = false;
    ticket.closedAt = null;
  }

  await ticket.save();

  await logActivity({
    ticketId: ticket._id,
    projectId,
    userId: member.userId,
    type:
      status === TICKET_STATUS.CLOSED
        ? TICKET_ACTIVITY_TYPES.CLOSED
        : TICKET_ACTIVITY_TYPES.STATUS_CHANGED,
    field: "status",
    oldValue: previous,
    newValue: status,
    message:
      status === TICKET_STATUS.CLOSED
        ? "closed this ticket"
        : `changed status from ${previous} to ${status}`,
  });

  return populateTicket(ticket._id);
};

exports.closeTicket = async (projectId, ticketId, member) => {
  const ticket = await getTicketOrFail(projectId, ticketId);

  assertCanMutate(ticket, member);

  if (ticket.isClosed) {
    return populateTicket(ticket._id);
  }

  const previous = ticket.status;
  ticket.status = TICKET_STATUS.CLOSED;
  ticket.isClosed = true;
  ticket.closedAt = new Date();
  await ticket.save();

  await logActivity({
    ticketId: ticket._id,
    projectId,
    userId: member.userId,
    type: TICKET_ACTIVITY_TYPES.CLOSED,
    field: "status",
    oldValue: previous,
    newValue: TICKET_STATUS.CLOSED,
    message: "closed this ticket",
  });

  return populateTicket(ticket._id);
};

exports.updateTime = async (projectId, ticketId, timeSpentHours, member) => {
  const ticket = await getTicketOrFail(projectId, ticketId);

  assertCanMutate(ticket, member);

  const previous = ticket.timeSpentHours;
  ticket.timeSpentHours = timeSpentHours;
  await ticket.save();

  await logActivity({
    ticketId: ticket._id,
    projectId,
    userId: member.userId,
    type: TICKET_ACTIVITY_TYPES.TIME_LOGGED,
    field: "timeSpentHours",
    oldValue: previous,
    newValue: timeSpentHours,
    message: `updated time spent to ${timeSpentHours}h`,
  });

  return populateTicket(ticket._id);
};

exports.reorderTickets = async (projectId, orderedIds, member) => {
  if (!isMaintainerPlus(member.role)) {
    throw httpError("You do not have permission to reorder tickets", 403);
  }

  const operations = orderedIds.map((id, index) => ({
    updateOne: {
      filter: { _id: id, projectId },
      update: { $set: { order: index + 1 } },
    },
  }));

  if (operations.length > 0) {
    await Ticket.bulkWrite(operations);
  }

  return exports.getTickets(projectId, {});
};
