const express = require("express");
const router = express.Router();

const authMiddleware = require("../../middlewares/auth");
const { requireProjectRole } = require("../../middlewares/project");
const validate = require("../../middlewares/validate");
const projectController = require("./project.controller");
const {
  createProjectSchema,
  updateProjectSchema,
  addMemberSchema,
  updateMemberRoleSchema,
} = require("./project.validation");
const { ORG_ROLES, PROJECT_ROLES } = require("../../constants/constant");

router.post(
  "/",
  authMiddleware,
  authMiddleware.requireRole([ORG_ROLES.MANAGER, ORG_ROLES.LEAD]),
  validate(createProjectSchema),
  projectController.createProject
);

router.get("/", authMiddleware, projectController.getProjects);

router.get(
  "/:projectId",
  authMiddleware,
  requireProjectRole(),
  projectController.getProjectDetails
);

router.patch(
  "/:projectId",
  authMiddleware,
  requireProjectRole([
    PROJECT_ROLES.PROJECT_OWNER,
    PROJECT_ROLES.PROJECT_MAINTAINER,
  ]),
  validate(updateProjectSchema),
  projectController.updateProject
);

router.patch(
  "/:projectId/archive",
  authMiddleware,
  requireProjectRole([PROJECT_ROLES.PROJECT_OWNER]),
  projectController.archiveProject
);

router.post(
  "/:projectId/members",
  authMiddleware,
  requireProjectRole([
    PROJECT_ROLES.PROJECT_OWNER,
    PROJECT_ROLES.PROJECT_MAINTAINER,
  ]),
  validate(addMemberSchema),
  projectController.addMember
);

router.get(
  "/:projectId/members",
  authMiddleware,
  requireProjectRole(),
  projectController.getMembers
);

router.patch(
  "/:projectId/members/:userId",
  authMiddleware,
  requireProjectRole([PROJECT_ROLES.PROJECT_OWNER]),
  validate(updateMemberRoleSchema),
  projectController.updateMemberRole
);

router.delete(
  "/:projectId/members/:userId",
  authMiddleware,
  requireProjectRole([PROJECT_ROLES.PROJECT_OWNER]),
  projectController.removeMember
);

module.exports = router;
