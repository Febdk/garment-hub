# Panduan Deployment Netlify + Railway

Panduan ini menjelaskan topologi yang dipakai Garment Hub:

- **Netlify**: menghosting frontend statis dari folder `public/`.
- **Railway service API**: menjalankan Express dari repository yang sama.
- **Railway MySQL**: menyimpan database dan hanya diakses oleh service API.

Netlify tidak menjalankan Express dan tidak boleh terhubung langsung ke MySQL. Frontend memanggil `/api/...`; Netlify meneruskan request tersebut ke domain publik service API Railway.

---

## 1. Alur Deploy Otomatis

```text
git push ke branch produksi
        │
        ├──────────────────────────────┐
        ▼                              ▼
Netlify deploy ulang public/     Railway deploy API
                                       │
                                       ├── npm ci
                                       ├── npm run db:migrate
                                       └── npm start
                                             │
                                             ▼
                                      MySQL Railway
```

- Perubahan frontend otomatis tampil setelah deploy Netlify selesai.
- Perubahan backend otomatis memakai image/kode baru setelah Railway deploy selesai.
- Perubahan schema database otomatis diterapkan oleh `npm run db:migrate` sebelum API baru menerima trafik.
- Migration yang sudah pernah diterapkan akan dilewati. Migration baru dijalankan satu kali.
- `railway.json` mengatur `preDeployCommand`, `startCommand`, dan health check `/api/health`.

Jika dashboard Railway tidak membaca `preDeployCommand`, atur manual di service API:

- **Pre-Deploy Command**: `npm run db:migrate`
- **Start Command**: `npm start`
- **Healthcheck Path**: `/api/health`

---

## 2. Menyiapkan Railway

### A. Database MySQL

1. Buat project Railway lalu tambahkan service **MySQL**.
2. Catat variabel koneksi dari tab Variables, terutama host, port, database, user, dan password.
3. Jangan mengekspos database ke publik bila API berada di project Railway yang sama. Gunakan host private/internal Railway.
4. Simpan salinan kredensial di password manager.

### B. Service API

1. Tambahkan service baru dari repository GitHub yang sama.
2. Railway membaca `package.json` dan `railway.json`.
3. Isi environment variables berikut:

```text
NODE_ENV=production
PORT=8080
TRUST_PROXY=1

DB_HOST=<host private MySQL Railway>
DB_PORT=3306
DB_USER=<user MySQL>
DB_PASS=<password MySQL>
DB_NAME=garment_warehouse
DB_SSL=false
DB_CONNECTION_LIMIT=10

JWT_SECRET=<random minimal 32 karakter>
JWT_EXPIRES_IN=8h

ADMIN_INITIAL_PASSWORD=<password awal Admin>
HELPER_INITIAL_PASSWORD=<password awal Helper>

ALLOWED_ORIGINS=https://<site>.netlify.app,https://<custom-domain>
```

Catatan:

- Railway dapat mengisi `PORT` sendiri. Pastikan Express membaca `process.env.PORT`.
- `JWT_SECRET` wajib ada dan minimal 32 karakter ketika `NODE_ENV=production`; aplikasi sengaja gagal start jika kosong.
- `DB_SSL=true` hanya diperlukan jika koneksi database memang mewajibkan TLS.
- Untuk deployment pertama, Railway akan menjalankan `npm run db:migrate`, lalu `npm start`.
- Service API menyediakan endpoint publik `GET /api/health` untuk health check.

### C. Database Produksi yang Sudah Berisi Data

Migration pertama bersifat aman:

- `001_baseline.sql` memakai `CREATE TABLE IF NOT EXISTS`, sehingga tidak menimpa tabel yang sudah ada.
- `002_legacy_schema_repair.js` menambahkan kolom/tabel lama yang belum ada, menormalkan data yang diperlukan, lalu mencatat migration di tabel `schema_migrations`.
- Migration tidak menghapus tabel atau data utama.

Tetap lakukan langkah berikut sebelum deploy pertama:

1. Backup database Railway.
2. Simpan hasil backup di luar server aplikasi.
3. Deploy API dan pastikan log `npm run db:migrate` selesai tanpa error.
4. Cek `GET /api/health`, login Admin, lalu buka beberapa PO dan riwayat karton.
5. Jangan menjalankan `garment_warehouse_update.sql` ke database yang sudah berisi data. File itu hanya arsip instalasi lama.

Jika migration gagal, API baru tidak boleh dianggap siap. Periksa log pre-deploy, perbaiki penyebabnya, lalu deploy ulang.

---

## 3. Menyiapkan Netlify

1. Hubungkan repository GitHub ke Netlify.
2. Netlify membaca konfigurasi di root `netlify.toml`:
   - publish directory: `public`
   - build command: kosong/tidak ada
   - rewrite `/api/*` ke API Railway
   - fallback SPA `/*` ke `/index.html`
   - security header untuk halaman statis
3. Tidak perlu environment variable database di Netlify.
4. Jika domain publik service API Railway berubah, ubah hanya baris berikut di `netlify.toml`:

```toml
[[redirects]]
  from = "/api/*"
  to = "https://<domain-api-railway>/api/:splat"
  status = 200
  force = true
```

5. Masukkan domain Netlify (dan custom domain bila ada) ke `ALLOWED_ORIGINS` di service API Railway. Ini penting karena request `POST/PUT/DELETE` yang diteruskan proxy dapat membawa header `Origin` dari domain Netlify.

File `public/_redirects` tidak digunakan lagi. Jangan membuat aturan redirect duplikat di sana.

---

## 4. Urutan Deploy Pertama

1. Pastikan secret di `.env.example` tidak dipakai apa adanya.
2. Buat MySQL Railway dan backup bila database sudah ada.
3. Deploy service API Railway.
4. Pastikan log migration sukses dan `/api/health` mengembalikan `database: "up"`.
5. Deploy Netlify.
6. Isi `ALLOWED_ORIGINS` Railway dengan domain Netlify/custom domain, lalu redeploy API bila variabel berubah.
7. Uji login, daftar PO, tambah karton masuk/keluar, edit PO, dan print/export.
8. Untuk domain kustom, pasang DNS di Netlify, tambahkan domain ke `ALLOWED_ORIGINS`, lalu deploy ulang.

---

## 5. Perubahan Schema Berikutnya

Jangan mengubah migration yang sudah pernah diterapkan. Buat file baru dengan nomor berikutnya:

```text
src/db/migrations/
├── 001_baseline.sql
├── 002_legacy_schema_repair.js
└── 003_add_nama_kolom_baru.sql
```

Contoh alur:

1. Buat migration `003_...sql` atau `003_...js`.
2. Uji di database test:

```powershell
$env:TEST_DB_NAME = "garment_warehouse_test"
npm run db:migrate
npm test
```

3. Commit dan push.
4. Railway pre-deploy menjalankan `npm run db:migrate` sebelum API baru aktif.
5. Netlify hanya deploy ulang jika ada perubahan frontend.

Migration runner memeriksa checksum. Jika isi migration lama diubah setelah diterapkan, deploy akan sengaja gagal. Buat migration baru untuk koreksi.

### Perubahan yang menghapus atau mengganti kolom

Untuk kolom yang masih dipakai versi lama, gunakan pola expand-contract:

1. Migration menambah kolom baru.
2. Deploy kode yang membaca/menulis keduanya atau sudah beralih ke kolom baru.
3. Backfill data.
4. Setelah semua stabil, migration berikutnya baru menghapus kolom lama.

Ini mencegah downtime ketika versi lama dan baru sempat berjalan bersamaan.

---

## 6. Rollback dan Backup

- Rollback aplikasi di Railway/Netlify hanya mengembalikan kode, bukan schema database.
- Migration dirancang maju (*forward-only*). Untuk membatalkan perubahan schema, buat migration koreksi baru.
- Sebelum migration destruktif, selalu backup database.
- Jika deploy gagal pada health check, jangan paksa start aplikasi tanpa memeriksa migration dan koneksi database.

---

## 7. Checklist Setelah Deploy

- `GET /api/health` mengembalikan HTTP 200 dan `database: "up"`.
- Login Admin dan Helper berhasil.
- `GET /api/data` memuat PO beserta warna.
- Karton masuk/keluar mengubah `qty_in`, `qty_out`, dan `carton_qty` dengan benar.
- Edit PO tidak mengubah ID warna yang sudah ada.
- Helper tidak bisa membuka endpoint Admin.
- Halaman `index.html` dan `login.html` tampil dari Netlify tanpa error CSP/CORS.
- Tidak ada URL Railway yang tertulis di file JavaScript frontend.