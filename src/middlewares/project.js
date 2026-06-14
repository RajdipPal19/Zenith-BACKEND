const Project = require("../models/Project");
const ProjectMember = require("../models/ProjectMember");

const requireProjectRole = (allowedRoles = []) => {
  return async (req, res, next) => {
    try {
      const { projectId } = req.params;
      const userId = req.user._id;

      if (!projectId) {
        return res.status(400).json({
          success: false,
          message: "Project ID is required in route params.",
        });
      }

      const project = await Project.findById(projectId);
      if (!project) {
        return res.status(404).json({
          success: false,
          message: "Project not found",
        });
      }

      const { ORG_ROLES } = require("../constants/constant");
      const isWorkspaceManager = req.user.roles && req.user.roles.includes(ORG_ROLES.MANAGER);

      if (isWorkspaceManager) {
        let membership = await ProjectMember.findOne({ projectId, userId, isDeleted: { $ne: true } });
        if (!membership) {
          membership = {
            projectId,
            userId,
            role: "PROJECT_OWNER",
          };
        }
        req.project = project;
        req.projectMember = membership;
        return next();
      }

      const membership = await ProjectMember.findOne({ projectId, userId, isDeleted: { $ne: true } });
      if (!membership) {
        return res.status(403).json({
          success: false,
          message: "Forbidden: You are not a member of this project.",
        });
      }

      if (allowedRoles.length > 0) {
        if (!allowedRoles.includes(membership.role)) {
          return res.status(403).json({
            success: false,
            message: "Forbidden: You do not have the required role in this project to perform this action.",
          });
        }
      }

      req.project = project;
      req.projectMember = membership;
      next();
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: "Internal server error during project access validation",
        error: error.message,
      });
    }
  };
};

module.exports = {
  requireProjectRole,
};
