const express = require("express");
const router = express.Router();

const modules = [
  { path: "/auth", route: require("../modules/auth/auth.route") },
  { path: "/projects", route: require("../modules/project/project.route") },
  { path: "/projects", route: require("../modules/ticket/ticket.route") },
];

modules.forEach((m) => router.use(m.path, m.route));

module.exports = router;