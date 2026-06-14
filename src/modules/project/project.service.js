const Project = require("../../models/Project");
const ProjectMember = require("../../models/ProjectMember");
const User = require("../../models/User");
const Ticket = require("../../models/Ticket");
const { PROJECT_ROLES } = require("../../constants/constant");

exports.createProject = async (data, creatorId) => {
  const {
    name,
    description,
    key,
    organizationId,
    visibility,
    startDate,
    dueDate,
  } = data;

  let projectKey = key;
  if (!projectKey) {
    const baseKey = name
      .split(/\s+/)
      .map((word) => word[0])
      .join("")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 5) || "PRJ";

    let uniqueKey = baseKey;
    let counter = 1;
    while (await Project.findOne({ key: uniqueKey })) {
      uniqueKey = `${baseKey}${counter}`;
      counter++;
    }
    projectKey = uniqueKey;
  } else {
    projectKey = projectKey.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const existing = await Project.findOne({ key: projectKey });
    if (existing) {
      const error = new Error(`Project key "${projectKey}" is already taken`);
      error.statusCode = 400;
      throw error;
    }
  }

  const project = await Project.create({
    name,
    key: projectKey,
    description: description || "",
    organizationId: organizationId || null,
    ownerId: creatorId,
    createdBy: creatorId,
    status: "ACTIVE",
    visibility: visibility || "PRIVATE",
    settings: {
      allowGuestAccess: (data.settings && data.settings.allowGuestAccess) || false,
      taskPrefix: projectKey,
      defaultBoard: (data.settings && data.settings.defaultBoard) || "Kanban",
    },
    stats: {
      totalTasks: 0,
      completedTasks: 0,
      totalMembers: 1 + (data.members ? data.members.length : 0),
    },
    startDate: startDate || null,
    dueDate: dueDate || null,
  });

  await ProjectMember.create({
    projectId: project._id,
    userId: creatorId,
    role: PROJECT_ROLES.PROJECT_OWNER,
  });

  if (data.members && data.members.length > 0) {
    const memberRecords = data.members.map(userId => ({
      projectId: project._id,
      userId,
      role: PROJECT_ROLES.PROJECT_EXECUTOR,
    }));
    await ProjectMember.insertMany(memberRecords);
  }

  return project;
};

exports.getProjects = async (userId) => {
  const memberships = await ProjectMember.find({ userId })
    .populate("projectId")
    .exec();

  return memberships
    .filter((m) => m.projectId)
    .map((m) => ({
      ...m.projectId.toObject(),
      myRole: m.role,
    }));
};

exports.updateProject = async (projectId, data) => {
  const { name, description, visibility, settings, startDate, dueDate } = data;

  const updateFields = {};
  if (name !== undefined) updateFields.name = name;
  if (description !== undefined) updateFields.description = description;
  if (visibility !== undefined) updateFields.visibility = visibility;
  if (startDate !== undefined) updateFields.startDate = startDate;
  if (dueDate !== undefined) updateFields.dueDate = dueDate;

  if (settings) {
    if (settings.allowGuestAccess !== undefined) {
      updateFields["settings.allowGuestAccess"] = settings.allowGuestAccess;
    }
    if (settings.defaultBoard !== undefined) {
      updateFields["settings.defaultBoard"] = settings.defaultBoard;
    }
  }

  const project = await Project.findByIdAndUpdate(
    projectId,
    { $set: updateFields },
    { new: true }
  );

  return project;
};

exports.archiveProject = async (projectId) => {
  const project = await Project.findByIdAndUpdate(
    projectId,
    { $set: { status: "ARCHIVED" } },
    { new: true }
  );

  return project;
};

exports.addMember = async (projectId, email, role) => {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  const existingMembership = await ProjectMember.findOne({
    projectId,
    userId: user._id,
  });
  if (existingMembership) {
    if (existingMembership.isDeleted) {
      existingMembership.isDeleted = false;
      existingMembership.role = role;
      existingMembership.joinedAt = new Date();
      await existingMembership.save();

      await Project.findByIdAndUpdate(projectId, {
        $inc: { "stats.totalMembers": 1 },
      });

      const populatedMember = await ProjectMember.findById(existingMembership._id)
        .populate("userId", "name email")
        .exec();
      return populatedMember;
    }

    const error = new Error("User is already a member of this project");
    error.statusCode = 400;
    throw error;
  }

  const member = await ProjectMember.create({
    projectId,
    userId: user._id,
    role,
  });

  await Project.findByIdAndUpdate(projectId, {
    $inc: { "stats.totalMembers": 1 },
  });

  const populatedMember = await ProjectMember.findById(member._id)
    .populate("userId", "name email")
    .exec();

  return populatedMember;
};

exports.getMembers = async (projectId) => {
  const members = await ProjectMember.find({ projectId, isDeleted: { $ne: true } })
    .populate("userId", "name email role")
    .exec();

  return members;
};

exports.updateMemberRole = async (projectId, targetUserId, role) => {
  const member = await ProjectMember.findOne({
    projectId,
    userId: targetUserId,
    isDeleted: { $ne: true },
  });
  if (!member) {
    const error = new Error("Project membership not found");
    error.statusCode = 404;
    throw error;
  }

  member.role = role;
  await member.save();

  const populatedMember = await ProjectMember.findById(member._id)
    .populate("userId", "name email")
    .exec();

  return populatedMember;
};

exports.removeMember = async (projectId, targetUserId) => {
  const project = await Project.findById(projectId);
  if (!project) {
    const error = new Error("Project not found");
    error.statusCode = 404;
    throw error;
  }

  if (project.ownerId.toString() === targetUserId.toString()) {
    const error = new Error("Cannot remove the project owner from the project");
    error.statusCode = 400;
    throw error;
  }

  const activeTicket = await Ticket.findOne({
    projectId,
    assigneeId: targetUserId,
    isClosed: false,
  });

  if (activeTicket) {
    const error = new Error("Cannot remove member: user is assigned to active tickets in this project. Close or reassign the tasks first.");
    error.statusCode = 400;
    throw error;
  }

  const result = await ProjectMember.findOneAndUpdate(
    { projectId, userId: targetUserId, isDeleted: { $ne: true } },
    { $set: { isDeleted: true } },
    { new: true }
  );
  if (!result) {
    const error = new Error("Project membership not found");
    error.statusCode = 404;
    throw error;
  }

  await Project.findByIdAndUpdate(projectId, {
    $inc: { "stats.totalMembers": -1 },
  });

  return { success: true, message: "Member removed successfully" };
};
