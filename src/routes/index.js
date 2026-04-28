const express = require("express");
const authRoutes = require("./authRoutes");
const contentRoutes = require("./contentRoutes");
const scheduleRoutes = require("./scheduleRoutes");

const router = express.Router();

router.get("/health", (_req, res) => {
  res.status(200).json({ success: true, message: "Service is healthy" });
});

router.use("/auth", authRoutes);
router.use("/content", contentRoutes);
router.use("/schedule", scheduleRoutes);

module.exports = router;
