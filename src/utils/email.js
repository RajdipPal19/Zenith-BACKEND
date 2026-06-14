const { Resend } = require("resend");

let resend;
if (process.env.RESEND_API_KEY) {
  resend = new Resend(process.env.RESEND_API_KEY);
}

const sendInviteEmail = async (email, inviteLink, invitedByName) => {
  const fromEmail = process.env.FROM_EMAIL || "onboarding@resend.dev";
  const subject = `You are invited to join the platform by ${invitedByName}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 5px;">
      <h2 style="color: #333;">You have been invited!</h2>
      <p style="font-size: 16px; color: #555;">
        Hi there,
      </p>
      <p style="font-size: 16px; color: #555;">
        <strong>${invitedByName}</strong> has invited you to join our platform.
      </p>
      <div style="margin: 30px 0; text-align: center;">
        <a href="${inviteLink}" style="background-color: #0070f3; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">
          Accept Invitation
        </a>
      </div>
      <p style="font-size: 14px; color: #888;">
        This invitation link will expire in 24 hours.
      </p>
      <hr style="border: none; border-top: 1px solid #eaeaea; margin: 20px 0;" />
      <p style="font-size: 12px; color: #999;">
        If you did not expect this invitation, you can ignore this email.
      </p>
    </div>
  `;

  if (!resend) {
    console.warn("⚠️ RESEND_API_KEY is not defined. Logging email payload (Mock Send):");
    console.log(`To: ${email}`);
    console.log(`From: ${fromEmail}`);
    console.log(`Subject: ${subject}`);
    console.log(`Body: ${inviteLink}`);
    return { mock: true, success: true };
  }

  try {
    const response = await resend.emails.send({
      from: fromEmail,
      to: email,
      subject: subject,
      html: html,
    });
    return response;
  } catch (error) {
    console.error("❌ Failed to send invite email using Resend:", error.message);
    throw error;
  }
};

const sendOtpEmail = async (email, otp) => {
  const fromEmail = process.env.FROM_EMAIL || "onboarding@resend.dev";
  const subject = `Your Verification Code (OTP)`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 5px;">
      <h2 style="color: #333;">Verify Your Email Address</h2>
      <p style="font-size: 16px; color: #555;">
        You requested an OTP verification code to accept your platform invitation.
      </p>
      <div style="background-color: #f7f7f7; padding: 15px; border-radius: 5px; text-align: center; margin: 20px 0;">
        <p style="margin: 0; font-size: 14px; color: #555;">Your One-Time Password (OTP) code is:</p>
        <h1 style="margin: 10px 0 0 0; font-size: 32px; letter-spacing: 5px; color: #0070f3;">${otp}</h1>
        <p style="margin: 5px 0 0 0; font-size: 12px; color: #888;">This code is valid for 10 minutes.</p>
      </div>
      <p style="font-size: 14px; color: #888;">
        If you did not make this request, you can safely ignore this email.
      </p>
    </div>
  `;

  if (!resend) {
    console.warn("⚠️ RESEND_API_KEY is not defined. Logging email payload (Mock Send):");
    console.log(`To: ${email}`);
    console.log(`From: ${fromEmail}`);
    console.log(`Subject: ${subject}`);
    console.log(`OTP: ${otp}`);
    return { mock: true, success: true };
  }

  try {
    const response = await resend.emails.send({
      from: fromEmail,
      to: email,
      subject: subject,
      html: html,
    });
    return response;
  } catch (error) {
    console.error("❌ Failed to send OTP email using Resend:", error.message);
    throw error;
  }
};

const ROLE_LABELS = {
  MANAGER: "Manager",
  LEAD: "Lead",
  MEMBER: "Member",
};

const formatRoles = (roles) => {
  const list = Array.isArray(roles) ? roles : [roles];
  return list.map((r) => ROLE_LABELS[r] || r).join(", ") || "None";
};

const sendRoleChangeEmail = async (email, name, previousRoles, newRoles, changedByName) => {
  const fromEmail = process.env.FROM_EMAIL || "onboarding@resend.dev";
  const previousLabel = formatRoles(previousRoles);
  const newLabel = formatRoles(newRoles);
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
  const subject = `Your roles have been updated`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #eaeaea; border-radius: 8px; background-color: #ffffff;">
      <h2 style="color: #1e293b; margin-top: 0;">Your roles have been updated</h2>
      <p style="font-size: 15px; color: #475569; line-height: 1.6;">
        Hi ${name || "there"},
      </p>
      <p style="font-size: 15px; color: #475569; line-height: 1.6;">
        Your access level on the platform has been changed by <strong>${changedByName || "an administrator"}</strong>.
      </p>
      <div style="margin: 28px 0; text-align: center;">
        <div style="margin-bottom: 8px;">
          <span style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #94a3b8; font-weight: bold;">Previous</span><br/>
          <span style="display: inline-block; margin-top: 4px; padding: 8px 16px; border-radius: 6px; background-color: #f1f5f9; color: #64748b; font-weight: bold; font-size: 13px;">${previousLabel}</span>
        </div>
        <div style="color: #94a3b8; font-size: 18px; margin: 4px 0;">&darr;</div>
        <div>
          <span style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #94a3b8; font-weight: bold;">Updated</span><br/>
          <span style="display: inline-block; margin-top: 4px; padding: 8px 16px; border-radius: 6px; background-color: #eef2ff; color: #4f46e5; font-weight: bold; font-size: 13px;">${newLabel}</span>
        </div>
      </div>
      <p style="font-size: 14px; color: #475569; line-height: 1.6;">
        This change is effective immediately. You may need to sign in again for the new permissions to take full effect.
      </p>
      <div style="margin: 28px 0; text-align: center;">
        <a href="${frontendUrl}" style="background-color: #4f46e5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block; font-size: 14px;">
          Go to Dashboard
        </a>
      </div>
      <hr style="border: none; border-top: 1px solid #eaeaea; margin: 24px 0;" />
      <p style="font-size: 12px; color: #94a3b8; line-height: 1.5;">
        If you believe this change was made in error, please contact your workspace administrator.
      </p>
    </div>
  `;

  if (!resend) {
    console.warn("⚠️ RESEND_API_KEY is not defined. Logging email payload (Mock Send):");
    console.log(`To: ${email}`);
    console.log(`From: ${fromEmail}`);
    console.log(`Subject: ${subject}`);
    console.log(`Role: ${previousLabel} -> ${newLabel}`);
    return { mock: true, success: true };
  }

  try {
    const response = await resend.emails.send({
      from: fromEmail,
      to: email,
      subject: subject,
      html: html,
    });
    return response;
  } catch (error) {
    console.error("❌ Failed to send role change email using Resend:", error.message);
    throw error;
  }
};

module.exports = {
  sendInviteEmail,
  sendOtpEmail,
  sendRoleChangeEmail,
};
