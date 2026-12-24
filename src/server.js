const env = require("./config/env");
const { createApp } = require("./app");
const { db, testConnection, closePool } = require("./db/pool");
const seedDefaultAccounts = require("./db/seeds/defaultAccounts");

let httpServer = null;
let shuttingDown = false;

async function startServer() {
  try {
    await testConnection(db);
    console.log("Berhasil terhubung ke Database MySQL Gudang (Pool).");
    await seedDefaultAccounts({ database: db });
  } catch (err) {
    console.error("Gagal konek database MySQL saat startup:", err.message);
  }

  const app = createApp({ database: db, appEnv: env });
  httpServer = app.listen(env.port, () => {
    console.log(`Server berjalan di http://localhost:${env.port}`);
  });
  return httpServer;
}

async function shutdown(signal = "shutdown", exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Menerima sinyal ${signal}, menutup server...`);

  const forceExit = setTimeout(() => {
    console.error("Penutupan server melewati batas waktu.");
    process.exit(exitCode || 1);
  }, 10000);
  forceExit.unref();

  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await closePool().catch((err) => {
    console.error("Gagal menutup koneksi database:", err.message);
  });
  clearTimeout(forceExit);
  process.exit(exitCode);
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error("Gagal memulai server:", err);
    process.exit(1);
  });
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("unhandledRejection", (err) => {
    console.error("Unhandled rejection:", err);
  });
  process.on("uncaughtException", (err) => {
    console.error("Uncaught exception:", err);
    shutdown("uncaughtException", 1);
  });
}

module.exports = { startServer, shutdown };