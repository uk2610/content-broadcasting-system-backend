const app = require("./app");
const env = require("./config/env");
const db = require("./config/db");
const mockDb = require("./config/mockDb");
const redis = require("./config/redis");

const start = async () => {
  try {
    await db.query("SELECT 1");
    console.log("PostgreSQL connection verified");
  } catch (error) {
    console.warn("PostgreSQL connection failed, using mock database for demo mode", error.message);
    db.setImplementation(mockDb);
    db.isMocked = true;
  }

  try {
    if (redis) {
      await redis.connect();
      console.log("Redis connection verified");
    }
  } catch (error) {
    console.warn("Redis connection failed, skipping cache", error.message);
  }

  app.listen(env.port, () => {
    console.log(`Server running on port ${env.port}`);
    if (db.isMocked) {
      console.log("⚠️  Using mock in-memory database for demonstration");
    }
  });
};

start();
