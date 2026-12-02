# Panduan Pengoperasian Sistem Mon-FG
**Manajemen Gudang PA4 & Finishing PA3 — PT. Ungaran Sari Garment**

Dokumen ini merangkum alur kerja, pembagian peran, dan aturan operasional terbaru pada sistem **Mon-FG** (akses melalui browser HP Android, iPhone, maupun Desktop/Laptop).

---

## 1. Peran Pengguna & Hak Akses

| Peran | Akses Workspace | Wewenang Utama |
| :--- | :--- | :--- |
| **Admin / Record** | **Admin Console** & **Helper Workspace** | Input/Upload Massal PO, edit master PO & `total_qty` final, ubah status milestone, verifikasi permintaan qty dari Helper, kelola akun, logo buyer, export Excel/PDF, dan lihat Audit Log. |
| **Helper** | **Helper Workspace** | Cari PO, atur lokasi rak (**Set Rak**), catat **Karton Masuk (PA4)** & **Karton Keluar (ke PA3)**, kirim **Minta Verifikasi Qty** ke Admin, konfirmasi **Update Qty Target**, dan konfirmasi **Done Shipment**. |

---

## 2. Membaca Panel Ringkasan (KPI)

Di bagian atas dashboard terdapat 5 kartu ringkasan operasional (bisa digeser menyamping di layar HP):

1. **Total PO Terdaftar**: Jumlah seluruh master PO yang tercatat di sistem.
2. **Karton Masuk PA4**: Akumulasi fisik karton di rak PA4 dibandingkan total target karton.
3. **Karton Keluar PA4**: Total karton yang keluar dari Gudang PA4 menuju **Finishing (PA3)**.
4. **PO Ready to Ship**: Jumlah PO berstatus `Ready to Ship` yang menunggu konfirmasi *Done Shipment* dari Helper (disertai info jumlah PO yang *shipped* hari ini).
5. **Perlu Perhatian**: Jumlah PO yang masuk masa inspeksi atau mendekati/melewati batas kirim (`H-2` s/d `Overdue`). *(PO yang sudah `Shipped / Exported` atau `Archived` otomatis tidak masuk daftar ini).*

---

## 3. Pencarian, Filter & Kategori Sub-Tab Admin

### A. Pencarian & Filter
* **Kolom Cari**: Ketik nomor PO, kode style, nama buyer, kode warna, atau nama inspector.
* **Filter Lanjutan** *(di HP tekan tombol **Filter** untuk membuka/tutup)*:
  * **Buyer**: Memfilter berdasarkan nama buyer.
  * **Status**: Memfilter berdasarkan status milestone (`Pending`, `Inspection Internal`, `Inspection External`, `Ready to Ship`, `Shipped / Exported`).
  * **Tanggal Form – Tanggal To**: Memfilter PO yang tanggal shipment efektifnya (tanggal revisi jika ada, atau `Ex-Fty Date`) berada dalam rentang tanggal tersebut secara inklusif.
  * **Reset filter**: Mengosongkan semua filter aktif sekaligus.

### B. Sub-Tab di Admin Console
1. **Active**: PO aktif yang tanggal shipment-nya hari ini atau mendatang.
2. **Overdue**: PO aktif yang sudah melewati tanggal shipment dan belum selesai dikirim.
3. **Shipped**: Hanya menampilkan PO yang dikonfirmasi **Done Shipment hari ini** (berdasarkan waktu lokal).
4. **Archive**: Otomatis menampung PO yang selesai shipment **sebelum hari ini** (pindah otomatis keesokan harinya) serta PO berstatus `Archived`.

---

## 4. Alur Kerja Operasional Harian

### A. Input & Update Master PO (Admin / Record)
1. Tambah PO baru lewat tombol **+ Tambah PO** (di samping kiri pada desktop, atau tombol melayang di pojok kanan bawah pada HP) atau gunakan **Upload massal** untuk file `.xlsx` / `.xls` / `.csv`.
2. Pada tahap awal sebelum produksi selesai, Admin dapat mengisi `total_qty` sebagai **estimasi**.
3. Untuk revisi data atau pembaruan `total_qty` final, klik tombol **Edit** pada baris PO di tabel.

### B. Penempatan Rak & Pergerakan Karton (Helper)
1. Buka kartu PO untuk masuk ke **Detail PO** (`Drawer`).
2. **Set Rak**: Pilih warna terkait lalu klik **Set Rak** untuk mengisi alamat lokasi rak (misal: `F11`, `G5`, `Rak A1`).
3. **+ Karton Masuk (PA4)**:
   * Pilih kode warna, masukkan jumlah karton fisik yang masuk ke Gudang PA4, lalu **Simpan**.
4. **- Keluar ke PA3**:
   * **Aturan Penting**: Menu **Karton Keluar** hanya digunakan untuk pengeluaran karton dari **Gudang PA4 ke Finishing (PA3)** (tujuan: *Kirim ke Finishing (PA3)*, *Inspeksi*, *Bongkar / Cek Fisik*, atau *Pengambilan Sample*). **Bukan untuk proses shipment.**
   * Pilih warna, isi jumlah keluar (maksimal sesuai sisa fisik di rak), pilih tujuan/alasan, lalu **Simpan**.

---

## 5. Alur Verifikasi Qty Target (Estimasi → Final)

Alur ini mencegah ketidaksesuaian antara stok fisik yang dicatat Helper dan target final dari Admin/Record:

1. **Helper Mengirim Permintaan Verifikasi**:
   * Saat mencatat FG awal di modal **Karton Masuk**, klik **Minta Verifikasi Qty** (di bagian bawah form), tambahkan catatan jika perlu, lalu klik **Kirim Warning Verifikasi ke Admin**.
   * Atau dari **Detail PO**, klik tombol **Cek Qty** pada kartu warna tertentu.
   * *Catatan*: Helper tidak dapat mengubah `total_qty` secara langsung; permintaan hanya memberi tanda ke Admin tanpa mengubah stok fisik.
2. **Admin Meninjau Antrean ("Perlu Verifikasi Qty")**:
   * Panel **Perlu Verifikasi Qty** muncul di sisi kiri/atas dashboard dengan badge jumlah permintaan.
   * **Klik item** di panel tersebut untuk langsung diarahkan ke PO terkait dan membuka **Edit Master PO**.
   * Perbarui `total_qty` ke angka final lalu klik **Simpan Perubahan** — sistem otomatis meneruskan notifikasi ke Helper. *(Jika angka saat ini memang sudah final, Admin bisa langsung klik tombol **Sudah Sesuai** pada item antrean).*
   * Jika Admin merevisi `total_qty` pada PO di lain hari tanpa permintaan sebelumnya, sistem juga otomatis mengirim notifikasi ke Helper.
3. **Helper Mengonfirmasi Perubahan ("Update Qty Target")**:
   * Di workspace Helper muncul panel **Update Qty Target** (dan badge **`Qty Diperbarui`** pada kartu PO).
   * **Klik item** untuk langsung membuka **Detail PO**, cek perubahan target (`sebelum → sesudah`), lalu klik **Konfirmasi Sudah Dicek**.

---

## 6. Alur Pengiriman / Shipment (Admin → Helper → Shipped → Archive)

Proses shipment **tidak** menggunakan menu Karton Keluar, melainkan melalui konfirmasi dua tahap berikut:

1. **Admin**: Setelah inspeksi selesai dan barang siap muat, ubah status PO menjadi **`Ready to Ship`** pada dropdown status di tabel Master PO.
2. **Helper**: Kartu PO akan menampilkan penanda **`Siap Done Shipment`**. Buka kartu PO tersebut lalu tekan tombol **`Konfirmasi Done Shipment`** dan konfirmasi dialog yang muncul.
3. **Otomatis Masuk Shipped & Archive**:
   * Status PO langsung berubah menjadi **`Shipped / Exported`** beserta catatan waktu & nama pengonfirmasi.
   * Hari ini PO tampil di sub-tab **Shipped**, dan **besok otomatis berpindah ke sub-tab Archive**.

---

## 7. Laporan, Audit Log & Pengaturan (Admin)

* **Excel (.xlsx)**: Ekspor data PO pada kategori yang sedang dibuka ke file Excel (atau CSV fallback).
* **Cetak / PDF**: Membuka pratinjau cetak laporan resmi berkop PT. Ungaran Sari Garment beserta ringkasan dan lembar tanda tangan.
* **Audit Log** *(menu **Audit** di header / menu `☰` di HP)*: Menampilkan hingga 100 aktivitas terbaru (login, buat/edit PO, verifikasi qty, karton masuk/keluar, done shipment) dalam **waktu lokal perangkat**.
* **Akun & Logo**: Tambah/hapus user Admin atau Helper lewat menu **Akun**, serta perbarui logo buyer lewat menu **Logo**.
* **Tema**: Ikon matahari/bulan untuk berganti antara **Mode Terang** dan **Mode Gelap**.
