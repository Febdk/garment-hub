# Garment Hub (Mon-FG)

Aplikasi Warehouse Management System (WMS) dan monitoring Purchase Order untuk gudang garmen PT. Ungaran Sari Garment.

## Arsitektur Produksi

```text
Browser
   │
   ├── halaman/aset statis ───────▶ Netlify (folder public/)
   │
   └── fetch("/api/...") ─────────▶ Netlify rewrite /api/*
                                          │
                                          ▼
                                Railway: Express API
                                          │ private network
                                          ▼
                                Railway: MySQL
```

- Netlify hanya menyajikan frontend statis dan meneruskan `/api/*` ke Railway.
- Railway menjalankan backend Express, migration database, dan MySQL.
- Browser tidak pernah memegang kredensial database.
- URL backend tidak lagi tersebar di kode frontend. Konfigurasi upstream Netlify hanya ada di `netlify.toml`.

## Menjalankan Lokal

1. Siapkan MySQL/MariaDB dan database, lalu salin `.env.example` menjadi `.env`.
2. Isi konfigurasi `DB_*`, `JWT_SECRET`, dan password awal.
3. Jalankan:

```powershell
npm install
npm run db:migrate
npm run db:seed
npm start
```

Buka `http://localhost:3000`.

## Testing

```powershell
# Unit test + test fondasi aplikasi
npm test

# Integration test MySQL memakai database terpisah
$env:TEST_DB_NAME = "garment_warehouse_test"
$env:TEST_DB_HOST = "127.0.0.1"
$env:TEST_DB_PORT = "3306"
$env:TEST_DB_USER = "root"
$env:TEST_DB_PASS = ""
npm test
```

Integration test hanya mau berjalan jika `TEST_DB_NAME` diakhiri `_test`. Database test akan di-migrate, dikosongkan, lalu diuji end-to-end.

## Struktur Utama

```text
src/
├── app.js                 # Express app, middleware, route mounting
├── server.js              # Startup, seed awal, graceful shutdown
├── config/
├── controllers/
├── db/
│   ├── migrations/        # SQL/JS migration berversi
│   └── seeds/
├── middleware/
├── repositories/
├── routes/
├── services/
├── validators/
├── constants/
└── utils/
public/                    # Frontend Vue 3 no-build
tests/                     # Unit + integration test
netlify.toml               # Deploy Netlify + rewrite /api/*
railway.json               # Start command, pre-deploy migration, health check
```

## Panduan Penting

- [Panduan Deployment Netlify + Railway](DEPLOYMENT_GUIDE.md)
- [Penjelasan Perubahan Refactor](REFACTOR_NOTES.md)
- [Struktur dan Arsitektur Proyek](PROJECT_STRUCTURE.md)

## Perintah Penting

| Perintah | Fungsi |
| :--- | :--- |
| `npm start` | Menjalankan server Express |
| `npm run dev` | Menjalankan server dengan watch mode Node |
| `npm run db:migrate` | Menerapkan migration yang belum pernah dijalankan |
| `npm run db:seed` | Membuat akun awal jika tabel `users` masih kosong |
| `npm run db:setup` | Migration lalu seed |
| `npm test` | Menjalankan seluruh test |