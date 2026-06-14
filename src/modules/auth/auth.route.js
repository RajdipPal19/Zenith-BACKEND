const express = require("express");
const passport = require("passport");
const authController = require("./auth.controller");
const authMiddleware = require("../../middlewares/auth");
const validate = require("../../middlewares/validate");
const { inviteSchema, verifyOtpSchema, sendOtpSchema, getUsersSchema, changeUserRolesSchema } = require("./auth.validation");
const { ORG_ROLES } = require("../../constants/constant");

const router = express.Router();

router.get("/google", (req, res, next) => {
  const state = req.query.token || "state";
  passport.authenticate("google", {
    scope: ["profile", "email"],
    session: false,
    state: state,
  })(req, res, next);
});

router.get(
  "/google/callback",
  passport.authenticate("google", { session: false }),
  authController.googleCallback
);

router.get("/invite/:token", authController.getInviteStatus);
router.post("/invite/send-otp", validate(sendOtpSchema), authController.sendOtp);
router.post("/invite/verify-otp", validate(verifyOtpSchema), authController.verifyOtp);
router.post("/refresh", authController.refresh);
router.post("/logout", authController.logout);

router.get("/whoami", authMiddleware, authController.whoami);
router.get("/users", authMiddleware, validate(getUsersSchema), authController.getUsers);

router.patch(
  "/users/:userId/roles",
  authMiddleware,
  authMiddleware.requireRole(ORG_ROLES.MANAGER),
  validate(changeUserRolesSchema),
  authController.changeUserRoles
);

router.post(
  "/invite",
  authMiddleware,
  authMiddleware.requireRole(ORG_ROLES.MANAGER),
  validate(inviteSchema),
  authController.inviteUser
);

module.exports = router;