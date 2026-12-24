const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const env = require("./config/env");
const { db } = require("./db/pool");
const routes = require("./routes");
const { generalApiLimiter } = require("./middleware/rateLimit");
const { notFoundApi, errorHandler } = require("./middleware/errorHandler");
const HttpError = require("./errors/HttpError");
const systemController = require("./controllers/system.controller");

function createApp(options = {}) {
  const appEnv = options.appEnv || env;
  const database = options.database || db;
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", appEnv.trustProxy);

  app.use(express.json({ limit: "5mb" }));

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: [
            "'self'",
            "'unsafe-inline'",
            "'unsafe-eval'",
            "https://cdn.tailwindcss.com",
            "https://unpkg.com",
          ],
          styleSrc: [
            "'self'",
            "'unsafe-inline'",
            "https://fonts.googleapis.com",
          ],
          fontSrc: ["'self'", "https://fonts.gstatic.com"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'", ...(appEnv.csp.connectSrc || [])],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
        },
      },
    }),
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (
          appEnv.cors.allowedOrigins.includes(origin) ||
          appEnv.cors.allowedOrigins.includes("*")
        ) {
          return callback(null, true);
        }
        return callback(
          HttpError.forbidden(`Origin ${origin} tidak diizinkan oleh CORS`),
        );
      },
      methods: ["GET", "POST", "PUT", "DELETE"],
      allowedHeaders: ["Content-Type", "Authorization"],
    }),
  );

  app.use(express.static(appEnv.publicDir));
  app.use("/api", generalApiLimiter);
  app.get("/api/health", systemController.healthHandler(database));
  app.use("/api", routes);
  app.use("/api", notFoundApi);

  app.get(/^(?!\/api(?:\/|$)).*/, (req, res) => {
    if (path.extname(req.path)) {
      return res.status(404).type("text/plain").send("Not Found");
    }
    return res.sendFile(path.join(appEnv.publicDir, "index.html"));
  });

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };