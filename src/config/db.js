const { Pool } = require("pg");
const env = require("./env");

let pool = null;
let implementation = null;

const createPool = () => {
  const newPool = new Pool({
    connectionString: env.databaseUrl
  });

  newPool.on("error", (error) => {
    console.error("Unexpected PostgreSQL pool error", error);
  });

  return newPool;
};

const dbModule = {
  query: async (text, params) => {
    if (implementation) {
      return implementation.query(text, params);
    }
    if (!pool) {
      pool = createPool();
    }
    return pool.query(text, params);
  },
  getClient: async () => {
    if (implementation) {
      return implementation.getClient();
    }
    if (!pool) {
      pool = createPool();
    }
    return pool.connect();
  },
  get pool() {
    if (!pool) {
      pool = createPool();
    }
    return pool;
  },
  setImplementation: (impl) => {
    implementation = impl;
  },
  isMocked: false
};

module.exports = dbModule;
