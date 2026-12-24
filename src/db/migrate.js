const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const mysql = require("mysql2/promise");
const env = require("../config/env");

const MIGRATIONS_DIR = path.join(__dirname, "migrations");
const MIGRATION_LOCK = "garment_hub_schema_migrations";

function checksumFile(filePath) {
  return crypto
    .createHash("sha256")
    .update(fs.readFileSync(filePath))
    .digest("hex");
}

async function ensureMigrationTable(conn) {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id varchar(191) NOT NULL,
      checksum char(64) NOT NULL,
      applied_at datetime NOT NULL DEFAULT current_timestamp(),
      execution_ms int unsigned NOT NULL DEFAULT 0,
      PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
  `);
}

async function runMigrations(options = {}) {
  const logger = options.logger || console;
  const dbConfig = options.dbConfig || env.db;
  const migrationsDir = options.migrationsDir || MIGRATIONS_DIR;

  const connection = await mysql.createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database,
    ssl: dbConfig.ssl,
    multipleStatements: true,
  });

  let lockAcquired = false;
  try {
    const [[lockRow]] = await connection.query(
      "SELECT GET_LOCK(?, 30) AS acquired",
      [MIGRATION_LOCK],
    );
    if (!lockRow || Number(lockRow.acquired) !== 1) {
      throw new Error("Gagal mendapatkan lock migration. Proses lain sedang berjalan.");
    }
    lockAcquired = true;

    await ensureMigrationTable(connection);

    const files = fs
      .readdirSync(migrationsDir)
      .filter((name) => /^\d+.*\.(sql|js)$/i.test(name))
      .sort((a, b) => a.localeCompare(b, "en"));

    let appliedCount = 0;
    for (const file of files) {
      const id = file;
      const filePath = path.join(migrationsDir, file);
      const checksum = checksumFile(filePath);
      const [existingRows] = await connection.query(
        "SELECT checksum FROM schema_migrations WHERE id = ?",
        [id],
      );

      if (existingRows.length > 0) {
        if (existingRows[0].checksum !== checksum) {
          throw new Error(
            `Migration ${id} sudah diterapkan tetapi file berubah. Buat migration baru, jangan ubah migration lama.`,
          );
        }
        continue;
      }

      const startedAt = Date.now();
      logger.log(`Menjalankan migration ${id}...`);

      if (file.toLowerCase().endsWith(".sql")) {
        const sql = fs.readFileSync(filePath, "utf8");
        await connection.query(sql);
      } else {
        delete require.cache[require.resolve(filePath)];
        const migrationModule = require(filePath);
        if (!migrationModule || typeof migrationModule.up !== "function") {
          throw new Error(`Migration ${id} tidak mengekspor fungsi up(connection).`);
        }
        await migrationModule.up(connection);
      }

      const elapsed = Date.now() - startedAt;
      await connection.query(
        "INSERT INTO schema_migrations (id, checksum, execution_ms) VALUES (?, ?, ?)",
        [id, checksum, elapsed],
      );
      appliedCount += 1;
      logger.log(`Migration ${id} selesai (${elapsed} ms).`);
    }

    logger.log(
      appliedCount === 0
        ? "Semua migration sudah terbaru."
        : `${appliedCount} migration berhasil diterapkan.`,
    );
    return { appliedCount, total: files.length };
  } finally {
    if (lockAcquired) {
      await connection.query("SELECT RELEASE_LOCK(?)", [MIGRATION_LOCK]).catch(() => {});
    }
    await connection.end().catch(() => {});
  }
}

if (require.main === module) {
  runMigrations().catch((err) => {
    console.error("Migration gagal:", err.message);
    process.exit(1);
  });
}

module.exports = { runMigrations, MIGRATIONS_DIR };