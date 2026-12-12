# Project Brief — Log Stok Sana Sini

PWA (mobile-first) untuk mencatat barang masuk dan keluar harian di **Bar** dan **Kitchen** cafe Sana Sini, menghitung stok terkini, lalu menyusun **daftar belanja** yang bisa diekspor sebagai **PDF**.

Bahasa antarmuka: **Bahasa Indonesia**. Zona waktu: **Asia/Jakarta (WIB)**.

Referensi:

- Requirement lengkap: [https://claude.ai/artifact/ChMzRtuUU67SBRxMJxZkAe](https://claude.ai/artifact/ChMzRtuUU67SBRxMJxZkAe)
- Mockup Figma (pakai versi shadcn, baris bawah): [https://www.figma.com/design/MegKDavzoVJLiZ3snJq6S3/PWA-Log-Sana-Sini](https://www.figma.com/design/MegKDavzoVJLiZ3snJq6S3/PWA-Log-Sana-Sini)

---

## 1. Tujuan

- Stok bar dan kitchen tercatat harian (menggantikan catatan kertas/chat).
- Owner langsung tahu barang apa yang harus dibeli tanpa cek gudang manual.
- Selisih stok (hilang, rusak, terbuang) terlihat lewat stock opname.

**Di luar scope:** POS/kasir, potong stok otomatis dari penjualan/resep, akuntansi, pembayaran supplier, **pengiriman pesan lewat WhatsApp API** (berbagi PDF ke WA dilakukan manual lewat menu share HP).

## 2. Pengguna dan peran


| Peran            | Perangkat   | Hak akses                                                                                                     |
| ---------------- | ----------- | ------------------------------------------------------------------------------------------------------------- |
| `admin` (owner)  | HP + laptop | Semua lokasi; kelola barang, supplier, user, par level, pengaturan (jam daftar belanja); lihat laporan; export PDF; semua hak supervisor |
| `supervisor`     | HP          | Semua lokasi (Bar dan Kitchen); catat masuk/keluar/waste; kelola daftar belanja (ubah jumlah, tambah/hapus barang, centang sudah dibeli, buat ulang, tandai selesai, buka lagi); koreksi catatan siapa pun termasuk hari sebelumnya; simpan dan buang draf opname semua lokasi. **Tidak** bisa kelola user, barang, par level, atau pengaturan |
| `staf` (bar)     | HP/tablet   | Catat masuk/keluar/waste/opname hanya untuk lokasi Bar; lihat stok Bar                                        |
| `staf` (kitchen) | HP/tablet   | Sama, untuk lokasi Kitchen                                                                                    |


Hak akses **wajib** ditegakkan di database lewat Supabase **Row Level Security**, bukan hanya di UI.

**Supervisor** menjalankan operasional harian menggantikan owner; owner (`admin`) tetap memegang pengaturan dan kontrol data master. Supervisor tidak terikat lokasi (`location_id` null, seperti admin). Peran ini dibangun di fitur tersendiri (006); sebelum itu, hak supervisor di fitur lain dirancang lewat satu pemeriksaan peran sehingga cukup diaktifkan di 006.

## 3. Aturan bisnis inti

1. **Stok tidak disimpan sebagai angka yang di-update.** Stok terkini = `SUM(qty)` dari `stock_movements` per item per lokasi (buat view `current_stock`).
2. Tipe movement: `masuk` (+), `keluar` (−), `waste` (−), `opname` (± selisih).
3. **Opname:** staf mengisi jumlah fisik → sistem mencatat movement `opname` sebesar `fisik − stok_sistem`.
4. **Koreksi:** staf boleh edit/hapus entri miliknya **di hari yang sama**; setelah itu hanya admin atau supervisor. Hapus = soft delete (`deleted_at`), tidak pernah hapus permanen. Semua entri menyimpan `user_id` dan `created_at`.
5. **Par level** (stok minimum) disimpan per item per lokasi. Satu barang bisa ada di dua lokasi dengan stok dan par level terpisah.
6. **Saran beli (MVP):** jika `stok < par_level`, maka `qty_saran = par_level × 2 − stok`.
7. **Daftar belanja:** setiap pagi (jam diatur admin, default 07.00) `pg_cron` membuat draf `purchase_list` untuk hari itu dari semua barang di bawah par level. Admin atau supervisor bisa ubah jumlah, tambah barang manual, dan menandai item sudah dibeli; jam pembuatan hanya diatur admin. Status list: `draft` → `diekspor` → `selesai`.

## 4. Fitur

### Fase 1 — MVP pencatatan (kerjakan ini dulu)

- Login (email/password atau magic link), sesi tetap aktif di HP staf.
- Admin: CRUD user (peran admin/supervisor/staf + lokasi untuk staf), CRUD barang (nama, kategori, satuan, lokasi, par level, aktif).
- Form catat cepat: pilih tipe → cari barang → isi jumlah → simpan (≤ 3 tap).
- Halaman stok per lokasi: daftar barang, jumlah, progress terhadap par level, badge **Kritis**/**Aman**, pencarian.
- Stock opname.
- Riwayat movement per barang (filter tanggal, lokasi, tipe).
- Daftar belanja otomatis + edit + tandai sudah dibeli.

### Fase 2 — Export PDF

- Tombol **Export PDF** daftar belanja hari itu (A4, terbaca di HP). Isi: nama cafe, tanggal, tabel per lokasi (barang, sisa, jumlah beli, kotak centang kosong).
- Tombol **Bagikan** memakai Web Share API (`navigator.share` dengan file PDF); fallback ke unduh.
- Banner pengingat di halaman stok jika lokasi belum mencatat apa pun hari itu.

### Fase 3+ (jangan dikerjakan sekarang)

Supplier + lead time, saran beli berbasis rata-rata pemakaian 14 hari, daftar per supplier, riwayat PDF, konversi satuan (karton → liter), foto nota, laporan waste/selisih, export CSV/Excel.

## 5. Tech stack


| Lapisan         | Pilihan                                                      |
| --------------- | ------------------------------------------------------------ |
| Framework       | Next.js (App Router) + TypeScript                            |
| UI              | Tailwind CSS + shadcn/ui                                     |
| PWA + offline   | Serwist + IndexedDB (Dexie) untuk antrean entri saat offline |
| Database + auth | Supabase (Postgres, Auth, RLS)                               |
| Penjadwal       | Supabase `pg_cron`                                           |
| PDF             | `@react-pdf/renderer` (render di server/route handler)       |
| Berbagi         | Web Share API                                                |
| Hosting         | Netlify (free tier boleh komersial) + Supabase free tier     |


## 6. Model data

```
locations          id, nama                                   -- 'Bar', 'Kitchen'
profiles           id (= auth.users.id), nama, role ('admin'|'supervisor'|'staf'), location_id (null untuk admin dan supervisor)
items              id, nama, kategori, satuan, aktif, created_at
item_locations     item_id, location_id, par_level             -- PK (item_id, location_id)
stock_movements    id, item_id, location_id, tipe ('masuk'|'keluar'|'waste'|'opname'),
                   qty numeric (bertanda +/−), catatan, user_id, created_at, deleted_at
purchase_lists     id, tanggal (unique), status ('draft'|'diekspor'|'selesai')
purchase_list_items list_id, item_id, location_id, qty_saran, qty_final, sudah_dibeli bool
settings           nama_cafe, jam_draf_belanja
view current_stock item_id, location_id, stok, par_level, is_kritis

```

## 7. Layar

Mengikuti mockup Figma versi shadcn:

1. **Stok**: header (judul, tanggal, avatar), Tabs Bar/Kitchen (staf hanya melihat lokasinya), Alert "N barang di bawah minimum" + tombol ke daftar belanja, Card daftar stok dengan pencarian, progress, dan badge.
2. **Catat**: tipe (Masuk/Keluar/Waste), pilih barang (combobox + pencarian), jumlah (− input +) dengan pilihan cepat 0,5/1/2/5, catatan opsional, tombol Simpan yang menampilkan stok setelah disimpan. Di HP tampil sebagai **Drawer** (bottom sheet).
3. **Daftar Belanja**: checklist per lokasi, badge progres "x/y dibeli", tombol Export PDF dan Bagikan.
4. **Opname**: daftar barang per lokasi dengan input jumlah fisik.
5. **Riwayat**: list movement dengan filter.
6. **Admin**: kelola barang, par level, user, pengaturan.

Bottom nav: Stok · Belanja · Catat (tombol utama) · Opname · Riwayat.

## 8. Panduan UI

- **Mobile-first.** Target utama HP 360–430px; desktop cukup rapi untuk admin.
- Area sentuh minimal **44px** (tombol `h-11`, bukan default `h-9`).
- Font input minimal **16px** supaya iOS tidak zoom.
- Pakai **Drawer** di HP dan Dialog di desktop (`useMediaQuery`).
- Bottom nav custom dengan `pb-[env(safe-area-inset-bottom)]`.
- Jangan bergantung pada hover.
- Font: **Geist** (teks) dan **Geist Mono** (angka/jumlah).
- Token warna shadcn: `--primary: #005455` (teal Sana Sini), `--destructive: #F04E25` (oranye, untuk status kritis), sisanya default zinc/neutral. Radius `0.625rem`.

## 9. Kebutuhan non-fungsional

- Catat satu entri < 15 detik; halaman terbuka < 2 detik di HP kelas menengah (4G).
- Entri yang gagal terkirim disimpan lokal dan dikirim ulang otomatis saat online.
- HTTPS; RLS per peran dan lokasi; jejak audit (tidak ada hard delete).
- PDF selesai dibuat < 3 detik.
- Backup: jadwalkan `pg_dump` harian (misal lewat GitHub Actions), karena Supabase free tier tidak menyediakan backup.

## 10. Cara kerja yang diharapkan

1. Baca brief ini dan susun **rencana implementasi Fase 1** dulu (struktur folder, migrasi SQL + RLS, daftar halaman). Tunggu persetujuan sebelum menulis banyak kode.
2. Simpan skema sebagai migrasi Supabase (`supabase/migrations`), termasuk RLS policy dan view `current_stock`.
3. Sediakan seed data contoh (2 lokasi, ±10 barang, 3 user).
4. Kerjakan per fitur kecil, dan pastikan `npm run build` serta lint lolos di setiap langkah.

## 11. Pertanyaan terbuka (asumsikan default ini sampai diputuskan)


| Pertanyaan                                                | Default sementara                                                   |
| --------------------------------------------------------- | ------------------------------------------------------------------- |
| Frekuensi stock opname                                    | Mingguan                                                            |
| Barang setengah jadi (sirup homemade, saus) ikut dicatat? | Ya, sebagai barang biasa                                            |
| Transfer stok Kitchen ↔ Bar?                              | Belum; catat sebagai keluar di satu lokasi dan masuk di lokasi lain |
| PDF dicetak atau cukup di HP?                             | Keduanya: layout A4 yang tetap terbaca di HP                        |
