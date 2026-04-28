const express = require("express");
const path = require("path");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const routes = require("./routes");
const env = require("./config/env");
const { defaultLimiter } = require("./middlewares/rateLimiter");
const { errorHandler, notFoundHandler } = require("./middlewares/errorHandler");

const app = express();

app.use(helmet());
app.use(cors());
app.use(defaultLimiter);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(env.nodeEnv === "production" ? "combined" : "dev"));

app.use("/uploads", express.static(path.resolve(process.cwd(), env.uploadDir)));
app.use("/api", routes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
