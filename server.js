require("dotenv").config();
const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");
const path = require("path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const app = express();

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
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        imgSrc: ["'self'", "data:", "https:"],

        connectSrc: [
          "'self'",
          "https://garment-hub-production-c0a6.up.railway.app",
        ],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
  }),
);

// ── Rate Limiter untuk Login (#6 — Proteksi Brute Force) ────────────
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    error:
      "Terlalu banyak percobaan login dari IP ini. Silakan coba lagi setelah 15 menit.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: {
    error: "Terlalu banyak permintaan dari IP ini. Silakan coba lagi nanti.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// ── JWT Secret ──────────────────────────────────────────────────────
const JWT_SECRET =
  process.env.JWT_SECRET || "CHANGE_ME_use_a_strong_random_secret";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "8h";

// ── CORS (#5) ───────────────────────────────────────────────────────
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(",").map((o) => o.trim())
  : [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "https://garment-hub.netlify.app",
    ];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (
        allowedOrigins.indexOf(origin) !== -1 ||
        allowedOrigins.includes("*")
      ) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} tidak diizinkan oleh CORS`));
    },
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.use(express.static(path.join(__dirname, "public")));

app.use("/api/", generalApiLimiter);

// ── Database Connection Pool (#4) ───────────────────────────────────
const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASS || "",
  database: process.env.DB_NAME || "garment_warehouse",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  ssl:
    process.env.DB_SSL === "true"
      ? { minVersion: "TLSv1.2", rejectUnauthorized: true }
      : undefined,
});

const db = pool.promise();

// ── Initial Connection Test ─────────────────────────────────────────
(async () => {
  try {
    await db.query("SELECT 1");
    console.log("✅ Berhasil terhubung ke Database MySQL Gudang (Pool)!");
    await ensureSchemaColumns();
    await seedDefaultAccounts();
  } catch (err) {
    console.error("❌ Gagal konek database MySQL:", err.message);
  }
})();

// ── Pastikan kolom tambahan tersedia (idempotent untuk DB lama) ────
async function ensureSchemaColumns() {
  try {
    const [cols] = await db.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'purchase_orders'
         AND COLUMN_NAME IN ('shipped_at', 'shipped_by')`,
    );
    const existing = new Set(cols.map((c) => c.COLUMN_NAME));
    if (!existing.has("shipped_at")) {
      await db.query(
        `ALTER TABLE purchase_orders ADD COLUMN shipped_at datetime DEFAULT NULL`,
      );
    }
    if (!existing.has("shipped_by")) {
      await db.query(
        `ALTER TABLE purchase_orders ADD COLUMN shipped_by varchar(100) DEFAULT NULL`,
      );
    }

    // Kolom koreksi karton (idempotent untuk DB lama)
    const [mvCols] = await db.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'carton_movements'`,
    );
    const mvExisting = new Set(mvCols.map((c) => c.COLUMN_NAME));
    if (mvCols.length > 0) {
      if (!mvExisting.has("color_id")) {
        await db.query(
          `ALTER TABLE carton_movements ADD COLUMN color_id int(11) DEFAULT NULL`,
        );
      }
      if (!mvExisting.has("voided_at")) {
        await db.query(
          `ALTER TABLE carton_movements ADD COLUMN voided_at datetime DEFAULT NULL`,
        );
      }
      if (!mvExisting.has("voided_by")) {
        await db.query(
          `ALTER TABLE carton_movements ADD COLUMN voided_by varchar(100) DEFAULT NULL`,
        );
      }
      if (!mvExisting.has("void_reason")) {
        await db.query(
          `ALTER TABLE carton_movements ADD COLUMN void_reason text DEFAULT NULL`,
        );
      }
    }

    await db.query(`
      CREATE TABLE IF NOT EXISTS qty_verification_requests (
        id int(11) NOT NULL AUTO_INCREMENT,
        po_id int(11) NOT NULL,
        color_id int(11) DEFAULT NULL,
        color_code varchar(50) DEFAULT NULL,
        status enum('pending_admin','updated_by_admin','acknowledged') NOT NULL DEFAULT 'pending_admin',
        requested_by varchar(100) NOT NULL,
        request_note text DEFAULT NULL,
        physical_qty_snapshot int(11) NOT NULL DEFAULT 0,
        target_qty_before int(11) NOT NULL DEFAULT 0,
        target_qty_after int(11) DEFAULT NULL,
        resolved_by varchar(100) DEFAULT NULL,
        resolution_note text DEFAULT NULL,
        acknowledged_by varchar(100) DEFAULT NULL,
        created_at datetime NOT NULL DEFAULT current_timestamp(),
        resolved_at datetime DEFAULT NULL,
        acknowledged_at datetime DEFAULT NULL,
        PRIMARY KEY (id),
        KEY idx_qvr_po_id (po_id),
        KEY idx_qvr_status (status),
        CONSTRAINT qvr_po_ibfk_1 FOREIGN KEY (po_id) REFERENCES purchase_orders (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
    `);

    // Rapikan penulisan nama buyer lama di DB (idempotent)
    await db.query(
      `UPDATE IGNORE buyers SET buyer_name = 'Outerknown' WHERE LOWER(buyer_name) = 'oterknown'`,
    );
    await db.query(
      `UPDATE IGNORE buyers SET buyer_name = 'Tommy Bahama' WHERE LOWER(buyer_name) = 'tomy bahama'`,
    );
    await db.query(
      `UPDATE purchase_orders SET buyer = 'Outerknown' WHERE LOWER(buyer) = 'oterknown'`,
    );
    await db.query(
      `UPDATE purchase_orders SET buyer = 'Tommy Bahama' WHERE LOWER(buyer) = 'tomy bahama'`,
    );
  } catch (err) {
    if (err.code !== "ER_NO_SUCH_TABLE") {
      console.error("Gagal memastikan kolom/tabel tambahan:", err.message);
    }
  }
}

// ── Seed Default Accounts ───────────────────────────────────────────
async function seedDefaultAccounts() {
  try {
    const [existing] = await db.query("SELECT id FROM users LIMIT 1");
    if (existing.length === 0) {
      const adminPass = process.env.ADMIN_INITIAL_PASSWORD || "Admin@Gcwh2026!";
      const helperPass =
        process.env.HELPER_INITIAL_PASSWORD || "Helper@Gcwh2026!";

      const adminHash = await bcrypt.hash(adminPass, 12);
      const helperHash = await bcrypt.hash(helperPass, 12);

      await db.query(
        `INSERT IGNORE INTO users (id, username, password, role, full_name) VALUES
         (1, 'admin', ?, 'admin', 'Administrator Utama'),
         (2, 'helper', ?, 'helper', 'Helper Boy Warehouse')`,
        [adminHash, helperHash],
      );
      console.log("📌 Akun default berhasil dibuat.");
    }
  } catch (err) {
    if (err.code !== "ER_NO_SUCH_TABLE") {
      console.error("Gagal seed akun default:", err.message);
    }
  }
}

// ── JWT Middleware (#1) ─────────────────────────────────────────────
function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res
      .status(401)
      .json({ error: "Akses ditolak. Token tidak ditemukan." });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res
      .status(403)
      .json({ error: "Token tidak valid atau sudah kadaluarsa." });
  }
}

// Role-based authorization middleware (Case-insensitive)
function authorizeRole(...roles) {
  return (req, res, next) => {
    const userRole =
      req.user && req.user.role ? req.user.role.toLowerCase() : "";
    const allowedRoles = roles.map((r) => r.toLowerCase());

    if (!req.user || !allowedRoles.includes(userRole)) {
      return res.status(403).json({
        error: `Akses ditolak. Hanya role ${roles.join(" / ")} yang diizinkan.`,
      });
    }
    next();
  };
}

// ── Helper Functions ────────────────────────────────────────────────
const clean = (val) => (val === undefined || val === "" ? null : val);
const formatDt = (dt) => {
  if (!dt) return null;
  const str = String(dt);
  return str.includes("T")
    ? str.replace("T", " ").slice(0, 19)
    : str.slice(0, 19);
};

const recordLog = async (username, action, details) => {
  try {
    await db.query(
      `INSERT INTO audit_logs (username, action, details) VALUES (?, ?, ?)`,
      [username || "System", action, details],
    );
  } catch (err) {
    console.error("Gagal merekam audit log:", err.message);
  }
};

const sendServerError = (res, err, context) => {
  console.error(`[${context}]`, err);
  res.status(500).json({
    error: "Terjadi kesalahan pada server. Silakan coba lagi.",
  });
};

// ══════════════════════════════════════════════════════════════════════
// API ENDPOINTS
// ══════════════════════════════════════════════════════════════════════

app.post("/api/login", loginLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res
        .status(400)
        .json({ error: "Username dan password wajib diisi!" });
    }

    const [results] = await db.query(
      `SELECT id, username, password, role, full_name FROM users WHERE username = ?`,
      [clean(username)],
    );

    if (results.length === 0) {
      return res
        .status(401)
        .json({ error: "Username atau password tidak ditemukan!" });
    }

    const user = results[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res
        .status(401)
        .json({ error: "Username atau password tidak ditemukan!" });
    }

    const tokenPayload = {
      id: user.id,
      username: user.username,
      role: user.role,
      full_name: user.full_name,
    };
    const token = jwt.sign(tokenPayload, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN,
    });

    await recordLog(
      user.username,
      "LOGIN",
      `User ${user.username} (${user.role}) berhasil masuk.`,
    );

    res.json({
      message: "Login Berhasil!",
      token,
      user: tokenPayload,
    });
  } catch (err) {
    sendServerError(res, err, "POST /api/login");
  }
});

// ── Buyer Endpoints (Disesuaikan dengan kolom buyer_name & logo_url) ──
app.get("/api/buyers", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT buyer_name AS name, logo_url AS logo FROM buyers ORDER BY buyer_name ASC",
    );
    res.json(rows);
  } catch (err) {
    sendServerError(res, err, "GET /api/buyers");
  }
});

app.put(
  "/api/buyers/logo",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  async (req, res) => {
    try {
      const { buyer_name, logo_url } = req.body;
      const [existing] = await db.query(
        "SELECT id FROM buyers WHERE buyer_name = ?",
        [buyer_name],
      );
      if (existing.length > 0) {
        await db.query("UPDATE buyers SET logo_url = ? WHERE buyer_name = ?", [
          logo_url,
          buyer_name,
        ]);
      } else {
        await db.query(
          "INSERT INTO buyers (buyer_name, logo_url, name) VALUES (?, ?, ?)",
          [buyer_name, logo_url, buyer_name],
        );
      }

      await recordLog(
        req.user.username,
        "UPDATE_LOGO",
        `Memperbarui logo untuk buyer ${buyer_name}`,
      );
      res.json({
        message: "Logo Buyer berhasil diperbarui!",
        buyer: { name: buyer_name, logo: logo_url },
      });
    } catch (err) {
      sendServerError(res, err, "PUT /api/buyers/logo");
    }
  },
);

// ── Ambil Semua PO ──────────────────────────────────────────────────
app.get("/api/data", authenticateToken, async (req, res) => {
  try {
    const [pos] = await db.query(
      "SELECT * FROM purchase_orders ORDER BY id DESC",
    );
    if (pos.length === 0) return res.json([]);

    const [colors] = await db.query("SELECT * FROM po_colors");

    const [buyerRows] = await db.query(
      "SELECT buyer_name AS name, logo_url AS logo FROM buyers",
    );
    const buyerMap = {};
    buyerRows.forEach((b) => {
      buyerMap[b.name] = b.logo;
    });

    const result = pos.map((po) => {
      po.colors = colors.filter((c) => c.po_id === po.id);
      po.buyer_logo = po.buyer_logo || buyerMap[po.buyer] || null;
      return po;
    });

    res.json(result);
  } catch (err) {
    sendServerError(res, err, "GET /api/data");
  }
});

// ── Stats / KPI ─────────────────────────────────────────────────────
app.get("/api/stats", authenticateToken, async (req, res) => {
  try {
    const queryPO = `SELECT COUNT(*) as total_po,
                     SUM(CASE WHEN status = 'Ready to Ship' THEN 1 ELSE 0 END) as ready_to_ship,
                     SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) as pending_count,
                     SUM(CASE WHEN status NOT IN ('Shipped / Exported', 'Archived')
                               AND (
                                 status IN ('Inspection Internal', 'Inspection External')
                                 OR DATEDIFF(COALESCE(revised_ex_fty_date, ex_fty_date), CURDATE()) <= 2
                               )
                         THEN 1 ELSE 0 END) as critical_count,
                     SUM(CASE WHEN revised_ex_fty_date IS NOT NULL THEN 1 ELSE 0 END) as revised_shipment_count,
                     SUM(COALESCE(qty_in, 0)) as total_in_cartons,
                     SUM(COALESCE(qty_out, 0)) as total_out_cartons,
                     SUM(CASE WHEN status = 'Shipped / Exported' AND DATE(shipped_at) = CURDATE() THEN 1 ELSE 0 END) as shipped_today_count
                     FROM purchase_orders`;
    const queryColors = `SELECT SUM(total_qty) as total_target_cartons, SUM(carton_qty) as total_actual_cartons FROM po_colors`;

    const [poStats] = await db.query(queryPO);
    const [colorStats] = await db.query(queryColors);

    res.json({
      total_po: poStats[0].total_po || 0,
      ready_to_ship: poStats[0].ready_to_ship || 0,
      pending_count: poStats[0].pending_count || 0,
      critical_count: poStats[0].critical_count || 0,
      revised_shipment_count: poStats[0].revised_shipment_count || 0,
      total_in_cartons: Number(poStats[0].total_in_cartons) || 0,
      total_out_cartons: Number(poStats[0].total_out_cartons) || 0,
      shipped_today_count: Number(poStats[0].shipped_today_count) || 0,
      total_target_cartons: colorStats[0].total_target_cartons || 0,
      total_actual_cartons: colorStats[0].total_actual_cartons || 0,
    });
  } catch (err) {
    sendServerError(res, err, "GET /api/stats");
  }
});

// ── Tambah PO Baru (Admin Only) ─────────────────────────────────────
app.post(
  "/api/po",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  async (req, res) => {
    try {
      const { buyer, po_number, style_code, ex_fty_date, buyer_logo, colors } =
        req.body;

      let logoUrl = buyer_logo;
      if (!logoUrl) {
        const [buyerRow] = await db.query(
          "SELECT logo_url FROM buyers WHERE buyer_name = ?",
          [buyer],
        );
        logoUrl = buyerRow.length > 0 ? buyerRow[0].logo_url : null;
      }

      const [result] = await db.query(
        `INSERT INTO purchase_orders (buyer, po_number, style_code, ex_fty_date, buyer_logo, status) VALUES (?, ?, ?, ?, ?, 'Pending')`,
        [
          clean(buyer),
          clean(po_number),
          clean(style_code),
          clean(ex_fty_date),
          clean(logoUrl),
        ],
      );

      const poId = result.insertId;

      if (colors && colors.length > 0) {
        const colorValues = colors.map((c) => [
          poId,
          c.color_code,
          c.total_qty || 0,
          c.carton_qty || 0,
          c.rack_location || "",
          c.helper_name || "",
        ]);
        await db.query(
          `INSERT INTO po_colors (po_id, color_code, total_qty, carton_qty, rack_location, helper_name) VALUES ?`,
          [colorValues],
        );
        await recordLog(
          req.user.username,
          "CREATE_PO",
          `Membuat PO #${po_number} (Buyer: ${buyer}, Style: ${style_code})`,
        );
        res.json({
          message: "PO & Breakdown Warna Berhasil Disimpan!",
          id: poId,
        });
      } else {
        await recordLog(
          req.user.username,
          "CREATE_PO",
          `Membuat PO #${po_number} tanpa warna`,
        );
        res.json({ message: "PO Berhasil Disimpan tanpa warna!", id: poId });
      }
    } catch (err) {
      sendServerError(res, err, "POST /api/po");
    }
  },
);

app.post(
  "/api/po/bulk",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  async (req, res) => {
    try {
      const { rows } = req.body;

      if (!Array.isArray(rows) || rows.length === 0) {
        return res
          .status(400)
          .json({ error: "Tidak ada data PO yang dikirim." });
      }
      if (rows.length > 500) {
        return res
          .status(400)
          .json({
            error:
              "Maksimal 500 baris per upload. Pecah file jadi beberapa batch.",
          });
      }

      const incomingNumbers = [
        ...new Set(
          rows.map((r) => clean(r.po_number)).filter((v) => v !== null),
        ),
      ];
      let existingSet = new Set();
      if (incomingNumbers.length > 0) {
        const [existingRows] = await db.query(
          `SELECT po_number FROM purchase_orders WHERE po_number IN (?)`,
          [incomingNumbers],
        );
        existingSet = new Set(existingRows.map((r) => r.po_number));
      }

      const seenInBatch = new Set();
      const success = [];
      const skipped = [];

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i] || {};
        const rowNum = i + 2; // +2: baris 1 di file dianggap header
        const buyer = clean(row.buyer);
        const po_number = clean(row.po_number);
        const style_code = clean(row.style_code);
        const ex_fty_date = clean(row.ex_fty_date);

        if (!buyer || !po_number || !style_code || !ex_fty_date) {
          skipped.push({
            row: rowNum,
            po_number: po_number || "(kosong)",
            reason:
              "Field wajib ada yang kosong (buyer/po_number/style_code/ex_fty_date)",
          });
          continue;
        }
        if (existingSet.has(po_number)) {
          skipped.push({
            row: rowNum,
            po_number,
            reason: "PO Number sudah ada di database",
          });
          continue;
        }
        if (seenInBatch.has(po_number)) {
          skipped.push({
            row: rowNum,
            po_number,
            reason: "PO Number duplikat di dalam file yang sama",
          });
          continue;
        }
        seenInBatch.add(po_number);

        try {
          let logoUrl = clean(row.buyer_logo);
          if (!logoUrl) {
            const [buyerRow] = await db.query(
              "SELECT logo_url FROM buyers WHERE buyer_name = ?",
              [buyer],
            );
            logoUrl = buyerRow.length > 0 ? buyerRow[0].logo_url : null;
          }

          const [result] = await db.query(
            `INSERT INTO purchase_orders (buyer, po_number, style_code, ex_fty_date, buyer_logo, status) VALUES (?, ?, ?, ?, ?, 'Pending')`,
            [buyer, po_number, style_code, ex_fty_date, logoUrl],
          );
          const poId = result.insertId;

          const colors = Array.isArray(row.colors)
            ? row.colors.filter((c) => c && clean(c.color_code))
            : [];
          if (colors.length > 0) {
            const colorValues = colors.map((c) => [
              poId,
              clean(c.color_code),
              c.total_qty || 0,
              c.carton_qty || 0,
              c.rack_location || "",
              c.helper_name || "",
            ]);
            await db.query(
              `INSERT INTO po_colors (po_id, color_code, total_qty, carton_qty, rack_location, helper_name) VALUES ?`,
              [colorValues],
            );
          }

          success.push({ row: rowNum, po_number, id: poId });
        } catch (rowErr) {
          // Baris ini gagal (misal error DB) — di-skip, tapi baris lain
          // tetap lanjut diproses (bukan rollback semua).
          console.error(
            `[POST /api/po/bulk] Gagal insert baris ${rowNum} (${po_number}):`,
            rowErr,
          );
          skipped.push({
            row: rowNum,
            po_number,
            reason: "Gagal disimpan ke database — cek log server",
          });
        }
      }

      if (success.length > 0) {
        await recordLog(
          req.user.username,
          "BULK_CREATE_PO",
          `Bulk import: ${success.length} PO berhasil, ${skipped.length} dilewati.`,
        );
      }

      res.json({
        message: `${success.length} PO berhasil diimpor, ${skipped.length} dilewati.`,
        success_count: success.length,
        skipped_count: skipped.length,
        skipped,
      });
    } catch (err) {
      sendServerError(res, err, "POST /api/po/bulk");
    }
  },
);

// ── Edit PO (Admin Only — dengan Database Transaction) ──────────────
app.put(
  "/api/po/:id",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  async (req, res) => {
    const conn = await pool.promise().getConnection();
    try {
      const poId = req.params.id;
      const {
        buyer,
        po_number,
        style_code,
        ex_fty_date,
        status,
        buyer_logo,
        inspection_internal_by,
        inspection_internal_at,
        inspection_external_by,
        inspection_external_at,
        revised_ex_fty_date,
        shipment_note,
        colors,
      } = req.body;

      await conn.beginTransaction();

      const [oldColors] = await conn.query(
        `SELECT id, color_code, total_qty, carton_qty FROM po_colors WHERE po_id = ?`,
        [poId],
      );

      const nextStatus = clean(status) || "Pending";
      await conn.query(
        `UPDATE purchase_orders SET
        buyer = ?, po_number = ?, style_code = ?, ex_fty_date = ?, status = ?, buyer_logo = ?,
        inspection_internal_by = ?, inspection_internal_at = ?,
        inspection_external_by = ?, inspection_external_at = ?,
        revised_ex_fty_date = ?, shipment_note = ?,
        shipped_at = CASE WHEN ? = 'Shipped / Exported' THEN COALESCE(shipped_at, NOW()) WHEN ? = 'Archived' THEN shipped_at ELSE NULL END,
        shipped_by = CASE WHEN ? = 'Shipped / Exported' THEN COALESCE(shipped_by, ?) WHEN ? = 'Archived' THEN shipped_by ELSE NULL END
        WHERE id = ?`,
        [
          clean(buyer),
          clean(po_number),
          clean(style_code),
          clean(ex_fty_date),
          nextStatus,
          clean(buyer_logo),
          clean(inspection_internal_by),
          formatDt(inspection_internal_at),
          clean(inspection_external_by),
          formatDt(inspection_external_at),
          clean(revised_ex_fty_date),
          clean(shipment_note),
          nextStatus,
          nextStatus,
          nextStatus,
          req.user.full_name || req.user.username,
          nextStatus,
          poId,
        ],
      );

      if (colors && Array.isArray(colors)) {
        await conn.query(`DELETE FROM po_colors WHERE po_id = ?`, [poId]);

        if (colors.length > 0) {
          const colorValues = colors.map((c) => [
            poId,
            c.color_code,
            c.total_qty || 0,
            c.carton_qty || 0,
            c.rack_location || "",
            c.helper_name || "",
          ]);
          await conn.query(
            `INSERT INTO po_colors (po_id, color_code, total_qty, carton_qty, rack_location, helper_name) VALUES ?`,
            [colorValues],
          );
        }

        // Sinkronkan antrean verifikasi qty ketika Admin menyimpan perubahan PO
        const actorName = req.user.full_name || req.user.username;
        const newColorMap = new Map(
          colors.map((c) => [
            String(c.color_code || "").trim().toLowerCase(),
            Number(c.total_qty) || 0,
          ]),
        );
        const oldColorMap = new Map(
          oldColors.map((c) => [
            String(c.color_code || "").trim().toLowerCase(),
            { qty: Number(c.total_qty) || 0, carton: Number(c.carton_qty) || 0 },
          ]),
        );
        const totalNewQty = colors.reduce(
          (sum, c) => sum + (Number(c.total_qty) || 0),
          0,
        );

        const [pendingReqs] = await conn.query(
          `SELECT id, color_code, target_qty_before FROM qty_verification_requests
           WHERE po_id = ? AND status = 'pending_admin'`,
          [poId],
        );

        const resolvedColorKeys = new Set();
        for (const reqRow of pendingReqs) {
          const key = String(reqRow.color_code || "").trim().toLowerCase();
          const newTarget = key && newColorMap.has(key)
            ? newColorMap.get(key)
            : totalNewQty;
          if (key) resolvedColorKeys.add(key);

          await conn.query(
            `UPDATE qty_verification_requests
             SET status = 'updated_by_admin',
                 target_qty_after = ?,
                 resolved_by = ?,
                 resolution_note = COALESCE(resolution_note, 'Qty target diperbarui/dikonfirmasi Admin'),
                 resolved_at = NOW()
             WHERE id = ?`,
            [newTarget, actorName, reqRow.id],
          );
        }

        // Jika Admin merevisi total_qty di luar permintaan pending, beri notifikasi ke Helper
        for (const c of colors) {
          const code = String(c.color_code || "").trim();
          const key = code.toLowerCase();
          if (!key || resolvedColorKeys.has(key)) continue;
          const prev = oldColorMap.get(key);
          const nextQty = Number(c.total_qty) || 0;
          if (prev && prev.qty !== nextQty) {
            const [existingAlert] = await conn.query(
              `SELECT id FROM qty_verification_requests
               WHERE po_id = ? AND LOWER(COALESCE(color_code, '')) = ? AND status = 'updated_by_admin'
               LIMIT 1`,
              [poId, key],
            );
            if (existingAlert.length > 0) {
              await conn.query(
                `UPDATE qty_verification_requests
                 SET target_qty_after = ?,
                     resolved_by = ?,
                     resolution_note = 'Admin merevisi qty target final',
                     resolved_at = NOW()
                 WHERE id = ?`,
                [nextQty, actorName, existingAlert[0].id],
              );
            } else {
              await conn.query(
                `INSERT INTO qty_verification_requests
                 (po_id, color_code, status, requested_by, request_note, physical_qty_snapshot, target_qty_before, target_qty_after, resolved_by, resolution_note, resolved_at)
                 VALUES (?, ?, 'updated_by_admin', ?, ?, ?, ?, ?, ?, ?, NOW())`,
                [
                  poId,
                  code,
                  actorName,
                  "Revisi qty target oleh Admin",
                  prev.carton,
                  prev.qty,
                  nextQty,
                  actorName,
                  "Admin merevisi qty target final",
                ],
              );
            }
          }
        }
      }

      await conn.commit();

      await recordLog(
        req.user.username,
        "UPDATE_PO",
        `Memperbarui PO #${po_number} ID #${poId}`,
      );
      res.json({ message: "Data PO Berhasil Diperbarui!" });
    } catch (err) {
      await conn.rollback();
      sendServerError(res, err, "PUT /api/po/:id");
    } finally {
      conn.release();
    }
  },
);

// ── Update Status & Inspection ──────────────────────────────────────
app.put("/api/po/:id/status", authenticateToken, async (req, res) => {
  try {
    const {
      status,
      inspector_name,
      inspection_datetime,
      revised_ex_fty_date,
      shipment_note,
    } = req.body;

    const nextStatus = clean(status);
    if (!nextStatus) {
      return res.status(400).json({ error: "Status wajib diisi." });
    }

    const userRole = String(req.user?.role || "").toLowerCase();
    const [existingRows] = await db.query(
      "SELECT status, po_number FROM purchase_orders WHERE id = ?",
      [req.params.id],
    );
    if (existingRows.length === 0) {
      return res.status(404).json({ error: "PO tidak ditemukan." });
    }
    const currentPo = existingRows[0];

    // Helper hanya boleh mengkonfirmasi Done Shipment ketika status PO sudah 'Ready to Ship'
    if (userRole !== "admin") {
      if (
        nextStatus !== "Shipped / Exported" ||
        currentPo.status !== "Ready to Ship"
      ) {
        return res.status(403).json({
          error:
            "Helper hanya dapat konfirmasi Done Shipment pada PO berstatus Ready to Ship.",
        });
      }
    }

    let query = `UPDATE purchase_orders SET status = ?`;
    let params = [nextStatus];

    const nowDtStr = new Date().toISOString().slice(0, 19).replace("T", " ");
    const dtFormatted = inspection_datetime
      ? inspection_datetime.replace("T", " ").slice(0, 19)
      : nowDtStr;

    if (nextStatus === "Inspection Internal") {
      query += `, inspection_internal_by = ?, inspection_internal_at = ?`;
      params.push(
        clean(inspector_name) || "Tim Inspection Internal",
        dtFormatted,
      );
    } else if (nextStatus === "Inspection External") {
      query += `, inspection_external_by = ?, inspection_external_at = ?`;
      params.push(clean(inspector_name) || "Tim Auditor External", dtFormatted);
    }

    if (nextStatus === "Shipped / Exported") {
      query += `, shipped_at = COALESCE(shipped_at, NOW()), shipped_by = COALESCE(shipped_by, ?)`;
      params.push(req.user.full_name || req.user.username);
    } else if (nextStatus !== "Archived") {
      query += `, shipped_at = NULL, shipped_by = NULL`;
    }

    if (revised_ex_fty_date) {
      query += `, revised_ex_fty_date = ?, shipment_note = ?`;
      params.push(
        clean(revised_ex_fty_date),
        clean(shipment_note) || "Shipment Dadakan",
      );
    }

    query += ` WHERE id = ?`;
    params.push(req.params.id);

    await db.query(query, params);

    const logAction =
      nextStatus === "Shipped / Exported" && currentPo.status === "Ready to Ship"
        ? "DONE_SHIPMENT"
        : "UPDATE_STATUS";

    await recordLog(
      req.user.username,
      logAction,
      nextStatus === "Shipped / Exported"
        ? `Konfirmasi Done Shipment PO #${currentPo.po_number} (ID #${req.params.id}) -> Shipped`
        : `Update status PO ID #${req.params.id} -> ${nextStatus}`,
    );
    res.json({
      message:
        nextStatus === "Shipped / Exported"
          ? "Done Shipment berhasil dikonfirmasi! PO masuk ke data Shipped."
          : "Status Milestone & Detail Inspeksi Berhasil Diupdate!",
    });
  } catch (err) {
    sendServerError(res, err, "PUT /api/po/:id/status");
  }
});

// ── Helper Placement ────────────────────────────────────────────────
app.post("/api/color-placement", authenticateToken, async (req, res) => {
  try {
    const { color_id, carton_qty, rack_location, helper_name } = req.body;
    await db.query(
      `UPDATE po_colors SET carton_qty = ?, rack_location = ?, helper_name = ? WHERE id = ?`,
      [clean(carton_qty), clean(rack_location), clean(helper_name), color_id],
    );

    await recordLog(
      req.user.username,
      "RACK_PLACEMENT",
      `Update rak warna ID #${color_id} -> ${rack_location} (${carton_qty} Karton)`,
    );
    res.json({ message: "Posisi Rak Warna Berhasil Diupdate!" });
  } catch (err) {
    sendServerError(res, err, "POST /api/color-placement");
  }
});

// ── Hapus PO (Admin Only) ───────────────────────────────────────────
app.delete(
  "/api/po/:id",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  async (req, res) => {
    try {
      await db.query(`DELETE FROM purchase_orders WHERE id = ?`, [
        req.params.id,
      ]);
      await recordLog(
        req.user.username,
        "DELETE_PO",
        `Menghapus PO ID #${req.params.id}`,
      );
    res.json({ message: "PO Berhasil Dihapus!" });
  } catch (err) {
    sendServerError(res, err, "DELETE /api/po/:id");
  }
},
);

// ── Aksi Massal: Ubah Status Banyak PO Sekaligus (Admin Only) ────────
app.post(
  "/api/po/bulk-status",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  async (req, res) => {
    const { ids, status } = req.body || {};
    const nextStatus = clean(status);
    const validIds = Array.isArray(ids)
      ? [...new Set(ids.map((id) => parseInt(id, 10)).filter((n) => n > 0))]
      : [];

    if (validIds.length === 0) {
      return res.status(400).json({ error: "Pilih minimal 1 PO." });
    }
    if (!nextStatus) {
      return res.status(400).json({ error: "Status tujuan wajib dipilih." });
    }

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const [existingRows] = await conn.query(
        "SELECT id, po_number, status FROM purchase_orders WHERE id IN (?) FOR UPDATE",
        [validIds],
      );
      if (existingRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ error: "PO tidak ditemukan." });
      }

      const targetIds = existingRows.map((r) => r.id);
      const actorName = req.user.full_name || req.user.username;

      let query = "UPDATE purchase_orders SET status = ?";
      const params = [nextStatus];

      if (nextStatus === "Inspection Internal") {
        query +=
          ", inspection_internal_by = COALESCE(inspection_internal_by, 'Tim Inspection Internal'), inspection_internal_at = COALESCE(inspection_internal_at, NOW())";
      } else if (nextStatus === "Inspection External") {
        query +=
          ", inspection_external_by = COALESCE(inspection_external_by, 'Tim Auditor External'), inspection_external_at = COALESCE(inspection_external_at, NOW())";
      }

      if (nextStatus === "Shipped / Exported") {
        query +=
          ", shipped_at = COALESCE(shipped_at, NOW()), shipped_by = COALESCE(shipped_by, ?)";
        params.push(actorName);
      } else if (nextStatus !== "Archived") {
        query += ", shipped_at = NULL, shipped_by = NULL";
      }

      query += " WHERE id IN (?)";
      params.push(targetIds);

      await conn.query(query, params);
      await conn.commit();

      const poSummary = existingRows
        .slice(0, 10)
        .map((r) => r.po_number)
        .join(", ");
      const extraCount =
        existingRows.length > 10 ? ` (+${existingRows.length - 10} lainnya)` : "";

      await recordLog(
        req.user.username,
        "BULK_UPDATE_STATUS",
        `Ubah status massal ${existingRows.length} PO -> ${nextStatus} (${poSummary}${extraCount})`,
      );

      res.json({
        success: true,
        updated: existingRows.length,
        message: `${existingRows.length} PO berhasil diubah menjadi ${nextStatus}.`,
      });
    } catch (err) {
      await conn.rollback().catch(() => {});
      sendServerError(res, err, "POST /api/po/bulk-status");
    } finally {
      conn.release();
    }
  },
);

// ── Aksi Massal: Hapus Banyak PO Sekaligus (Admin Only) ──────────────
app.post(
  "/api/po/bulk-delete",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  async (req, res) => {
    const { ids } = req.body || {};
    const validIds = Array.isArray(ids)
      ? [...new Set(ids.map((id) => parseInt(id, 10)).filter((n) => n > 0))]
      : [];

    if (validIds.length === 0) {
      return res.status(400).json({ error: "Pilih minimal 1 PO untuk dihapus." });
    }

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const [existingRows] = await conn.query(
        "SELECT id, po_number FROM purchase_orders WHERE id IN (?) FOR UPDATE",
        [validIds],
      );
      if (existingRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ error: "PO tidak ditemukan." });
      }

      const targetIds = existingRows.map((r) => r.id);
      await conn.query("DELETE FROM purchase_orders WHERE id IN (?)", [targetIds]);
      await conn.commit();

      const poSummary = existingRows
        .slice(0, 10)
        .map((r) => r.po_number)
        .join(", ");
      const extraCount =
        existingRows.length > 10 ? ` (+${existingRows.length - 10} lainnya)` : "";

      await recordLog(
        req.user.username,
        "BULK_DELETE_PO",
        `Hapus massal ${existingRows.length} PO (${poSummary}${extraCount})`,
      );

      res.json({
        success: true,
        deleted: existingRows.length,
        message: `${existingRows.length} PO berhasil dihapus permanen.`,
      });
    } catch (err) {
      await conn.rollback().catch(() => {});
      sendServerError(res, err, "POST /api/po/bulk-delete");
    } finally {
      conn.release();
    }
  },
);

// ── Audit Trail Logs (Admin Only) ───────────────────────────────────
app.get(
  "/api/logs",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  async (req, res) => {
    try {
      const [logs] = await db.query(
        "SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100",
      );
      res.json(logs);
    } catch (err) {
      sendServerError(res, err, "GET /api/logs");
    }
  },
);

// ── User Management (Admin Only) ─────────────────────────────────
app.get(
  "/api/users",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  async (req, res) => {
    try {
      const [users] = await db.query(
        "SELECT id, username, role, full_name, created_at FROM users ORDER BY id DESC",
      );
      res.json(users);
    } catch (err) {
      sendServerError(res, err, "GET /api/users");
    }
  },
);

app.post(
  "/api/users",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  async (req, res) => {
    try {
      const { username, password, role, full_name } = req.body;
      const rawPassword = password || "Temp@12345";
      const hashedPassword = await bcrypt.hash(rawPassword, 12);

      const [result] = await db.query(
        `INSERT INTO users (username, password, role, full_name) VALUES (?, ?, ?, ?)`,
        [
          clean(username),
          hashedPassword,
          clean(role) || "helper",
          clean(full_name),
        ],
      );

      await recordLog(
        req.user.username,
        "CREATE_USER",
        `Membuat akun user baru ${username} (${role})`,
      );
      res.json({ message: "Akun User Berhasil Dibuat!", id: result.insertId });
    } catch (err) {
      sendServerError(res, err, "POST /api/users");
    }
  },
);

app.put(
  "/api/users/:id",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  async (req, res) => {
    try {
      const userId = req.params.id;
      const { username, password, role, full_name } = req.body;

      let query = `UPDATE users SET username = ?, role = ?, full_name = ?`;
      let params = [clean(username), clean(role), clean(full_name)];

      if (password && password.trim() !== "") {
        const hashedPassword = await bcrypt.hash(password.trim(), 12);
        query += `, password = ?`;
        params.push(hashedPassword);
      }

      query += ` WHERE id = ?`;
      params.push(userId);

      await db.query(query, params);
      await recordLog(
        req.user.username,
        "UPDATE_USER",
        `Memperbarui data akun ID #${userId}`,
      );
      res.json({ message: "Data akun berhasil diperbarui!" });
    } catch (err) {
      sendServerError(res, err, "PUT /api/users/:id");
    }
  },
);

app.delete(
  "/api/users/:id",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  async (req, res) => {
    try {
      await db.query(`DELETE FROM users WHERE id = ?`, [req.params.id]);
      await recordLog(
        req.user.username,
        "DELETE_USER",
        `Menghapus akun ID #${req.params.id}`,
      );
      res.json({ message: "Akun berhasil dihapus!" });
    } catch (err) {
      sendServerError(res, err, "DELETE /api/users/:id");
    }
  },
);

// ── Verify Token Endpoint ───────────────────────────────────────────
app.get("/api/verify-token", authenticateToken, (req, res) => {
  res.json({ valid: true, user: req.user });
});

// =========================================================================
// API TRACKING KARTON (GARMENT HUB V6)
// =========================================================================

// 1. Catat Karton Masuk (Update PO Global + Update po_colors Spesifik)
app.post("/api/cartons/in", authenticateToken, async (req, res) => {
  const { po_id, color_id, quantity, notes } = req.body;
  const recorded_by = req.user.id;
  const qty = parseInt(quantity, 10);

  if (!po_id || !qty || qty <= 0) {
    return res
      .status(400)
      .json({ error: "PO dan jumlah karton (> 0) wajib diisi" });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // 0. Validasi: pastikan color_id (jika dikirim) benar-benar milik po_id
    let colorCode = null;
    if (color_id) {
      const [colorRows] = await conn.query(
        "SELECT id, color_code FROM po_colors WHERE id = ? AND po_id = ? FOR UPDATE",
        [color_id, po_id],
      );
      if (colorRows.length === 0) {
        await conn.rollback();
        return res.status(400).json({
          error: "Warna (color) yang dipilih tidak milik PO ini. Periksa kembali.",
        });
      }
      colorCode = colorRows[0].color_code;
    }

    // 1. Update total qty_in di tabel purchase_orders
    await conn.query(
      "UPDATE purchase_orders SET qty_in = qty_in + ? WHERE id = ?",
      [qty, po_id],
    );

    // 2. Update carton_qty di tabel po_colors secara spesifik jika color_id dikirim
    if (color_id) {
      await conn.query(
        "UPDATE po_colors SET carton_qty = carton_qty + ? WHERE id = ?",
        [qty, color_id],
      );
    }

    // 3. Rekam jejak di carton_movements
    await conn.query(
      "INSERT INTO carton_movements (po_id, type, quantity, reason, notes, recorded_by, color_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        po_id,
        "IN",
        qty,
        "Karton Masuk",
        notes || "",
        recorded_by || null,
        color_id || null,
      ],
    );

    await conn.commit();

    await recordLog(
      req.user.username,
      "CARTON_IN",
      `Mencatat ${qty} karton masuk untuk PO ID #${po_id}${color_id ? ` (Color ID #${color_id})` : ""}`,
    );

    res.json({
      success: true,
      message: `${qty} karton masuk ${colorCode ? `(COL ${colorCode}) ` : ""}berhasil dicatat.`,
    });
  } catch (err) {
    await conn.rollback().catch(() => {});
    console.error("Error carton in:", err);
    res
      .status(500)
      .json({ error: "Gagal mencatat karton masuk. Data tidak tersimpan." });
  } finally {
    conn.release();
  }
});

// 2. Catat Karton Keluar (Gudang PA4 -> Finishing PA3, bukan shipment)
app.post("/api/cartons/out", authenticateToken, async (req, res) => {
  const { po_id, color_id, quantity, reason, notes } = req.body;
  const recorded_by = req.user.id;
  const qty = parseInt(quantity, 10);

  if (!po_id || !qty || qty <= 0) {
    return res
      .status(400)
      .json({ error: "PO dan jumlah karton (> 0) wajib diisi" });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // 0. Validasi: color_id (jika dikirim) harus milik po_id, dan stok fisiknya cukup
    let colorCode = null;
    if (color_id) {
      const [colorRows] = await conn.query(
        "SELECT id, color_code, carton_qty FROM po_colors WHERE id = ? AND po_id = ? FOR UPDATE",
        [color_id, po_id],
      );
      if (colorRows.length === 0) {
        await conn.rollback();
        return res.status(400).json({
          error: "Warna (color) yang dipilih tidak milik PO ini. Periksa kembali.",
        });
      }
      const fisik = Number(colorRows[0].carton_qty) || 0;
      if (fisik < qty) {
        await conn.rollback();
        return res.status(400).json({
          error: `Fisik warna ${colorRows[0].color_code} hanya ${fisik} karton, tidak cukup untuk keluar ${qty} karton.`,
        });
      }
      colorCode = colorRows[0].color_code;
    }

    // 1. Update total qty_out di tabel purchase_orders
    await conn.query(
      "UPDATE purchase_orders SET qty_out = qty_out + ? WHERE id = ?",
      [qty, po_id],
    );

    // 2. Kurangi carton_qty di tabel po_colors secara spesifik jika color_id dikirim
    if (color_id) {
      await conn.query(
        "UPDATE po_colors SET carton_qty = GREATEST(0, carton_qty - ?) WHERE id = ?",
        [qty, color_id],
      );
    }

    // 3. Rekam jejak di carton_movements
    await conn.query(
      "INSERT INTO carton_movements (po_id, type, quantity, reason, notes, recorded_by, color_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        po_id,
        "OUT",
        qty,
        reason || "Kirim ke Finishing (PA3)",
        notes || "",
        recorded_by || null,
        color_id || null,
      ],
    );

    await conn.commit();

    await recordLog(
      req.user.username,
      "CARTON_OUT",
      `Mencatat ${qty} karton keluar ke Finishing PA3 untuk PO ID #${po_id}${color_id ? ` (Color ID #${color_id})` : ""}`,
    );

    res.json({
      success: true,
      message: `${qty} karton keluar ${colorCode ? `(COL ${colorCode}) ` : ""}berhasil dicatat.`,
    });
  } catch (err) {
    await conn.rollback().catch(() => {});
    console.error("Error carton out:", err);
    res
      .status(500)
      .json({ error: "Gagal mencatat karton keluar. Data tidak tersimpan." });
  } finally {
    conn.release();
  }
});

// 3. Ambil Riwayat Pergerakan Karton (Timeline)
app.get("/api/po/:id/movements", authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await db.query(
      `SELECT c.*, u.username as recorded_by_name, pc.color_code
             FROM carton_movements c
             LEFT JOIN users u ON c.recorded_by = u.id
             LEFT JOIN po_colors pc ON pc.id = c.color_id
             WHERE c.po_id = ?
             ORDER BY c.id DESC`,
      [id],
    );
    res.json(rows);
  } catch (err) {
    console.error("Error fetching movements:", err);
    res.status(500).json({ error: "Gagal mengambil riwayat karton" });
  }
});

// ── Helper: menerapkan / membatalkan efek sebuah mutasi karton ──────
// direction = +1 -> efek diterapkan, -1 -> efek dibalik (dikoreksi/dibatalkan)
async function applyMovementEffect(conn, mv, direction, qty) {
  const delta = Number(qty) * direction;
  if (!delta) return;

  const isTransferCorrection =
    mv.reason === "Koreksi Pindah PO" || mv.reason === "Koreksi Pindah Warna";
  // Pindah warna dalam PO yang sama tidak mengubah qty_in PO (net zero),
  // jadi koreksi/void hanya boleh menyentuh stok fisik warna.
  const isSamePoCorrection = mv.reason === "Koreksi Pindah Warna";

  if (isSamePoCorrection) {
    if (mv.color_id) {
      await conn.query(
        mv.type === "OUT"
          ? "UPDATE po_colors SET carton_qty = GREATEST(0, carton_qty - ?) WHERE id = ?"
          : "UPDATE po_colors SET carton_qty = GREATEST(0, carton_qty + ?) WHERE id = ?",
        [delta, mv.color_id],
      );
    }
  } else if (isTransferCorrection && mv.type === "OUT") {
    // Leg OUT pada koreksi pindah PO mengurangi qty_in PO asal
    // (bukan qty_out), jadi pembatalannya mengembalikan qty_in.
    await conn.query(
      "UPDATE purchase_orders SET qty_in = GREATEST(0, qty_in - ?) WHERE id = ?",
      [delta, mv.po_id],
    );
    if (mv.color_id) {
      await conn.query(
        "UPDATE po_colors SET carton_qty = GREATEST(0, carton_qty - ?) WHERE id = ?",
        [delta, mv.color_id],
      );
    }
  } else if (isTransferCorrection && mv.type === "IN") {
    // Leg IN koreksi pindah PO menambah qty_in PO tujuan.
    await conn.query(
      "UPDATE purchase_orders SET qty_in = GREATEST(0, qty_in + ?) WHERE id = ?",
      [delta, mv.po_id],
    );
    if (mv.color_id) {
      await conn.query(
        "UPDATE po_colors SET carton_qty = GREATEST(0, carton_qty + ?) WHERE id = ?",
        [delta, mv.color_id],
      );
    }
  } else if (mv.type === "IN") {
    await conn.query(
      "UPDATE purchase_orders SET qty_in = GREATEST(0, qty_in + ?) WHERE id = ?",
      [delta, mv.po_id],
    );
    if (mv.color_id) {
      await conn.query(
        "UPDATE po_colors SET carton_qty = GREATEST(0, carton_qty + ?) WHERE id = ?",
        [delta, mv.color_id],
      );
    }
  } else {
    await conn.query(
      "UPDATE purchase_orders SET qty_out = GREATEST(0, qty_out + ?) WHERE id = ?",
      [delta, mv.po_id],
    );
    if (mv.color_id) {
      await conn.query(
        "UPDATE po_colors SET carton_qty = GREATEST(0, carton_qty - ?) WHERE id = ?",
        [delta, mv.color_id],
      );
    }
  }
}

// 4B. Pindahkan Karton Salah PO ke PO/Warna yang Benar (Admin Only)
// Kasus: dalam satu rak ada 1-2 karton milik PO lain yang salah tercatat.
app.post(
  "/api/cartons/transfer",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  async (req, res) => {
    const {
      from_color_id,
      to_color_id,
      quantity,
      notes,
      rack_location,
    } = req.body || {};
    const qty = parseInt(quantity, 10);

    if (!from_color_id || !to_color_id) {
      return res
        .status(400)
        .json({ error: "Warna asal dan warna tujuan wajib dipilih." });
    }
    if (String(from_color_id) === String(to_color_id)) {
      return res
        .status(400)
        .json({ error: "Warna asal dan tujuan tidak boleh sama." });
    }
    if (!qty || qty <= 0) {
      return res.status(400).json({ error: "Qty pindah harus lebih dari 0." });
    }

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const [colorRows] = await conn.query(
        `SELECT pc.id, pc.po_id, pc.color_code, pc.carton_qty, pc.rack_location,
                po.po_number
         FROM po_colors pc
         INNER JOIN purchase_orders po ON po.id = pc.po_id
         WHERE pc.id IN (?, ?) FOR UPDATE`,
        [from_color_id, to_color_id],
      );

      const fromColor = colorRows.find(
        (c) => String(c.id) === String(from_color_id),
      );
      const toColor = colorRows.find((c) => String(c.id) === String(to_color_id));

      if (!fromColor || !toColor) {
        await conn.rollback();
        return res.status(404).json({ error: "Data warna tidak ditemukan." });
      }
      if (Number(fromColor.carton_qty) < qty) {
        await conn.rollback();
        return res.status(400).json({
          error: `Fisik warna ${fromColor.color_code} hanya ${fromColor.carton_qty} karton, tidak cukup untuk dipindah ${qty}.`,
        });
      }

      // 1. Kurangi fisik warna asal, tambah ke warna tujuan
      await conn.query(
        "UPDATE po_colors SET carton_qty = GREATEST(0, carton_qty - ?) WHERE id = ?",
        [qty, fromColor.id],
      );
      await conn.query(
        "UPDATE po_colors SET carton_qty = carton_qty + ? WHERE id = ?",
        [qty, toColor.id],
      );

      // 2. Sinkronkan akumulasi karton masuk PO asal & tujuan.
      // Kalau asal dan tujuan PO-nya sama (salah grouping warna), qty_in PO
      // tidak berubah — lewati supaya GREATEST() tidak memotong lalu menambah.
      if (String(fromColor.po_id) !== String(toColor.po_id)) {
        await conn.query(
          "UPDATE purchase_orders SET qty_in = GREATEST(0, qty_in - ?) WHERE id = ?",
          [qty, fromColor.po_id],
        );
        await conn.query(
          "UPDATE purchase_orders SET qty_in = qty_in + ? WHERE id = ?",
          [qty, toColor.po_id],
        );
      }

      // 3. Kalau warna tujuan belum punya rak, isi dari rak asal / input manual
      const rack = clean(rack_location) || fromColor.rack_location || "";
      if (rack && !toColor.rack_location) {
        await conn.query("UPDATE po_colors SET rack_location = ? WHERE id = ?", [
          rack,
          toColor.id,
        ]);
      }

      // 4. Catat mutasi keluar di PO asal & masuk di PO tujuan
      const isSamePO = String(fromColor.po_id) === String(toColor.po_id);
      const movementReason = isSamePO
        ? "Koreksi Pindah Warna"
        : "Koreksi Pindah PO";
      const noteText =
        clean(notes) ||
        (isSamePO
          ? `Pindah karton salah warna: ${fromColor.po_number} (COL ${fromColor.color_code}) -> COL ${toColor.color_code}`
          : `Pindah karton salah PO: ${fromColor.po_number} (COL ${fromColor.color_code}) -> ${toColor.po_number} (COL ${toColor.color_code})`);

      await conn.query(
        "INSERT INTO carton_movements (po_id, type, quantity, reason, notes, recorded_by, color_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [
          fromColor.po_id,
          "OUT",
          qty,
          movementReason,
          noteText,
          req.user.id || null,
          fromColor.id,
        ],
      );
      await conn.query(
        "INSERT INTO carton_movements (po_id, type, quantity, reason, notes, recorded_by, color_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [
          toColor.po_id,
          "IN",
          qty,
          movementReason,
          noteText,
          req.user.id || null,
          toColor.id,
        ],
      );

      await conn.commit();

      await recordLog(
        req.user.username,
        "CARTON_TRANSFER",
        isSamePO
          ? `Pindah ${qty} karton salah warna di ${fromColor.po_number}: COL ${fromColor.color_code} -> COL ${toColor.color_code}`
          : `Pindah ${qty} karton dari ${fromColor.po_number} COL ${fromColor.color_code} ke ${toColor.po_number} COL ${toColor.color_code}`,
      );

      res.json({
        success: true,
        message: isSamePO
          ? `${qty} karton dipindahkan ke warna COL ${toColor.color_code} pada PO ${fromColor.po_number} yang sama.`
          : `${qty} karton dipindahkan dari ${fromColor.po_number} (COL ${fromColor.color_code}) ke ${toColor.po_number} (COL ${toColor.color_code}).`,
      });
    } catch (err) {
      await conn.rollback().catch(() => {});
      sendServerError(res, err, "POST /api/cartons/transfer");
    } finally {
      conn.release();
    }
  },
);

// 4. Koreksi Qty / Keterangan Mutasi Karton (Admin Only)
app.put(
  "/api/cartons/:id",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  async (req, res) => {
    const movementId = req.params.id;
    const { quantity, reason, notes } = req.body;
    const newQty = parseInt(quantity, 10);

    if (!newQty || newQty <= 0) {
      return res
        .status(400)
        .json({ error: "Qty koreksi harus lebih dari 0 karton." });
    }

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const [rows] = await conn.query(
        "SELECT * FROM carton_movements WHERE id = ? FOR UPDATE",
        [movementId],
      );
      if (rows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ error: "Catatan karton tidak ditemukan." });
      }
      const mv = rows[0];
      if (mv.voided_at) {
        await conn.rollback();
        return res
          .status(400)
          .json({ error: "Catatan ini sudah dibatalkan, tidak bisa dikoreksi." });
      }

      const diff = newQty - Number(mv.quantity);
      if (diff !== 0) {
        await applyMovementEffect(conn, mv, 1, diff);
      }

      await conn.query(
        "UPDATE carton_movements SET quantity = ?, reason = ?, notes = ? WHERE id = ?",
        [
          newQty,
          clean(reason) || mv.reason,
          notes !== undefined ? notes : mv.notes,
          movementId,
        ],
      );

      await conn.commit();

      await recordLog(
        req.user.username,
        "CARTON_CORRECT",
        `Koreksi mutasi karton #${movementId} (${mv.type}) PO ID #${mv.po_id}: ${mv.quantity} -> ${newQty} karton`,
      );

      res.json({
        success: true,
        message:
          `Catatan karton dikoreksi: ${mv.quantity} menjadi ${newQty} karton.` +
          (mv.color_id
            ? ""
            : " Catatan ini tidak memiliki data warna, sesuaikan Fisik Rak lewat tombol Set Rak."),
      });
    } catch (err) {
      await conn.rollback().catch(() => {});
      sendServerError(res, err, "PUT /api/cartons/:id");
    } finally {
      conn.release();
    }
  },
);

// 5. Batalkan (Void) Mutasi Karton yang Salah Input (Admin Only)
app.post(
  "/api/cartons/:id/void",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  async (req, res) => {
    const movementId = req.params.id;
    const voidReason =
      clean(req.body && req.body.reason) || "Salah input, dibatalkan Admin";

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const [rows] = await conn.query(
        "SELECT * FROM carton_movements WHERE id = ? FOR UPDATE",
        [movementId],
      );
      if (rows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ error: "Catatan karton tidak ditemukan." });
      }
      const mv = rows[0];
      if (mv.voided_at) {
        await conn.rollback();
        return res
          .status(400)
          .json({ error: "Catatan karton ini sudah dibatalkan sebelumnya." });
      }

      // Balikkan efek mutasi terhadap stok fisik & akumulasi PO
      await applyMovementEffect(conn, mv, -1, mv.quantity);

      await conn.query(
        "UPDATE carton_movements SET voided_at = NOW(), voided_by = ?, void_reason = ? WHERE id = ?",
        [req.user.username, voidReason, movementId],
      );

      await conn.commit();

      await recordLog(
        req.user.username,
        "CARTON_VOID",
        `Membatalkan mutasi karton #${movementId} (${mv.type} ${mv.quantity} ktn) PO ID #${mv.po_id}. Alasan: ${voidReason}`,
      );

      res.json({
        success: true,
        message:
          `Catatan ${mv.type} sebanyak ${mv.quantity} karton dibatalkan dan stok sistem dikembalikan.` +
          (mv.color_id
            ? ""
            : " Catatan ini tidak memiliki data warna, sesuaikan Fisik Rak lewat tombol Set Rak."),
      });
    } catch (err) {
      await conn.rollback().catch(() => {});
      sendServerError(res, err, "POST /api/cartons/:id/void");
    } finally {
      conn.release();
    }
  },
);

// 6. Buku Mutasi Karton (untuk laporan PDF / audit fisik vs sistem)
app.get("/api/cartons/ledger", authenticateToken, async (req, res) => {
  const { from, to, po_id } = req.query;
  const where = [];
  const params = [];

  if (from) {
    where.push("DATE(c.recorded_at) >= ?");
    params.push(from);
  }
  if (to) {
    where.push("DATE(c.recorded_at) <= ?");
    params.push(to);
  }
  if (po_id) {
    where.push("c.po_id = ?");
    params.push(po_id);
  }

  try {
    const [rows] = await db.query(
      `SELECT c.id, c.po_id, c.type, c.quantity, c.reason, c.notes,
              c.recorded_at, c.voided_at, c.void_reason,
              u.username AS recorded_by_name,
              pc.color_code,
              po.po_number, po.buyer, po.style_code
       FROM carton_movements c
       LEFT JOIN users u ON c.recorded_by = u.id
       LEFT JOIN po_colors pc ON pc.id = c.color_id
       LEFT JOIN purchase_orders po ON po.id = c.po_id
       ${where.length ? "WHERE " + where.join(" AND ") : ""}
       ORDER BY c.recorded_at DESC, c.id DESC`,
      params,
    );
    res.json(rows);
  } catch (err) {
    sendServerError(res, err, "GET /api/cartons/ledger");
  }
});

// =========================================================================
// API VERIFIKASI QTY TARGET (Helper -> Admin -> Helper)
// =========================================================================

app.get("/api/qty-verifications", authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT q.*,
              po.po_number,
              po.buyer,
              po.style_code,
              po.status AS po_status,
              po.ex_fty_date,
              po.revised_ex_fty_date
       FROM qty_verification_requests q
       INNER JOIN purchase_orders po ON po.id = q.po_id
       WHERE q.status IN ('pending_admin', 'updated_by_admin')
       ORDER BY FIELD(q.status, 'pending_admin', 'updated_by_admin'), q.created_at DESC`,
    );
    res.json(rows);
  } catch (err) {
    sendServerError(res, err, "GET /api/qty-verifications");
  }
});

app.post("/api/qty-verifications", authenticateToken, async (req, res) => {
  try {
    const { po_id, color_id, note } = req.body;
    if (!po_id) {
      return res.status(400).json({ error: "po_id wajib diisi." });
    }

    const [poRows] = await db.query(
      "SELECT id, po_number FROM purchase_orders WHERE id = ?",
      [po_id],
    );
    if (poRows.length === 0) {
      return res.status(404).json({ error: "PO tidak ditemukan." });
    }
    const po = poRows[0];

    let colorCode = null;
    let targetBefore = 0;
    let physicalSnap = 0;

    if (color_id) {
      const [colRows] = await db.query(
        "SELECT id, color_code, total_qty, carton_qty FROM po_colors WHERE id = ? AND po_id = ?",
        [color_id, po_id],
      );
      if (colRows.length > 0) {
        colorCode = colRows[0].color_code;
        targetBefore = Number(colRows[0].total_qty) || 0;
        physicalSnap = Number(colRows[0].carton_qty) || 0;
      }
    } else {
      const [sumRows] = await db.query(
        "SELECT COALESCE(SUM(total_qty), 0) AS target_sum, COALESCE(SUM(carton_qty), 0) AS phys_sum FROM po_colors WHERE po_id = ?",
        [po_id],
      );
      targetBefore = Number(sumRows[0]?.target_sum) || 0;
      physicalSnap = Number(sumRows[0]?.phys_sum) || 0;
    }

    const actorName = req.user.full_name || req.user.username;
    const cleanNote =
      clean(note) || "Mohon verifikasi qty target final untuk PO ini";

    // Cegah duplikat pending untuk PO & warna yang sama
    const [existingPending] = await db.query(
      `SELECT id FROM qty_verification_requests
       WHERE po_id = ? AND COALESCE(color_code, '') = COALESCE(?, '') AND status = 'pending_admin'
       LIMIT 1`,
      [po_id, colorCode],
    );

    if (existingPending.length > 0) {
      await db.query(
        `UPDATE qty_verification_requests
         SET request_note = ?, physical_qty_snapshot = ?, target_qty_before = ?, requested_by = ?, created_at = NOW()
         WHERE id = ?`,
        [cleanNote, physicalSnap, targetBefore, actorName, existingPending[0].id],
      );
      await recordLog(
        req.user.username,
        "REQUEST_QTY_VERIFY",
        `Memperbarui permintaan verifikasi qty PO #${po.po_number}${colorCode ? ` (Col ${colorCode})` : ""}`,
      );
      return res.json({
        id: existingPending[0].id,
        message: "Permintaan verifikasi qty sudah diperbarui untuk Admin.",
      });
    }

    const [insertRes] = await db.query(
      `INSERT INTO qty_verification_requests
       (po_id, color_id, color_code, status, requested_by, request_note, physical_qty_snapshot, target_qty_before)
       VALUES (?, ?, ?, 'pending_admin', ?, ?, ?, ?)`,
      [
        po_id,
        color_id || null,
        colorCode,
        actorName,
        cleanNote,
        physicalSnap,
        targetBefore,
      ],
    );

    await recordLog(
      req.user.username,
      "REQUEST_QTY_VERIFY",
      `Minta verifikasi qty PO #${po.po_number}${colorCode ? ` (Col ${colorCode})` : ""} — Target: ${targetBefore}, Fisik: ${physicalSnap}`,
    );

    res.json({
      id: insertRes.insertId,
      message: `Permintaan verifikasi qty PO ${po.po_number} berhasil dikirim ke Admin.`,
    });
  } catch (err) {
    sendServerError(res, err, "POST /api/qty-verifications");
  }
});

app.put(
  "/api/qty-verifications/:id/resolve",
  authenticateToken,
  authorizeRole("Admin", "admin"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { resolution_note, target_qty_after } = req.body || {};

      const [rows] = await db.query(
        `SELECT q.*, po.po_number FROM qty_verification_requests q
         INNER JOIN purchase_orders po ON po.id = q.po_id
         WHERE q.id = ?`,
        [id],
      );
      if (rows.length === 0) {
        return res.status(404).json({ error: "Permintaan tidak ditemukan." });
      }
      const reqRow = rows[0];
      const actorName = req.user.full_name || req.user.username;

      await db.query(
        `UPDATE qty_verification_requests
         SET status = 'updated_by_admin',
             target_qty_after = COALESCE(?, target_qty_before),
             resolved_by = ?,
             resolution_note = ?,
             resolved_at = NOW()
         WHERE id = ?`,
        [
          target_qty_after !== undefined ? Number(target_qty_after) : null,
          actorName,
          clean(resolution_note) || "Qty target sudah diverifikasi Admin",
          id,
        ],
      );

      await recordLog(
        req.user.username,
        "RESOLVE_QTY_VERIFY",
        `Verifikasi qty PO #${reqRow.po_number}${reqRow.color_code ? ` (Col ${reqRow.color_code})` : ""} selesai ditinjau Admin`,
      );

      res.json({
        message: "Verifikasi qty selesai dan diteruskan ke Helper untuk konfirmasi.",
      });
    } catch (err) {
      sendServerError(res, err, "PUT /api/qty-verifications/:id/resolve");
    }
  },
);

app.put(
  "/api/qty-verifications/:id/acknowledge",
  authenticateToken,
  async (req, res) => {
    try {
      const { id } = req.params;
      const [rows] = await db.query(
        `SELECT q.*, po.po_number FROM qty_verification_requests q
         INNER JOIN purchase_orders po ON po.id = q.po_id
         WHERE q.id = ?`,
        [id],
      );
      if (rows.length === 0) {
        return res.status(404).json({ error: "Notifikasi tidak ditemukan." });
      }
      const reqRow = rows[0];
      const actorName = req.user.full_name || req.user.username;

      await db.query(
        `UPDATE qty_verification_requests
         SET status = 'acknowledged',
             acknowledged_by = ?,
             acknowledged_at = NOW()
         WHERE id = ?`,
        [actorName, id],
      );

      await recordLog(
        req.user.username,
        "ACK_QTY_VERIFY",
        `Helper mengkonfirmasi perubahan qty PO #${reqRow.po_number}${reqRow.color_code ? ` (Col ${reqRow.color_code})` : ""}`,
      );

      res.json({ message: "Perubahan qty telah dikonfirmasi sudah dicek." });
    } catch (err) {
      sendServerError(res, err, "PUT /api/qty-verifications/:id/acknowledge");
    }
  },
);

// ── SPA Fallback ────────────────────────────────────────────────────
app.get(/(.*)/, (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ── Start Server ────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server berjalan aman di http://localhost:${PORT}`);
});
