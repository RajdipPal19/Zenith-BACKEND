const projectService = require("./project.service");

exports.createProject = async (req, res, next) => {
  try {
    const project = await projectService.createProject(req.body, req.user._id);
    res.status(201).json({
      success: true,
      message: "Project created successfully",
      data: project,
    });
  } catch (error) {
    next(error);
  }
};

exports.getProjects = async (req, res, next) => {
  try {
    const projects = await projectService.getProjects(req.user._id);
    res.status(200).json({
      success: true,
      data: projects,
    });
  } catch (error) {
    next(error);
  }
};

exports.getProjectDetails = async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      data: {
        ...req.project.toObject(),
        myRole: req.projectMember.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.updateProject = async (req, res, next) => {
  try {
    const project = await projectService.updateProject(
      req.params.projectId,
      req.body
    );
    res.status(200).json({
      success: true,
      message: "Project updated successfully",
      data: project,
    });
  } catch (error) {
    next(error);
  }
};

exports.archiveProject = async (req, res, next) => {
  try {
    const project = await projectService.archiveProject(req.params.projectId);
    res.status(200).json({
      success: true,
      message: "Project archived successfully",
      data: project,
    });
  } catch (error) {
    next(error);
  }
};

exports.addMember = async (req, res, next) => {
  try {
    const { email, role } = req.body;
    const member = await projectService.addMember(
      req.params.projectId,
      email,
      role
    );
    res.status(201).json({
      success: true,
      message: "Member added successfully",
      data: member,
    });
  } catch (error) {
    next(error);
  }
};

exports.getMembers = async (req, res, next) => {
  try {
    const members = await projectService.getMembers(req.params.projectId);
    res.status(200).json({
      success: true,
      data: members,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateMemberRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    const member = await projectService.updateMemberRole(
      req.params.projectId,
      req.params.userId,
      role
    );
    res.status(200).json({
      success: true,
      message: "Member role updated successfully",
      data: member,
    });
  } catch (error) {
    next(error);
  }
};

exports.removeMember = async (req, res, next) => {
  try {
    const result = await projectService.removeMember(
      req.params.projectId,
      req.params.userId
    );
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};
