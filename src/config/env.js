const path = require("path");
const dotenv = require("dotenv");

dotenv.config();

const toInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: toInt(process.env.PORT, 4000),
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "1d",
  redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
  useRedisCache: String(process.env.USE_REDIS_CACHE || "false").toLowerCase() === "true",
  uploadDir: process.env.UPLOAD_DIR || path.join("src", "uploads"),
  maxFileSizeMb: toInt(process.env.MAX_FILE_SIZE_MB, 10)
};

const required = ["databaseUrl", "jwtSecret"];
for (const key of required) {
  if (!env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

module.exports = env;
