const authService = require("./auth.service");

exports.googleCallback = async (req, res, next) => {
  try {
    if (!req.user) {
      const error = new Error("Google authentication failed");
      error.statusCode = 401;
      throw error;
    }
    const result = await authService.googleCallback(req.user);

    res.cookie("refreshToken", result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: "lax",
      path: "/api/v1/auth",
    });

    res.cookie("accessToken", result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 15 * 60 * 1000,
      sameSite: "lax",
      path: "/",
    });

    res.status(200).json({
      success: true,
      message: result.message,
      user: result.user,
    });
  } catch (error) {
    next(error);
  }
};

exports.refresh = async (req, res, next) => {
  try {
    const result = await authService.refresh(req.cookies);

    res.cookie("refreshToken", result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: "lax",
      path: "/api/v1/auth",
    });

    res.cookie("accessToken", result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 15 * 60 * 1000,
      sameSite: "lax",
      path: "/",
    });

    res.status(200).json({
      success: true,
      user: result.user,
    });
  } catch (error) {
    res.clearCookie("refreshToken", { path: "/api/v1/auth" });
    res.clearCookie("accessToken", { path: "/" });
    next(error);
  }
};

exports.logout = async (req, res, next) => {
  try {
    await authService.logout(req.cookies);

    res.clearCookie("refreshToken", { path: "/api/v1/auth" });
    res.clearCookie("accessToken", { path: "/" });

    res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    next(error);
  }
};

exports.inviteUser = async (req, res, next) => {
  try {
    const result = await authService.inviteUser(req.body, req.user);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

exports.getInviteStatus = async (req, res, next) => {
  try {
    const result = await authService.getInviteStatus(req.params.token);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

exports.sendOtp = async (req, res, next) => {
  try {
    const result = await authService.sendOtp(req.body);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

exports.verifyOtp = async (req, res, next) => {
  try {
    const result = await authService.verifyOtp(req.body);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

exports.getUsers = async (req, res, next) => {
  try {
    const result = await authService.getUsers(req.query);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

exports.changeUserRoles = async (req, res, next) => {
  try {
    const result = await authService.changeUserRoles(
      req.params.userId,
      req.body.roles,
      req.user
    );
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

exports.whoami = async (req, res, next) => {
  try {
    const result = await authService.whoami(req.user._id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};