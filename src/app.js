const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const passport = require("passport");
require("./config/passport");
const apiRouter = require("./route/index.js");

const app = express();

app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:5173",
  credentials: true,
}));
app.use(morgan("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(passport.initialize());

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to the SaaS MERN API service.",
  });
});

app.use("/api/v1", apiRouter);

app.use((req, res, next) => {
  const err = new Error(`Route ${req.originalUrl} not found`);
  err.statusCode = 404;
  next(err);
});

app.use((err, req, res, next) => {
  const fs = require("fs");
  const path = require("path");
  const logMessage = `[${new Date().toISOString()}] ${req.method} ${req.originalUrl}\nError: ${err.message}\nStack: ${err.stack}\n\n`;
  try {
    fs.appendFileSync(path.join(__dirname, "../error_debug.log"), logMessage);
  } catch (logErr) {
    console.error("Failed to write to error_debug.log:", logErr);
  }

  console.error("🔥 Error in Express Handler:", err);

  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal Server Error",
    stack: process.env.NODE_ENV === "development" ? err.stack : undefined,
  });
});

module.exports = app;
