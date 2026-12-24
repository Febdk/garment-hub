function healthHandler(database) {
  return async function health(req, res) {
    try {
      await database.query("SELECT 1");
      res.json({
        status: "ok",
        database: "up",
        uptime: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      console.error("[GET /api/health]", err.message);
      res.status(503).json({
        status: "degraded",
        database: "down",
        timestamp: new Date().toISOString(),
      });
    }
  };
}

module.exports = { healthHandler };