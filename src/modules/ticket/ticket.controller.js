const ticketService = require("./ticket.service");

exports.getAssignableMembers = async (req, res, next) => {
  try {
    const members = await ticketService.getAssignableMembers(
      req.params.projectId
    );
    res.status(200).json({
      success: true,
      data: members,
    });
  } catch (error) {
    next(error);
  }
};

exports.getProjectActivity = async (req, res, next) => {
  try {
    const activity = await ticketService.getProjectActivity(req.params.projectId);
    res.status(200).json({
      success: true,
      data: activity,
    });
  } catch (error) {
    next(error);
  }
};

exports.createTicket = async (req, res, next) => {
  try {
    const ticket = await ticketService.createTicket(
      req.project,
      req.body,
      req.user._id
    );
    res.status(201).json({
      success: true,
      message: "Ticket created successfully",
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
};

exports.getTickets = async (req, res, next) => {
  try {
    const { search, status, priority, assigneeId } = req.query;
    const tickets = await ticketService.getTickets(req.params.projectId, {
      search,
      status,
      priority,
      assigneeId,
    });
    res.status(200).json({
      success: true,
      data: tickets,
    });
  } catch (error) {
    next(error);
  }
};

exports.getTicketDetails = async (req, res, next) => {
  try {
    const ticket = await ticketService.getTicketById(
      req.params.projectId,
      req.params.ticketId
    );
    res.status(200).json({
      success: true,
      data: {
        ...ticket,
        myRole: req.projectMember.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.updateTicket = async (req, res, next) => {
  try {
    const ticket = await ticketService.updateTicket(
      req.params.projectId,
      req.params.ticketId,
      req.body,
      req.projectMember
    );
    res.status(200).json({
      success: true,
      message: "Ticket updated successfully",
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
};

exports.changeStatus = async (req, res, next) => {
  try {
    const ticket = await ticketService.changeStatus(
      req.params.projectId,
      req.params.ticketId,
      req.body.status,
      req.projectMember
    );
    res.status(200).json({
      success: true,
      message: "Ticket status updated successfully",
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
};

exports.closeTicket = async (req, res, next) => {
  try {
    const ticket = await ticketService.closeTicket(
      req.params.projectId,
      req.params.ticketId,
      req.projectMember
    );
    res.status(200).json({
      success: true,
      message: "Ticket closed successfully",
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateTime = async (req, res, next) => {
  try {
    const ticket = await ticketService.updateTime(
      req.params.projectId,
      req.params.ticketId,
      req.body.timeSpentHours,
      req.projectMember
    );
    res.status(200).json({
      success: true,
      message: "Time tracking updated successfully",
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
};

exports.reorderTickets = async (req, res, next) => {
  try {
    const tickets = await ticketService.reorderTickets(
      req.params.projectId,
      req.body.orderedIds,
      req.projectMember
    );
    res.status(200).json({
      success: true,
      message: "Tickets reordered successfully",
      data: tickets,
    });
  } catch (error) {
    next(error);
  }
};
