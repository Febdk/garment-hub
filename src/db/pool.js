const mysql = require("mysql2");
const env = require("../config/env");

const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  waitForConnections: true,
  connectionLimit: env.db.connectionLimit,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  ssl: env.db.ssl,
});

const db = pool.promise();

async function testConnection(executor = db) {
  await executor.query("SELECT 1");
}

async function closePool() {
  await pool.end();
}

module.exports = { pool, db, testConnection, closePool, env };