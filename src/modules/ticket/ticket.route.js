const express = require("express");
const router = express.Router({ mergeParams: true });

const authMiddleware = require("../../middlewares/auth");
const { requireProjectRole } = require("../../middlewares/project");
const validate = require("../../middlewares/validate");
const ticketController = require("./ticket.controller");
const {
  createTicketSchema,
  updateTicketSchema,
  updateStatusSchema,
  updateTimeSchema,
  reorderTicketsSchema,
} = require("./ticket.validation");
const { PROJECT_ROLES } = require("../../constants/constant");

const MAINTAINER_PLUS = [
  PROJECT_ROLES.PROJECT_OWNER,
  PROJECT_ROLES.PROJECT_MAINTAINER,
];

router.get(
  "/:projectId/members/assignable",
  authMiddleware,
  requireProjectRole(),
  ticketController.getAssignableMembers
);

router.get(
  "/:projectId/activity",
  authMiddleware,
  requireProjectRole(),
  ticketController.getProjectActivity
);

router.post(
  "/:projectId/tickets",
  authMiddleware,
  requireProjectRole(MAINTAINER_PLUS),
  validate(createTicketSchema),
  ticketController.createTicket
);

router.get(
  "/:projectId/tickets",
  authMiddleware,
  requireProjectRole(),
  ticketController.getTickets
);

router.patch(
  "/:projectId/tickets/reorder",
  authMiddleware,
  requireProjectRole(MAINTAINER_PLUS),
  validate(reorderTicketsSchema),
  ticketController.reorderTickets
);

router.get(
  "/:projectId/tickets/:ticketId",
  authMiddleware,
  requireProjectRole(),
  ticketController.getTicketDetails
);

router.patch(
  "/:projectId/tickets/:ticketId",
  authMiddleware,
  requireProjectRole(),
  validate(updateTicketSchema),
  ticketController.updateTicket
);

router.patch(
  "/:projectId/tickets/:ticketId/status",
  authMiddleware,
  requireProjectRole(),
  validate(updateStatusSchema),
  ticketController.changeStatus
);

router.patch(
  "/:projectId/tickets/:ticketId/close",
  authMiddleware,
  requireProjectRole(),
  ticketController.closeTicket
);

router.patch(
  "/:projectId/tickets/:ticketId/time",
  authMiddleware,
  requireProjectRole(),
  validate(updateTimeSchema),
  ticketController.updateTime
);

module.exports = router;
