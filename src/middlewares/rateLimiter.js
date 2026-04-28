const rateLimit = require("express-rate-limit");

const defaultLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false
});

const liveContentLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many live content requests, try again later"
  }
});

module.exports = {
  defaultLimiter,
  liveContentLimiter
};
