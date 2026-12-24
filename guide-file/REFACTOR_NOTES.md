# REFACTOR NOTES - Garment Hub v2.0.0

Dokumen ini menjelaskan perubahan struktural yang dilakukan pada proyek `garment-hub`, alasan perubahan, cacat yang diperbaiki, perilaku yang sengaja dipertahankan, serta dampaknya terhadap deployment Netlify + Railway.

---

## 1. Ringkasan Perubahan

Tiga perbaikan struktural utama:

1. **Memecah monolith `server.js`** menjadi aplikasi Express berlapis di folder `src/`.
2. **Menambahkan database migration berversi dan automated test** untuk alur bisnis kritis.
3. **Merapikan konfigurasi deployment** dengan topologi Netlify (frontend statis) + Railway (Express API + MySQL), tanpa URL backend hardcoded di frontend.

Perubahan ini tidak mengubah alur kerja pengguna Admin/Helper maupun aturan bisnis utama PO, stok karton, verifikasi qty, dan shipment. Perubahan perilaku hanya terjadi pada kasus error/edge-case yang sebelumnya cacat.

---

## 2. Struktur Sebelum dan Sesudah

### Sebelum

```text
garment-hub/
├── server.js                  # Semua: config, pool, auth, schema, endpoint, SPA fallback
├── package.json               # start -> node server.js; test belum ada
├── public/
│   ├── _redirects             # Proxy Railway + SPA fallback
│   └── js/
│       ├── api.js             # API_BASE_URL hardcoded ke Railway
│       └── components/modals/ # Sebagian fetch login/user hardcoded ke Railway
└── garment_warehouse_update.sql
```

Karakteristik lama:

- Business logic, SQL, validasi, dan HTTP handler bercampur dalam satu file besar.
- Perubahan schema dilakukan dengan auto-repair saat startup; tidak ada riwayat migration.
- URL backend Railway tersebar di beberapa file frontend.
- Tidak ada automated test.
- Konfigurasi deploy Netlify tersebar dan berpotensi duplikat antara `public/_redirects` dan config lain.

### Sesudah

```text
garment-hub/
├── server.js                  # Compatibility wrapper -> src/server.js
├── netlify.toml               # Satu sumber konfigurasi Netlify
├── railway.json               # Pre-deploy migration, start, health check
├── src/
│   ├── app.js                 # Express app factory
│   ├── server.js              # Runtime startup + graceful shutdown
│   ├── config/                # Environment
│   ├── constants/             # Status PO
│   ├── controllers/           # HTTP boundary
│   ├── db/
│   │   ├── pool.js
│   │   ├── migrate.js
│   │   ├── seed.js
│   │   ├── migrations/        # 001 baseline, 002 legacy repair
│   │   └── seeds/
│   ├── errors/                # HttpError
│   ├── middleware/            # Auth, error handler, rate limit
│   ├── repositories/          # SQL
│   ├── routes/                # Endpoint + role
│   ├── services/              # Business logic + transaksi
│   ├── utils/
│   └── validators/            # Validasi payload terpusat
├── public/
│   └── js/                    # Same-origin /api/..., tanpa URL Railway
├── tests/
│   ├── unit/
│   ├── integration/
│   └── helpers/
├── README.md
├── DEPLOYMENT_GUIDE.md
├── PROJECT_STRUCTURE.md
└── REFACTOR_NOTES.md
```

Perubahan file utama:

- **Baru**: seluruh folder `src/`, `tests/`, `netlify.toml`, `railway.json`, `README.md`, `DEPLOYMENT_GUIDE.md`, dan dokumen ini.
- **Diubah**: `server.js` (menjadi wrapper), `package.json` (script dan versi 2.0.0), `public/js/api.js`, `public/login.html`, `LoginModal.js`, `UserManagementModal.js`, `.env.example`, `.gitignore`, `package-lock.json`.
- **Dihapus**: `public/_redirects` untuk menghindari konflik/duplikasi rewrite Netlify.

---

## 3. Logika Bisnis yang Sengaja Dipertahankan

Hal-hal berikut tidak berubah:

- Path endpoint `/api/...` dan bentuk payload/response utama.
- Key session frontend: `gcwh_token` dan `gcwh_user` di `localStorage`.
- Role `Admin` dan `Helper`, pembatasan tab/workspace, dan aturan Helper hanya bisa konfirmasi `Ready to Ship` -> `Shipped / Exported`.
- Daftar status PO: `Pending`, `Inspection Internal`, `Inspection External`, `Ready to Ship`, `Shipped / Exported`, `Archived`.
- Perhitungan PO kritikal/urgent dan pembagian sub-tab Admin (`active`, `overdue`, `shipped`, `archive`).
- Efek karton masuk/keluar terhadap `qty_in`, `qty_out`, `carton_qty`, dan `carton_movements`.
- Aturan transfer antar-warna dan antar-PO, koreksi mutasi, dan void mutasi.
- Alur verifikasi qty Helper -> Admin -> Helper dan notifikasi anti-duplikat.
- Format export XLSX/CSV dan print report.
- Tampilan/komponen Vue 3 no-build dan nama komponen di `public/js/components/`.
- Kompatibilitas database lama melalui migration yang bersifat menambah/menormalisasi, bukan menghapus data.

Perubahan transportasi frontend ke same-origin `/api/...` tidak mengubah kontrak API. Di Netlify, request tersebut diteruskan ke Railway melalui `netlify.toml`.

---

## 4. Perubahan Arsitektur Backend

### 4.1 Pemisahan tanggung jawab

| Layer | Tanggung jawab |
| :--- | :--- |
| `routes/` | Menentukan path, method, dan middleware auth/role |
| `controllers/` | Membaca request dan mengirim response HTTP |
| `validators/` | Validasi, normalisasi, dan penolakan payload invalid |
| `services/` | Business logic, transaksi, audit log |
| `repositories/` | Query SQL dan akses tabel |
| `middleware/` | JWT, role, rate limit, error handling |
| `db/` | Pool, migration runner, seed |

Dengan struktur ini, perubahan aturan bisnis cukup di service/validator, perubahan query cukup di repository, dan endpoint baru cukup ditambahkan di route + controller.

### 4.2 `app.js` dan `server.js`

- `src/app.js` membuat Express app tanpa langsung `listen()`. Database dan environment dapat di-inject untuk test.
- `src/server.js` menangani koneksi database, seed awal, `app.listen()`, `SIGINT`/`SIGTERM`, dan graceful shutdown.
- Root `server.js` meneruskan ke `src/server.js`; ini menjaga kompatibilitas perintah lama dan `ecosystem.config.js`.

### 4.3 Error handling terpusat

- Endpoint `/api/*` yang tidak ada mengembalikan JSON `404`.
- JSON tidak valid mengembalikan `400` JSON.
- Token hilang/invalid mengembalikan `401`.
- Role tidak diizinkan mengembalikan `403`.
- CORS ditolak mengembalikan `403` JSON.
- Error database umum (duplikat, referensi, kolom wajib) dipetakan ke status yang sesuai.
- Error tak terduga tetap dicatat di log server dan mengembalikan `500` JSON tanpa membocorkan detail internal.

---

## 5. Cacat yang Diperbaiki

| No | Cacat sebelumnya | Perbaikan |
| :--- | :--- | :--- |
| 1 | Create PO bisa menyimpan header tanpa warna jika insert warna gagal | Header + `po_colors` sekarang dalam satu transaksi atomik |
| 2 | Bulk import berisiko menyimpan baris setengah jadi | Setiap baris disimpan dalam transaksi sendiri; baris gagal tidak meninggalkan data parsial |
| 3 | Edit PO menghapus lalu membuat ulang warna, sehingga `po_colors.id` berubah dan referensi riwayat/verifikasi bisa rusak | Warna yang sudah ada diperbarui dengan ID tetap; hanya warna yang benar-benar dihapus yang dihapus |
| 4 | Update placement tanpa `carton_qty` dapat menimpa stok fisik menjadi `NULL` | Repository memakai `COALESCE(?, carton_qty)` sehingga stok tidak berubah jika field tidak dikirim |
| 5 | Route `/api/*` yang salah bisa jatuh ke SPA fallback dan mengembalikan HTML | `/api/*` tidak dikenal sekarang selalu JSON 404 |
| 6 | Aset statis yang hilang bisa jatuh ke `index.html` | Aset dengan ekstensi file mengembalikan 404 |
| 7 | Invalid token dan role error berisiko diperlakukan sama di frontend | Backend membedakan 401 vs 403; frontend hanya logout pada 401 |
| 8 | `authFetch` mengakhiri sesi pada semua 403 | 403 dikembalikan ke pemanggil; sesi hanya berakhir pada 401 |
| 9 | Status PO tidak divalidasi ketat di semua jalur | Semua update status divalidasi terhadap daftar status resmi |
| 10 | Error CORS/JSON parse bisa berupa halaman HTML | Ditangani error handler sebagai JSON |
| 11 | Tidak ada health check yang memeriksa database | `GET /api/health` melaporkan `up`/`down` dengan HTTP 200/503 |
| 12 | Server tidak menutup koneksi secara rapi | Graceful shutdown menutup HTTP server dan pool database |
| 13 | URL Railway tersebar di frontend | Frontend memakai same-origin; upstream hanya di `netlify.toml` |
| 14 | Aturan redirect Netlify berpotensi duplikat | `public/_redirects` dihapus; konfigurasi hanya di `netlify.toml` |

Catatan: perbaikan ini mengubah perilaku hanya untuk input/error yang sebelumnya tidak aman atau tidak konsisten. Alur normal pengguna tetap sama.

---

## 6. Database Migration dan Arti `git push`

### 6.1 Yang terjadi saat push ke GitHub

```text
git push
   |
   |-- Netlify: deploy ulang frontend dari public/
   |
   `-- Railway: build API, jalankan npm run db:migrate, lalu npm start
                       |
                       `-- perubahan schema hanya diterapkan jika ada
                           file migration baru yang belum tercatat
```

Jadi:

- **Kode frontend/backend** otomatis ter-deploy setelah push, asalkan integrasi GitHub Netlify/Railway aktif.
- **Schema database tidak otomatis berubah** hanya karena tabel diubah manual di phpMyAdmin atau Railway console.
- Perubahan schema harus dibuat sebagai file migration baru di `src/db/migrations/`.
- Railway menjalankan `npm run db:migrate` pada pre-deploy sebelum API versi baru menerima trafik.
- Migration yang sudah tercatat di `schema_migrations` akan dilewati.
- Perubahan data operasional (PO, karton, user) tetap terjadi melalui aplikasi, bukan melalui Git.

### 6.2 Migration yang tersedia

- `001_baseline.sql`: membuat seluruh tabel dengan `IF NOT EXISTS`.
- `002_legacy_schema_repair.js`: melengkapi kolom/tabel legacy, menormalkan nilai, dan menjaga data lama.

Runner:

- Memakai advisory lock `GET_LOCK` agar dua deploy tidak bermigrasi bersamaan.
- Menyimpan checksum SHA-256. Jika file migration lama diubah, deploy gagal dengan sengaja.
- Mendukung file `.sql` dan `.js` yang mengekspor `up(connection)`.
- Bersifat forward-only; rollback schema dilakukan dengan migration koreksi baru.

`garment_warehouse_update.sql` tetap disimpan sebagai arsip, tetapi bukan sumber schema aktif dan tidak boleh dijalankan ulang ke database produksi yang sudah berisi data.

---

## 7. Perubahan Deployment

### Netlify

- Publish directory: `public`.
- Build command: kosong.
- `/api/*` di-rewrite ke service API Railway.
- `/*` fallback ke `/index.html`.
- Security header dan CSP diatur di `netlify.toml`.
- Tidak menyimpan kredensial database.

### Railway

- Service API membaca `railway.json`.
- Pre-deploy: `npm run db:migrate`.
- Start: `npm start`.
- Health check: `/api/health`.
- Service MySQL tetap private; API terhubung melalui host internal Railway.
- `ALLOWED_ORIGINS` harus memuat domain Netlify/custom domain.
- `JWT_SECRET` wajib minimal 32 karakter pada production.

---

## 8. Automated Test dan Hasil Verifikasi

Cakupan test:

- **Unit test**: efek stok karton (in/out/transfer/void), validasi payload PO/karton/verifikasi.
- **Foundation test**: health check, CSP, auth 401, CORS JSON, JSON invalid, API 404, SPA fallback, aset statis 404, database down 503.
- **Integration MySQL**: login Admin/Helper, create PO, karton masuk/keluar dan stok tidak cukup, edit PO mempertahankan ID warna, antrean verifikasi qty, transfer warna, void mutasi, pembatasan role.
- **Migration legacy test**: database schema lama diperbaiki tanpa kehilangan data, lalu migration dijalankan ulang untuk memastikan idempotent.

Perintah:

```powershell
npm test
```

Dengan database test:

```powershell
$env:TEST_DB_NAME = "garment_warehouse_test"
$env:TEST_DB_HOST = "127.0.0.1"
$env:TEST_DB_PORT = "3306"
$env:TEST_DB_USER = "root"
$env:TEST_DB_PASS = ""
npm test
```

Integration test hanya berjalan jika `TEST_DB_NAME` diakhiri `_test`.

Hasil verifikasi terakhir:

- Tanpa MySQL integration: **27 lulus, 2 integration test dilewati**.
- Dengan MySQL test sementara: **37 lulus, 0 gagal**.
- Standalone smoke test: `/api/health` -> `status: ok`, `database: up`; login Admin berhasil; `/` menyajikan `index.html`.
- Syntax check backend dan modul frontend yang diubah: lulus.

---

## 9. Kompatibilitas dan Urutan Rollout

### Kompatibilitas

- Endpoint dan payload bisnis tetap kompatibel dengan frontend yang ada.
- Root `server.js` tetap tersedia sebagai wrapper.
- `npm start` tetap menjadi perintah start deployment.
- Migration database bersifat additive dan aman untuk data lama.
- Frontend lama yang masih mengakses API perlu memakai same-origin atau tetap masuk `ALLOWED_ORIGINS` selama masa transisi.

### Urutan deploy yang disarankan

1. Backup database Railway.
2. Pastikan environment service API lengkap, terutama `JWT_SECRET`, `ALLOWED_ORIGINS`, dan kredensial database.
3. Deploy service API Railway terlebih dahulu; pastikan pre-deploy migration sukses.
4. Cek `GET /api/health` sampai `database: "up"`.
5. Pastikan domain Netlify ada di `ALLOWED_ORIGINS`.
6. Deploy frontend Netlify.
7. Uji login Admin/Helper, daftar PO, karton masuk/keluar, edit PO, export/print.

Panduan langkah lengkap ada di `DEPLOYMENT_GUIDE.md`.

---

## 10. Tindak Lanjut Opsional

Belum termasuk dalam refactor ini, tetapi layak dipertimbangkan:

- CI GitHub Actions untuk menjalankan test sebelum deploy.
- E2E test browser untuk alur UI kritis.
- Backup otomatis dan retensi log Railway.
- Error tracking/structured logging production.
- Kebijakan rotasi `JWT_SECRET` dan password akun awal.

Tidak ada perubahan schema destruktif atau perubahan aturan bisnis yang diperlukan untuk melanjutkan pengembangan saat ini.
