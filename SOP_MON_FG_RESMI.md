# STANDARD OPERATING PROCEDURE (SOP)
## PENGOPERASIAN SISTEM MONITORING FINISHED GOODS (Mon-FG)

| Atribut Dokumen | Keterangan |
| :--- | :--- |
| **Nomor Dokumen** | `SOP-WHS-MONFG-001` |
| **Nama Sistem** | **Mon-FG** (Manajemen Gudang PA4 & Finishing PA3) |
| **Unit / Perusahaan** | PT. Ungaran Sari Garment — Warehouse & Finishing Logistics |
| **Tanggal Efektif** | 02 Desember 2026 |
| **Versi / Status** | Rev. 2.0 — Dokumen Operasional Resmi |
| **Pengguna Terkait** | Admin / Record Gudang, Helper Gudang (PA4), Supervisor / Kepala Bagian |

---

## 1. TUJUAN
Dokumen ini menetapkan standar prosedur operasional baku dalam penggunaan sistem **Mon-FG** untuk:
1. Menjamin pencatatan Purchase Order (PO), lokasi rak, dan mutasi fisik karton (masuk PA4 dan keluar ke PA3) secara akurat dan *real-time*.
2. Memastikan sinkronisasi perubahan target karton (*estimasi* ke *final*) antara **Admin/Record** dan **Helper** tanpa mengganggu data stok fisik.
3. Menertibkan proses konfirmasi *shipment* serta pengarsipan PO harian secara otomatis.

---

## 2. RUANG LINGKUP & DEFINISI BAKU

1. **Gudang PA4**: Area penyimpanan *Finished Goods* (FG) yang dicatat melalui modul **Karton Masuk** dan **Set Rak**.
2. **Finishing PA3**: Area tujuan pengeluaran karton dari Gudang PA4 melalui modul **Karton Keluar**.
3. **Aturan Mutasi Karton**:
   * **Karton Masuk** menambah `qty_in` dan stok fisik rak (`carton_qty`).
   * **Karton Keluar** **hanya** digunakan untuk pergerakan karton dari **Gudang PA4 ke Finishing (PA3)** (atau keperluan *Inspeksi*, *Bongkar/Cek Fisik*, dan *Pengambilan Sample*). **Menu Karton Keluar dilarang digunakan untuk mencatat pengiriman/shipment.**
4. **Aturan Shipment & Arsip**:
   * Proses *shipment* terjadi melalui dua tahap: **Admin** mengubah status menjadi `Ready to Ship`, lalu **Helper** menekan **Konfirmasi Done Shipment**.
   * PO yang dikonfirmasi *Done Shipment* pada hari berjalan berada di kategori **Shipped**, dan pada hari berikutnya (pergantian tanggal lokal) otomatis berpindah ke kategori **Archive**.
5. **Aturan Pemisahan Target & Stok Fisik**:
   * `total_qty` merupakan target karton PO (bersifat *estimasi* saat input awal dan *final* setelah diverifikasi Admin).
   * Perubahan `total_qty` oleh Admin **tidak boleh** mengubah jumlah fisik karton (`carton_qty`) yang sudah dicatat Helper.

---

## 3. MATRIKS TANGGUNG JAWAB

| Aktivitas Operasional | Admin / Record | Helper |
| :--- | :---: | :---: |
| Login & akses sistem | ✓ | ✓ |
| Input PO baru & Upload Massal Excel/CSV | ✓ | — |
| Mengatur lokasi rak (`Set Rak`) & stok fisik (`Karton Masuk` / `Keluar ke PA3`) | ✓ *(opsional di Helper View)* | ✓ |
| Mengirim permintaan verifikasi qty (`Minta Verifikasi Qty`) | — | ✓ |
| Meninjau antrean `Perlu Verifikasi Qty` & menetapkan `total_qty` final | ✓ | — |
| Konfirmasi telah membaca perubahan qty (`Konfirmasi Sudah Dicek`) | — | ✓ |
| Mengubah status milestone (`Inspection` s/d `Ready to Ship`) | ✓ | — |
| Mengonfirmasi pengiriman selesai (`Konfirmasi Done Shipment`) | ✓ *(opsional)* | ✓ |
| Export Excel (.xlsx), Cetak PDF Resmi, Audit Log, Akun & Logo | ✓ | — |

---

## 4. PROSEDUR KERJA STEP-BY-STEP

### 4.1. Masuk ke Sistem (Login)
1. Buka alamat sistem **Mon-FG** melalui browser HP (Android/iPhone) atau Komputer/Laptop.
2. Pada halaman **Login — Mon-FG**, masukkan **Username** dan **Password** yang diberikan oleh Admin.
3. Tekan tombol **Masuk ke Sistem**:
   * Akun **Admin** otomatis masuk ke **Admin Console** (dan dapat berpindah ke **Helper Workspace** melalui switcher di header atau menu `☰` di HP).
   * Akun **Helper** masuk langsung ke **Helper Workspace**.

---

### 4.2. Input Data PO Awal & Upload Massal (Admin / Record)
1. **Input Satuan**:
   * Klik **+ Tambah PO** (panel kiri pada desktop, atau tombol melayang biru di kanan bawah pada layar HP).
   * Pilih **Buyer**, isi **Nomor PO**, **Style Code**, **Ex-Fty Date**, serta daftar **Kode Warna** dan **Target Karton** (*estimasi awal*).
   * Klik **Simpan PO**.
2. **Upload Massal (Banyak PO Sekaligus)**:
   * Pada **Admin Console**, klik tombol **Upload massal**.
   * Klik **Download Template Excel** bila belum memiliki format terbaru, lalu isi data sesuai kolom template.
   * Pilih file `.xlsx`, `.xls`, atau `.csv`, periksa pratinjau validasi (*Valid* / baris yang dilewati), lalu klik **Import PO Sekarang**.

---

### 4.3. Pencarian & Filter Data PO (Admin & Helper)
1. Ketik kata kunci pada kolom **Cari PO, style, warna, rak...** di bagian atas layar.
2. Untuk penyaringan lanjutan *(pada HP, tekan tombol **Filter** terlebih dahulu)*:
   * **Buyer**: Pilih nama buyer tertentu atau biarkan *Semua buyer*.
   * **Status**: Pilih status milestone tertentu.
   * **Tanggal Form** & **Tanggal To**: Isi rentang tanggal shipment awal dan akhir untuk menampilkan PO dalam rentang tersebut secara inklusif.
3. Tekan **Reset filter** untuk mengembalikan tampilan seluruh data.

---

### 4.4. Penempatan Rak & Pencatatan Karton Masuk/Keluar (Helper)
1. Pada **Helper Workspace**, cari dan ketuk/klik kartu **PO** yang akan diproses hingga terbuka panel **Detail PO**.
2. **Menentukan Lokasi Rak**:
   * Pada bagian **Detail Warna & Rak**, pilih warna yang sesuai lalu klik **Set Rak**.
   * Masukkan kode lokasi rak/floor (contoh: `F11`, `G5`, `Rak A1`), lalu klik **Simpan Rak**.
3. **Mencatat Karton Masuk ke Gudang PA4**:
   * Klik tombol **+ Karton Masuk**.
   * Pilih **Warna (Style)**, isi **Qty Masuk (Karton)**, dan tambahkan catatan bila perlu.
   * Klik **Simpan**.
4. **Mencatat Karton Keluar ke Finishing (PA3)**:
   * Klik tombol **- Keluar ke PA3**.
   * Pilih **Warna (Style)** dan isi **Qty Keluar (Karton)** *(tidak dapat melebihi sisa fisik pada warna tersebut)*.
   * Pilih **Tujuan / Alasan** (default: **Kirim ke Finishing (PA3)**, atau *Inspeksi*, *Bongkar / Cek Fisik*, *Pengambilan Sample*, *Lainnya*).
   * Klik **Simpan**.

---

### 4.5. Prosedur Verifikasi Qty Target (Estimasi → Final)
Prosedur ini dijalankan apabila **Helper** menemukan keraguan/selisih antara target awal dengan barang FG pertama yang masuk, atau saat **Admin** merevisi `total_qty` final.

#### Tahap A — Helper Mengajukan Verifikasi Qty
1. **Melalui Modal Karton Masuk** *(saat menerima FG awal PO baru)*:
   * Di bagian bawah form **Karton Masuk**, klik **Minta Verifikasi Qty**.
   * Isi catatan singkat (opsional, misal: *"FG awal masuk, mohon pastikan target final"*).
   * Klik **Kirim Warning Verifikasi ke Admin**.
2. **Atau Melalui Detail PO**:
   * Buka **Detail PO**, lalu pada kartu warna terkait klik tombol **Cek Qty**.
3. PO otomatis masuk ke antrean Admin dengan penanda **Cek Qty Admin** dan stok fisik tidak berubah.

#### Tahap B — Admin Meninjau & Menetapkan Qty Final
1. Pada panel **Perlu Verifikasi Qty** (di sisi kiri/atas dashboard Admin), periksa daftar permintaan beserta informasi `Target` dan `Fisik`.
2. **Klik langsung item PO** pada panel tersebut — sistem otomatis memfilter dan membuka form **Edit Master PO** untuk PO terkait.
3. Perbarui angka **Target Karton** pada warna terkait ke nilai final, lalu klik **Simpan Perubahan**.
   * *(Alternatif)*: Jika setelah dicek ternyata angka target di sistem sudah benar dan final, Admin cukup menekan tombol **Sudah Sesuai** langsung pada item antrean tanpa membuka form edit.
4. *(Revisi Mandiri)*: Apabila di kemudian hari Admin mengubah `total_qty` melalui tombol **Edit** pada PO mana pun, sistem juga otomatis mengirimkan notifikasi pembaruan ke Helper.

#### Tahap C — Helper Mengonfirmasi Perubahan Qty
1. Pada panel **Update Qty Target** di workspace Helper, muncul daftar PO yang targetnya baru diperbarui (`target lama → target baru`) beserta badge **Qty Diperbarui**.
2. **Klik langsung item PO** tersebut untuk membuka **Detail PO**.
3. Periksa banner hijau **Qty Target Diperbarui**, lalu klik **Konfirmasi Sudah Dicek** (atau klik **Konfirmasi Dicek** langsung di panel).

---

### 4.6. Prosedur Inspeksi & Shipment (Admin → Helper → Shipped → Archive)
1. **Update Inspeksi (Admin)**:
   * Pada tabel Master PO, ubah dropdown status ke **Inspection Internal** atau **Inspection External**.
   * Isi nama inspector/auditor dan waktu inspeksi, lalu klik **Simpan Log Inspeksi**.
2. **Menandai Siap Kirim (Admin)**:
   * Setelah seluruh proses selesai dan PO siap diberangkatkan, ubah status PO menjadi **`Ready to Ship`**.
3. **Konfirmasi Pengiriman Selesai (Helper)**:
   * Kartu PO pada layar Helper akan menampilkan penanda **`Siap Done Shipment`**.
   * Buka **Detail PO**, lalu klik tombol hijau **`Konfirmasi Done Shipment`** dan pilih **OK** pada dialog konfirmasi.
4. **Pengelompokan Otomatis (Shipped & Archive)**:
   * Status PO otomatis berubah menjadi **`Shipped / Exported`** lengkap dengan stempel waktu dan nama pengonfirmasi.
   * Pada hari konfirmasi, PO tercatat di sub-tab **Shipped**.
   * Pada hari berikutnya (pukul 00:00 waktu lokal perangkat), PO tersebut **otomatis berpindah ke sub-tab Archive**.

---

### 4.7. Pelaporan, Audit Log & Administrasi Sistem (Admin)
1. **Export Excel (.xlsx)**: Pilih kategori sub-tab (`Active`, `Overdue`, `Shipped`, atau `Archive`) lalu klik tombol **Excel (.xlsx)** di atas tabel.
2. **Cetak Laporan Resmi / PDF**: Klik tombol **Cetak / PDF** untuk membuka dokumen laporan resmi berkop **PT. Ungaran Sari Garment** lengkap dengan ringkasan metrik dan kolom tanda tangan pengesahan.
3. **Melihat Audit Log**: Klik menu **Audit** di header (atau buka menu `☰` → **Audit** pada HP) untuk memantau 100 aktivitas terakhir dalam waktu lokal perangkat.
4. **Manajemen Akun & Logo Buyer**: Gunakan menu **Akun** untuk menambah/menghapus akun Admin/Helper, dan menu **Logo** untuk memperbarui URL logo buyer.

---

## 5. PENANGANAN KONDISI KHUSUS (EXCEPTION HANDLING)
* **Tanggal Shipment Dimajukan/Revisi Dadakan**: Admin membuka **Edit Master PO**, mengisi kolom **Shipment Dadakan (Revisi)** dan **Catatan Shipment Dadakan**, lalu menyimpan. Sistem menampilkan tanggal lama tercoret disertai penanda **REVISI**.
* **PO Melewati Tanggal Shipment**: Jika status belum `Shipped / Exported` atau `Archived` dan tanggal shipment efektif sudah lewat dari hari ini, PO otomatis berpindah ke sub-tab **Overdue** dan masuk panel **Perlu Perhatian**.
* **Kesalahan Status Shipped**: Jika PO terlanjur ditandai `Shipped / Exported`, hanya Admin yang dapat mengembalikan statusnya melalui dropdown status di **Admin Console** ke status aktif sebelumnya.

---

## 6. LEMBAR PENGESAHAN SOP

| Disusun Oleh | Diperiksa Oleh | Disetujui Oleh |
| :--- | :--- | :--- |
| <br><br>__________________________<br>**Admin / System Coordinator**<br>Tanggal: .............................. | <br><br>__________________________<br>**Warehouse & Finishing Supervisor**<br>Tanggal: .............................. | <br><br>__________________________<br>**Factory / Dept. Head**<br>Tanggal: .............................. |
