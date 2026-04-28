const Redis = require("ioredis");
const env = require("./env");

let redis = null;

if (env.useRedisCache) {
  redis = new Redis(env.redisUrl, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableReadyCheck: true
  });

  redis.on("error", (error) => {
    console.error("Redis connection error", error.message);
  });
}

module.exports = redis;
