const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

function parseList(value) {
  if (!value) return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseBoolean(value, defaultValue = false) {
  if (value === undefined || value === "") return defaultValue;
  return ["1", "true", "yes", "on"].includes(String(value).toLowerCase());
}

function parseTrustProxy(value, isProduction) {
  if (value === undefined || value === "") return isProduction ? 1 : false;
  if (/^\d+$/.test(String(value).trim())) return Number(value);
  return parseBoolean(value, false);
}

const nodeEnv = process.env.NODE_ENV || "development";
const isProduction = nodeEnv === "production";

const jwtSecret =
  process.env.JWT_SECRET || "CHANGE_ME_use_a_strong_random_secret";

if (isProduction && (!process.env.JWT_SECRET || jwtSecret.length < 32)) {
  throw new Error(
    "JWT_SECRET wajib diisi dengan minimal 32 karakter pada lingkungan production.",
  );
}

const allowedOrigins = parseList(process.env.ALLOWED_ORIGINS);
if (allowedOrigins.length === 0) {
  allowedOrigins.push(
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "https://garment-hub.netlify.app",
  );
}

const dbSsl = parseBoolean(process.env.DB_SSL, false);

const env = Object.freeze({
  nodeEnv,
  isProduction,
  port: Number(process.env.PORT) || 3000,
  publicDir: path.resolve(__dirname, "../../public"),
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY, isProduction),
  cors: Object.freeze({
    allowedOrigins,
  }),
  csp: Object.freeze({
    connectSrc: parseList(process.env.CSP_CONNECT_SRC),
  }),
  jwt: Object.freeze({
    secret: jwtSecret,
    expiresIn: process.env.JWT_EXPIRES_IN || "8h",
  }),
  db: Object.freeze({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASS || "",
    database: process.env.DB_NAME || "garment_warehouse",
    ssl: dbSsl
      ? { minVersion: "TLSv1.2", rejectUnauthorized: true }
      : undefined,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
  }),
  seed: Object.freeze({
    adminPassword: process.env.ADMIN_INITIAL_PASSWORD || "Admin@Gcwh2026!",
    helperPassword: process.env.HELPER_INITIAL_PASSWORD || "Helper@Gcwh2026!",
  }),
});

module.exports = env;