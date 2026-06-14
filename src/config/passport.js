const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const User = require("../models/User");
const Invite = require("../models/Invite");

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID || "mock-client-id",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "mock-client-secret",
      callbackURL: process.env.GOOGLE_CALLBACK_URL || "http://localhost:3000/api/v1/auth/google/callback",
      passReqToCallback: true,
    },
    async (req, accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails && profile.emails[0] && profile.emails[0].value;
        if (!email) {
          return done(new Error("No email found in Google profile"), null);
        }

        let user = await User.findOne({ googleId: profile.id });
        if (user) {
          return done(null, user);
        }

        user = await User.findOne({ email: email.toLowerCase() });
        if (user) {
          user.googleId = profile.id;
          if (!user.name && profile.displayName) {
            user.name = profile.displayName;
          }
          await user.save();
          return done(null, user);
        }

        const inviteToken = req.query && req.query.state;
        if (!inviteToken || inviteToken === "state" || inviteToken === "undefined" || inviteToken === "null") {
          return done(new Error("Unauthorized: Registration is invite-only. Please register via an invitation link."), null);
        }

        const invite = await Invite.findOne({
          token: inviteToken,
          status: "OTP_VERIFIED",
          expiresAt: { $gt: new Date() },
        });

        if (!invite) {
          return done(new Error("Unauthorized: Invalid, unverified, or expired invitation token."), null);
        }

        if (invite.email !== email.toLowerCase()) {
          return done(new Error("Unauthorized: The Google account does not match the email used in the invitation."), null);
        }

        const name = profile.displayName || email.split("@")[0];
        user = await User.create({
          name,
          email: email.toLowerCase(),
          googleId: profile.id,
          roles: invite.roles && invite.roles.length ? invite.roles : [invite.role],
        });

        invite.status = "ACCEPTED";
        invite.acceptedAt = new Date();
        await invite.save();

        return done(null, user);
      } catch (err) {
        return done(err, null);
      }
    }
  )
);
