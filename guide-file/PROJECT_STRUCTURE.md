# Panduan Struktur & Arsitektur Proyek `garment-hub` (Mon-FG v2.0.0)

Dokumen ini merupakan referensi teknis untuk developer dan AI/coding tools agar cepat memahami struktur folder, arsitektur berlapis, skema database & migration, endpoint API, alur bisnis, pengujian, serta konvensi teknis proyek **Garment Hub (Mon-FG)**.

> Dokumen terkait:
> - [README.md](README.md) — Ringkasan arsitektur, setup lokal, dan perintah npm
> - [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) — Panduan deployment Netlify + Railway
> - [REFACTOR_NOTES.md](REFACTOR_NOTES.md) — Catatan refactor v1 → v2.0.0 & perbaikan cacat

---

## 1. Ringkasan Proyek & Tech Stack

**Mon-FG (`garment-hub`)** adalah aplikasi web **Warehouse Management System (WMS) & Monitoring Purchase Order (PO)** untuk gudang garmen (Gudang PA3/PA4, PT. Ungaran Sari Garment).

- **Backend**: Node.js (`>=20`) + Express (`express@^5.2.1`) dengan arsitektur berlapis di `src/` (di-wrap oleh root `server.js` untuk kompatibilitas).
- **Database**: MySQL / MariaDB menggunakan `mysql2` (`pool.promise()`) + migration berversi (`src/db/migrate.js`).
- **Keamanan & Middleware**:
  - `jsonwebtoken` (JWT Bearer Token, default expiry `8h`, `JWT_SECRET` wajib min. 32 karakter saat `NODE_ENV=production`)
  - `bcryptjs` (hash password cost `12`)
  - `helmet` (Content Security Policy + security headers)
  - `cors` (whitelist via `ALLOWED_ORIGINS`)
  - `express-rate-limit` (`/api/login`: maks 10 req / 15 menit; `/api`: maks 300 req / 15 menit)
- **Frontend**: **No-Build SPA** (tanpa Vite/Webpack/Babel) di `public/`:
  - **Vue 3** (`vue@3.4.21` global build via CDN) dengan Composition API (`setup()`)
  - **Native ES Modules** (`<script type="module" src="./js/app.js">`) — komponen ditulis sebagai objek JS (`export default { ... }`)
  - **Tailwind CSS** (CDN `cdn.tailwindcss.com`) + stylesheet kustom `public/css/theme.css`
  - **SheetJS** (`xlsx@0.18.5` via CDN) untuk import/export file Excel (`.xlsx`)
- **Testing**: Built-in Node test runner (`node --test`) untuk unit test & integration test di `tests/`.
- **Deployment**:
  - **Netlify** (`netlify.toml`): menyajikan folder `public/` secara statis dan me-rewrite `/api/*` ke backend Railway (frontend memanggil API same-origin `/api/...`).
  - **Railway** (`railway.json`): menjalankan `npm run db:migrate` (pre-deploy), `npm start` (`node src/server.js`), dan health check `/api/health`.

---

## 2. Struktur Direktori & File

```text
garment-hub/
├── .env                         # Konfigurasi environment aktif (jangan di-commit)
├── .env.example                 # Template variabel environment produksi
├── .gitignore                   # Mengabaikan node_modules, .env*, log, ecosystem.config.js
├── DEPLOYMENT_GUIDE.md          # Panduan deploy Netlify + Railway + migration
├── ecosystem.config.js          # Konfigurasi PM2 opsional (script: ./src/server.js)
├── netlify.toml                 # Config Netlify (publish public/, rewrite /api/*, CSP headers)
├── package.json                 # v2.0.0, scripts: start, dev, db:migrate, db:seed, db:setup, test
├── package-lock.json            # Lockfile npm
├── PROJECT_STRUCTURE.md         # Dokumen panduan struktur proyek ini
├── railway.json                 # Config Railway (preDeployCommand, startCommand, healthcheckPath)
├── README.md                    # Dokumentasi utama proyek
├── REFACTOR_NOTES.md            # Detail perubahan & bugfix refactor v2.0.0
├── server.js                    # Compatibility wrapper -> memanggil src/server.js
├── src/                         # Backend Express berlapis
│   ├── app.js                   # Factory createApp() (middleware, CSP, CORS, /api/health, routes, SPA fallback, errorHandler)
│   ├── server.js                # Startup server, koneksi DB, seed awal, graceful shutdown (SIGINT/SIGTERM)
│   ├── config/
│   │   └── env.js               # Parsing & validasi environment variables
│   ├── constants/
│   │   └── statuses.js          # PO_STATUSES & STATUS_SET resmi
│   ├── controllers/             # HTTP boundary (parse req, panggil service, kirim res)
│   │   ├── audit.controller.js
│   │   ├── auth.controller.js
│   │   ├── buyer.controller.js
│   │   ├── carton.controller.js
│   │   ├── purchaseOrder.controller.js
│   │   ├── qtyVerification.controller.js
│   │   ├── system.controller.js # Health check handler (/api/health)
│   │   └── user.controller.js
│   ├── db/
│   │   ├── pool.js              # MySQL connection pool, testConnection(), closePool()
│   │   ├── migrate.js           # Migration runner berversi (GET_LOCK + SHA-256 checksum)
│   │   ├── seed.js              # Runner seed akun awal
│   │   ├── migrations/
│   │   │   ├── 001_baseline.sql           # Skema baseline (CREATE TABLE IF NOT EXISTS)
│   │   │   └── 002_legacy_schema_repair.js# Perbaikan/normalisasi kolom & tabel dari DB v1
│   │   └── seeds/
│   │       └── defaultAccounts.js         # Seed akun admin & helper jika tabel users kosong
│   ├── errors/
│   │   └── HttpError.js         # Class error HTTP terstandar (badRequest, unauthorized, forbidden, notFound, dll.)
│   ├── middleware/
│   │   ├── auth.js              # authenticateToken (401) & authorizeRole (403)
│   │   ├── errorHandler.js      # notFoundApi (404 JSON) & errorHandler terpusat (JSON)
│   │   └── rateLimit.js         # loginLimiter & generalApiLimiter
│   ├── repositories/            # Query SQL & akses tabel
│   │   ├── auditRepository.js
│   │   ├── buyerRepository.js
│   │   ├── cartonRepository.js
│   │   ├── purchaseOrderRepository.js
│   │   ├── qtyVerificationRepository.js
│   │   └── userRepository.js
│   ├── routes/                  # Definisi endpoint & middleware auth/role
│   │   ├── index.js             # Menggabungkan semua router di bawah /api
│   │   ├── audit.routes.js
│   │   ├── auth.routes.js
│   │   ├── buyers.routes.js
│   │   ├── cartons.routes.js
│   │   ├── purchaseOrders.routes.js
│   │   ├── qtyVerifications.routes.js
│   │   └── users.routes.js
│   ├── services/                # Business logic, transaksi DB, audit logging
│   │   ├── audit.service.js
│   │   ├── auth.service.js
│   │   ├── buyer.service.js
│   │   ├── carton.service.js
│   │   ├── purchaseOrder.service.js
│   │   ├── qtyVerification.service.js
│   │   └── user.service.js
│   ├── utils/
│   │   └── helpers.js           # Helper umum (clean, formatDt, dll.)
│   └── validators/              # Validasi & normalisasi payload request
│       ├── auth.validator.js
│       ├── buyer.validator.js
│       ├── carton.validator.js
│       ├── common.js
│       ├── purchaseOrder.validator.js
│       ├── qtyVerification.validator.js
│       └── user.validator.js
├── public/                      # Frontend Static & SPA (di-publish oleh Netlify)
│   ├── index.html               # Shell utama SPA (#app), CDN libs, registrasi komponen & modals
│   ├── login.html               # Halaman login standalone (vanilla JS, same-origin /api/login)
│   ├── asset/                   # Asset gambar & logo
│   │   ├── logo-pt-ungaran-sari-garment.png
│   │   ├── mon-fg-icon.webp
│   │   └── mon-fg-logo.webp
│   ├── css/
│   │   └── theme.css            # Design tokens, dark/light theme, layout rail/grid, print styles
│   └── js/
│       ├── api.js               # Client API same-origin (API_BASE_URL = "", logout hanya pada 401)
│       ├── app.js               # Root Vue app, state global, filtering, sub-tab, export XLSX, print PDF
│       ├── constants.js         # DEFAULT_BUYERS & STATUS_OPTIONS
│       ├── utils.js             # Format tanggal, logika urgent/kritikal, badge CSS buyer & status
│       └── components/          # Komponen UI utama (ES Modules)
│           ├── AdminForm.js            # Form input PO baru + multi-warna (di sidebar Admin)
│           ├── CriticalPanel.js        # Panel samping PO kritikal/urgent (desktop)
│           ├── FilterToolbar.js        # Search bar + filter buyer, status, rentang tanggal shipment
│           ├── HeaderBar.js            # Navbar atas, tab switcher Admin/Helper, theme toggle, menu user/log
│           ├── PoCard.js               # Kartu PO untuk workspace Helper
│           ├── PoTable.js              # Tabel master PO Admin (pagination, bulk actions, export/print)
│           ├── QtyVerificationPanel.js # Panel notifikasi antrean verifikasi qty target
│           ├── SkeletonLoader.js       # Skeleton loading untuk daftar PO
│           ├── StatsCards.js           # Kartu KPI dashboard (Total PO, Ready, Critical, Karton, Shipped)
│           └── modals/                 # Komponen modal & drawer (ES Modules)
│               ├── AuditTrailModal.js      # Log 100 aktivitas terakhir (Admin)
│               ├── BulkUploadModal.js      # Import massal PO dari Excel/CSV via SheetJS (Admin)
│               ├── CartonInModal.js        # Input karton masuk per warna + trigger request verifikasi qty
│               ├── CartonOutModal.js       # Input karton keluar ke Finishing PA3 (validasi stok fisik)
│               ├── CartonSummaryModal.js   # Rekap ringkasan karton masuk/keluar per PO
│               ├── CartonTransferModal.js  # Pindah karton salah PO / salah warna (Admin)
│               ├── CriticalModal.js        # Modal daftar PO kritikal untuk viewport mobile/tablet
│               ├── EditModal.js            # Edit detail PO, revisi shipment, inspeksi, & warna (Admin)
│               ├── InspectionModal.js      # Input detail Inspection Internal / External
│               ├── LoginModal.js           # Modal login di dalam SPA jika sesi kosong
│               ├── LogoModal.js            # Kelola URL logo per buyer (Admin)
│               ├── PlacementModal.js       # Set lokasi rak & fisik karton pada po_colors
│               ├── PoDetailDrawer.js       # Drawer detail PO, riwayat karton, koreksi/void mutasi, shipment
│               ├── QtyVerificationModal.js # Modal tinjau/ubah qty target final (Admin) & konfirmasi (Helper)
│               └── UserManagementModal.js  # CRUD akun user admin/helper (Admin)
└── tests/                       # Automated tests (node --test)
    ├── helpers/
    │   └── http.js              # Helper HTTP request in-memory/test server
    ├── unit/
    │   ├── cartonStock.test.js  # Unit test kalkulasi stok karton (in/out/transfer/void)
    │   └── validators.test.js   # Unit test validasi payload PO/karton/verifikasi
    └── integration/
        ├── app.test.js          # Test fondasi Express (health, CSP, 401, CORS JSON, 404 API, SPA fallback)
        ├── database-flow.test.js# Integration test MySQL end-to-end (butuh TEST_DB_NAME berakhiran _test)
        └── migration-legacy.test.js # Test perbaikan schema legacy & idempotency migration
```

---

## 3. Skema Database MySQL (`garment_warehouse`)

Schema dikelola melalui `src/db/migrations/` dan dicatat di tabel `schema_migrations`:

| Tabel | Fungsi Utama | Kolom Kunci & Relasi |
| :--- | :--- | :--- |
| `schema_migrations` | Tracking versi & checksum SHA-256 migration | `id` (PK), `checksum`, `applied_at`, `execution_ms` |
| `users` | Akun pengguna (`admin`, `helper`) | `id` (PK), `username` (UNIQUE), `password` (bcrypt), `role`, `full_name` |
| `buyers` | Master buyer & URL logo | `id` (PK), `buyer_name` (UNIQUE), `logo_url`, `name` |
| `purchase_orders` | Data header Purchase Order | `id` (PK), `buyer`, `po_number`, `style_code`, `ex_fty_date`, `revised_ex_fty_date`, `status`, `qty_in`, `qty_out`, `inspection_internal_by/at`, `inspection_external_by/at`, `shipped_at`, `shipped_by`, `shipment_note`, `buyer_logo` |
| `po_colors` | Breakdown warna, target, fisik rak per PO | `id` (PK), `po_id` (FK → `purchase_orders.id` CASCADE), `color_code`, `total_qty` (target), `carton_qty` (stok fisik di rak), `rack_location`, `helper_name` |
| `carton_movements` | Log mutasi karton masuk/keluar/transfer | `id` (PK), `po_id` (FK → `purchase_orders.id` CASCADE), `type` (`IN`/`OUT`), `quantity`, `reason`, `notes`, `recorded_by` (FK → `users.id` SET NULL), `color_id`, `voided_at`, `voided_by`, `void_reason` |
| `qty_verification_requests` | Antrean verifikasi selisih qty target vs fisik | `id` (PK), `po_id` (FK → `purchase_orders.id` CASCADE), `color_id`, `color_code`, `status` (`pending_admin` / `updated_by_admin` / `acknowledged`), `physical_qty_snapshot`, `target_qty_before`, `target_qty_after` |
| `audit_logs` | Jejak audit semua aksi penting sistem | `id` (PK), `username`, `action`, `details`, `created_at` |

---

## 4. Daftar Endpoint REST API (`src/routes/`)

Seluruh endpoint `/api/*` selain `GET /api/health`, `POST /api/login`, dan `GET /api/buyers` dilindungi middleware `authenticateToken` (mengembalikan `401` bila token hilang/invalid). Endpoint khusus Admin dilindungi `authorizeRole("Admin", "admin")` (mengembalikan `403` bila role tidak sesuai).

### Sistem & Health Check
- `GET /api/health` *(Public)* — Status service & koneksi database (`up`/`down`, HTTP `200`/`503`).

### Autentikasi & Manajemen User
- `POST /api/login` *(Public, rate-limited)* — Login user, mengembalikan `{ token, user }`.
- `GET /api/verify-token` — Validasi token JWT aktif.
- `GET /api/users` *(Admin)* — Daftar user tanpa kolom password.
- `POST /api/users` *(Admin)* — Tambah user baru (hash bcrypt cost 12).
- `PUT /api/users/:id` *(Admin)* — Update user.
- `DELETE /api/users/:id` *(Admin)* — Hapus user.

### Buyer & Audit
- `GET /api/buyers` *(Public)* — Daftar buyer & logo (`name`, `logo`).
- `PUT /api/buyers/logo` *(Admin)* — Upsert `logo_url` buyer.
- `GET /api/logs` *(Admin)* — 100 catatan terakhir dari `audit_logs`.

### Purchase Orders & Dashboard
- `GET /api/data` — Ambil semua PO beserta `colors` (`po_colors`) dan fallback `buyer_logo`.
- `GET /api/stats` — Agregasi KPI dashboard.
- `POST /api/po` *(Admin)* — Buat 1 PO baru + `po_colors` dalam satu transaksi atomik.
- `POST /api/po/bulk` *(Admin)* — Import massal maks 500 PO (transaksi per baris; baris gagal tidak meninggalkan data parsial).
- `PUT /api/po/:id` *(Admin)* — Update PO & `po_colors` dalam transaksi DB sambil mempertahankan `po_colors.id` warna yang tetap ada, serta sinkronisasi `qty_verification_requests`.
- `PUT /api/po/:id/status` — Update status & data inspeksi (validasi status terhadap `STATUS_SET`). **Role Helper** dibatasi hanya boleh mengubah `Ready to Ship` → `Shipped / Exported`.
- `DELETE /api/po/:id` *(Admin)* — Hapus 1 PO (cascade ke tabel anak).
- `POST /api/po/bulk-status` *(Admin)* — Ubah status banyak PO sekaligus dalam transaksi.
- `POST /api/po/bulk-delete` *(Admin)* — Hapus banyak PO sekaligus dalam transaksi.

### Tracking Rak & Karton
- `POST /api/color-placement` — Update `rack_location`, `helper_name`, dan opsional `carton_qty` (`COALESCE(?, carton_qty)` agar stok fisik tidak tertimpa `NULL`).
- `POST /api/cartons/in` — Tambah `purchase_orders.qty_in`, tambah `po_colors.carton_qty`, catat `carton_movements` (`IN`).
- `POST /api/cartons/out` — Tambah `purchase_orders.qty_out`, kurangi `po_colors.carton_qty` (validasi stok fisik cukup), catat `carton_movements` (`OUT`).
- `GET /api/po/:id/movements` — Riwayat mutasi karton untuk 1 PO.
- `POST /api/cartons/transfer` *(Admin)* — Pindahkan karton antar-PO atau antar-warna dalam PO yang sama.
- `PUT /api/cartons/:id` *(Admin)* — Koreksi qty/keterangan mutasi yang belum di-void.
- `POST /api/cartons/:id/void` *(Admin)* — Batalkan (void) mutasi karton salah input & kembalikan stok sistem.
- `GET /api/cartons/ledger` — Buku mutasi karton (filter query opsional: `from`, `to`, `po_id`).

### Verifikasi Qty Target (Helper ↔ Admin)
- `GET /api/qty-verifications` — Ambil daftar verifikasi berstatus `pending_admin` atau `updated_by_admin`.
- `POST /api/qty-verifications` — Helper mengajukan permintaan verifikasi qty target.
- `PUT /api/qty-verifications/:id/resolve` *(Admin)* — Tandai verifikasi telah ditinjau (`updated_by_admin`) dengan `target_qty_after`.
- `PUT /api/qty-verifications/:id/acknowledge` — Helper mengonfirmasi sudah mengecek perubahan qty (`acknowledged`).

---

## 5. Alur Bisnis & Logika Utama

1. **Role & Workspace (`public/js/app.js`)**:
   - Token & profil user disimpan di `localStorage` (`gcwh_token`, `gcwh_user`).
   - **Admin** mengakses tab `admin` (Master PO Table, tambah/edit/hapus PO, bulk upload, user management, logo buyer, audit trail, koreksi/void/transfer karton) dan tab `helper`.
   - **Helper** terkunci di tab `helper` (grid `PoCard`, set rak, catat karton masuk/keluar, ajukan/acknowledge verifikasi qty, dan konfirmasi Done Shipment khusus PO `Ready to Ship`).
2. **Siklus Status & Sub-Tab Admin**:
   - Status resmi (`src/constants/statuses.js`): `Pending`, `Inspection Internal`, `Inspection External`, `Ready to Ship`, `Shipped / Exported`, `Archived`.
   - Tanggal acuan pengiriman: `revised_ex_fty_date || ex_fty_date`.
   - Sub-tab di Admin Console (`public/js/app.js`):
     - `active`: Belum `Shipped`/`Archived` dan tanggal acuan `>= hari ini`.
     - `overdue`: Belum `Shipped`/`Archived` dan tanggal acuan `< hari ini`.
     - `shipped`: Status mengandung `shipped` dengan tanggal konfirmasi (`shipped_at`) **hari ini**.
     - `archive`: Status `Archived` atau `Shipped` sebelum hari ini.
3. **Logika PO Kritikal / Urgent (`public/js/utils.js`)**:
   - PO dianggap kritikal jika belum `Shipped / Exported` / `Archived`, dan sedang `Inspection Internal` / `Inspection External` **atau** selisih tanggal acuan shipment `<= 2 hari`.
4. **Cetak & Export (`public/js/app.js`)**:
   - `exportToExcel()`: Menghasilkan `.xlsx` multi-kolom per warna via SheetJS (`XLSX`), dengan fallback CSV (`;` delimiter, UTF-8 BOM).
   - `printReport()`: Membuka jendela cetak HTML formal ber-kop PT. Ungaran Sari Garment (`A4 landscape`) dengan nomor formulir unik dan kolom tanda tangan.

---

## 6. Perintah Penting & Pengujian

```powershell
# Menjalankan server (atau npm run dev untuk watch mode)
npm start

# Menjalankan migration & seed database
npm run db:setup

# Unit test + app foundation test
npm test

# Integration test MySQL penuh (wajib nama DB berakhiran _test)
$env:TEST_DB_NAME = "garment_warehouse_test"
npm test
```

---

## 7. Konvensi & Catatan Teknis Penting (Untuk Tools Lain)

1. **Frontend Tanpa Bundler**:
   - Semua file di `public/js/` adalah browser ES Modules murni. Setiap `import` relatif **wajib** menyertakan ekstensi `.js` (contoh: `import { getLogs } from "../../api.js";`).
   - Komponen Vue menggunakan template string JS biasa — **jangan** membuat file `.vue`, JSX, atau mengimpor paket npm langsung di frontend.
2. **Same-Origin API di Frontend**:
   - Frontend memanggil `/api/...` secara same-origin (lihat `public/js/api.js`, `public/login.html`, `LoginModal.js`, `UserManagementModal.js`). Di produksi, Netlify me-rewrite `/api/*` ke Railway melalui `netlify.toml`. Jangan menulis URL backend hardcoded di kode JS frontend.
3. **Aturan Migration Forward-Only**:
   - Jangan pernah mengedit file migration di `src/db/migrations/` yang sudah pernah diterapkan (checksum SHA-256 akan menolak deploy). Buat file migration baru (`003_...sql` atau `003_...js`) untuk perubahan schema berikutnya.
4. **Penanganan 401 vs 403 di Frontend**:
   - `authFetch()` di `public/js/api.js` hanya menghapus sesi dan melempar `gcwh-session-expired` pada HTTP `401`, bukan `403` (karena `403` bisa berarti pembatasan role).
