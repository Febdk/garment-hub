// Compatibility entry point. Implementasi aplikasi ada di src/server.js.
const { startServer, shutdown } = require("./src/server");

if (require.main === module) {
  startServer().catch((err) => {
    console.error("Gagal memulai server:", err);
    process.exit(1);
  });
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

module.exports = { startServer, shutdown };