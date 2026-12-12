# Feature Specification: Daftar Belanja Otomatis

**Feature Branch**: `005-shopping-list` (spec directory; branch is the user's choice)

**Created**: 2026-12-08

**Status**: Draft

**Input**: User description: "Daftar belanja otomatis (lihat PROJECT_BRIEF.md bagian 3 aturan 6–7
dan bagian 4). Setiap pagi pada jam yang diatur admin (default 07.00 WIB) sistem membuat daftar
belanja hari itu dari semua barang aktif di bawah par level, semua lokasi; saran = par × 2 − stok,
dibulatkan ke atas sesuai satuan; satu daftar per tanggal, pembuatan otomatis tidak menimpa; admin
bisa membuat ulang manual tanpa menimpa barang yang sudah diubah/dicentang; dikelompokkan per
lokasi; admin ubah jumlah final, tambah, hapus barang; centang sudah dibeli dengan progres, tanpa
menambah stok; status draf → selesai; riwayat hari sebelumnya hanya baca; staf melihat daftar
lokasinya tanpa bisa mengubah; halaman stok menampilkan pintasan ke daftar hari ini dan jumlah
barang kritis; Bahasa Indonesia, mobile-first. Di luar scope: export PDF/bagikan, per supplier,
saran berbasis rata-rata pemakaian, pemesanan ke supplier."

## Clarifications

### Session 2026-12-08

- Q: Apa arti "dibulatkan ke atas sesuai satuan"? → A: Bilangan bulat ke atas untuk satuan hitung
  (pcs, btl, pak); kg, g, L, ml dibulatkan ke atas pada 2 desimal.
- Q: Apakah barang yang dihapus admin muncul lagi saat daftar dibuat ulang? → A: Tidak; hapus
  adalah keputusan admin untuk hari itu. Admin bisa menambahkannya lagi secara manual.
- Q: Kolom "stok sekarang" menampilkan angka yang mana? → A: Stok saat daftar (atau baris) dibuat;
  angka tetap sampai daftar dibuat ulang.
- Q: Dari mana admin dan staf membuka halaman Daftar belanja? → A: Navbar tidak berubah; lewat
  kartu "Daftar belanja hari ini" di Beranda (admin dan staf) dan pintasan di halaman Stok.
- Q: Bolehkah daftar yang sudah ditandai selesai dibuka lagi? → A: Admin bisa "Buka lagi" daftar
  hari ini (selesai → draf); daftar hari sebelumnya tetap hanya baca.

### Session 2026-12-12

- Q: Siapa yang boleh mengubah daftar belanja setelah ada peran supervisor (PROJECT_BRIEF bagian 2)?
  → A: Admin dan supervisor ("pengelola daftar") boleh semua perubahan daftar; jam pembuatan tetap
  hanya admin. Staf tetap hanya baca. Peran supervisor sendiri dibuat di fitur 006; fitur ini
  memeriksa hak lewat satu fungsi peran sehingga supervisor otomatis berhak saat peran itu ada.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Daftar belanja siap setiap pagi (Priority: P1)

Pukul 07.00 WIB sistem menyusun daftar belanja hari itu. Saat owner membuka aplikasi, daftar sudah
ada: dikelompokkan Bar dan Kitchen, setiap baris berisi nama barang, stok sekarang, par level,
jumlah saran, dan jumlah final (awalnya sama dengan saran).

**Why this priority**: Inilah nilai utama fitur: owner tidak perlu lagi mengecek rak satu per satu.

**Independent Test**: Dengan stok contoh (sebagian barang di bawah par), jalankan pembuatan
otomatis, lalu periksa isi daftar dan jumlah sarannya terhadap rumus.

**Acceptance Scenarios**:

1. **Given** Gula pasir di Kitchen stok 2 kg, par 5 kg, **When** daftar dibuat, **Then** Gula pasir
   masuk kelompok Kitchen dengan saran 8 kg (5 × 2 − 2).
7. **Given** Sirup vanilla stok 1,5 btl, par 3 btl, dan Ayam fillet stok 1,25 kg, par 4 kg,
   **When** daftar dibuat, **Then** saran Sirup 5 btl (4,5 dibulatkan ke atas) dan Ayam 6,75 kg (tidak dibulatkan).
2. **Given** Susu UHT di Bar stok 6 btl, par 6 btl, **When** daftar dibuat, **Then** Susu UHT tidak
   masuk daftar (tidak di bawah par).
3. **Given** barang nonaktif, atau barang yang tidak lagi ada di suatu lokasi, stoknya di bawah
   par, **When** daftar dibuat, **Then** barang itu tidak masuk daftar lokasi tersebut.
4. **Given** satu barang di bawah par di Bar dan di Kitchen, **When** daftar dibuat, **Then** barang
   itu muncul dua kali, sekali di tiap kelompok lokasi, dengan sarannya masing-masing.
5. **Given** daftar hari ini sudah ada, **When** jadwal pagi berjalan lagi, **Then** tidak ada
   daftar kedua dan isi daftar yang ada tidak berubah.
6. **Given** tidak ada barang di bawah par, **When** daftar dibuat, **Then** daftar hari itu tetap
   ada dan menampilkan "Semua stok aman, tidak ada yang perlu dibeli".

---

### User Story 2 - Admin meninjau dan menyesuaikan daftar (Priority: P1)

Owner mengubah jumlah final (misalnya membulatkan ke ukuran kemasan), menambah barang yang belum
di bawah par tetapi ingin dibeli, dan menghapus barang yang tidak jadi dibeli hari ini.

**Why this priority**: Saran otomatis tidak selalu pas; tanpa penyesuaian daftar tidak bisa
dipakai untuk belanja.

**Independent Test**: Pada daftar hari ini, ubah satu jumlah final, tambah satu barang, hapus satu
barang, lalu muat ulang dan pastikan semua perubahan tersimpan.

**Acceptance Scenarios**:

1. **Given** Gula pasir saran 8 kg, **When** admin mengisi jumlah final 10, **Then** baris
   menampilkan saran 8 dan final 10, dan tetap begitu setelah dimuat ulang.
2. **Given** Biji kopi tidak di daftar, **When** admin menambahkan Biji kopi untuk Bar dengan
   jumlah 2 kg, **Then** barang itu muncul di kelompok Bar dengan tanda "ditambah manual" dan
   tanpa jumlah saran.
3. **Given** Bawang merah ada di daftar, **When** admin menghapusnya, **Then** barang hilang dari
   daftar hari itu.
4. **Given** admin sudah mengubah Gula pasir dan menghapus Bawang merah, **When** admin menekan
   "Buat ulang daftar", **Then** barang yang belum disentuh dihitung ulang dari stok terkini,
   Gula pasir tetap 10, dan Bawang merah tidak muncul lagi walau masih di bawah par.
5. **Given** jumlah final diisi 0, huruf, atau angka negatif, **When** disimpan, **Then** ditolak
   dengan pesan "Jumlah harus lebih dari 0, maksimal 2 desimal".

---

### User Story 3 - Mencentang barang saat belanja (Priority: P2)

Di pasar, owner mencentang barang yang sudah dibeli dan melihat progres "x dari y sudah dibeli".
Setelah selesai belanja, owner menandai daftar selesai.

**Why this priority**: Membantu saat belanja, tetapi daftar sudah berguna tanpa centang.

**Independent Test**: Centang dua dari lima barang, pastikan progres "2 dari 5 sudah dibeli" dan
stok kedua barang tidak berubah; tandai selesai lalu pastikan daftar tidak bisa diubah lagi.

**Acceptance Scenarios**:

1. **Given** daftar berisi 5 barang, **When** admin mencentang 2, **Then** tampil "2 dari 5 sudah
   dibeli", dan stok kedua barang tidak berubah.
2. **Given** barang tercentang, **When** admin menghapus centangnya, **Then** progres turun lagi.
3. **Given** daftar berstatus draf, **When** admin menekan "Tandai selesai", **Then** status menjadi
   selesai beserta siapa dan kapan, dan daftar menjadi hanya baca.
4. **Given** masih ada barang belum dicentang, **When** admin menandai selesai, **Then** sistem
   meminta konfirmasi "{n} barang belum dicentang. Tandai selesai?".
5. **Given** daftar hari ini berstatus selesai, **When** admin menekan "Buka lagi", **Then** status
   kembali draf (centang dan jumlah tetap) dan daftar bisa diubah lagi; daftar kemarin tidak punya
   tombol ini.

---

### User Story 4 - Staf melihat daftar lokasinya (Priority: P2)

Staf Bar membuka daftar belanja hari ini dan hanya melihat kelompok Bar, tanpa tombol ubah,
tambah, hapus, atau centang.

**Why this priority**: Staf perlu tahu barang apa yang akan datang, tetapi keputusan beli ada di
owner.

**Independent Test**: Masuk sebagai staf Bar, buka daftar hari ini, pastikan hanya kelompok Bar
tampil dan semua upaya mengubah ditolak.

**Acceptance Scenarios**:

1. **Given** daftar berisi barang Bar dan Kitchen, **When** staf Bar membukanya, **Then** hanya
   barang Bar yang tampil, dengan status centangnya, tanpa kontrol ubah.
2. **Given** staf Bar, **When** mencoba mengubah jumlah, menambah, menghapus, mencentang, membuat
   ulang, atau menandai selesai (lewat cara apa pun), **Then** semua ditolak dan daftar tidak
   berubah.

---

### User Story 5 - Pintasan di halaman Stok dan riwayat (Priority: P3)

Halaman Stok menampilkan pintasan "Daftar belanja hari ini · {n} barang kritis". Admin bisa
membuka daftar hari-hari sebelumnya untuk dibaca.

**Why this priority**: Mempermudah akses dan pengecekan, bukan inti pembuatan daftar.

**Independent Test**: Buka halaman Stok, ketuk pintasan, sampai di daftar hari ini; buka riwayat,
pilih tanggal kemarin, pastikan tampil tanpa kontrol ubah.

**Acceptance Scenarios**:

1. **Given** 3 barang kritis di lokasi yang sedang dilihat, **When** halaman Stok dibuka, **Then**
   tampil pintasan "Daftar belanja hari ini · 3 barang kritis" yang membuka daftar hari ini.
2. **Given** daftar kemarin (draf atau selesai), **When** admin membukanya dari riwayat, **Then**
   isi tampil lengkap dengan status centang, tanpa kontrol ubah.
3. **Given** belum ada daftar untuk hari ini (sebelum jam pembuatan), **When** admin membuka daftar
   hari ini, **Then** tampil "Daftar hari ini dibuat otomatis pukul {jam}" dan tombol "Buat
   sekarang".

### Edge Cases

- Jadwal pagi terlewat (server mati pada jam itu): saat admin membuka daftar hari ini setelah jam
  pembuatan dan daftar belum ada, sistem membuatnya saat itu juga.
- Admin mengubah jam pembuatan setelah daftar hari ini sudah ada: daftar hari ini tidak berubah;
  jam baru berlaku mulai besok.
- Stok berubah setelah daftar dibuat: kolom stok tetap menampilkan stok saat baris dibuat, dan
  jumlah saran tidak berubah, kecuali daftar dibuat ulang (baris yang belum disentuh).
- Barang dinonaktifkan atau dilepas dari lokasi setelah masuk daftar hari ini: baris tetap ada
  (daftar adalah rencana belanja), saat dibuat ulang baris yang belum disentuh hilang.
- Stok negatif: saran tetap par × 2 − stok, jadi lebih besar dari par × 2.
- Par level 0: barang tidak pernah di bawah par, jadi tidak masuk otomatis (tetap bisa ditambah
  manual).
- Menambah barang yang sudah ada di kelompok lokasi yang sama: ditolak dengan pesan "Barang sudah
  ada di daftar"; admin mengubah jumlahnya saja.
- Dua admin mengubah baris yang sama: perubahan terakhir yang berlaku.
- Daftar berstatus selesai: tidak bisa diubah, dicentang, atau dibuat ulang sampai admin membukanya
  lagi (hanya daftar hari ini).
- Daftar hari sebelumnya yang masih draf: hanya baca; tidak dibawa ke hari ini.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Sistem MUST membuat daftar belanja satu kali per tanggal (WIB) pada jam yang diatur
  admin, default 07.00 WIB.
- **FR-002**: Daftar otomatis MUST berisi tepat setiap pasangan barang–lokasi yang barangnya aktif,
  terdaftar aktif di lokasi itu, dan stok terkininya di bawah par level (stok < par), dari semua
  lokasi.
- **FR-003**: Jumlah saran MUST = par level × 2 − stok terkini, dibulatkan ke atas: ke bilangan bulat untuk pcs, btl, pak; ke 2 desimal untuk kg, g, L, ml.
  Jumlah final awalnya sama dengan saran.
- **FR-004**: Sistem MUST menjamin paling banyak satu daftar per tanggal; pembuatan otomatis MUST
  tidak mengubah daftar yang sudah ada.
- **FR-005**: Pengelola daftar MUST bisa membuat ulang daftar hari ini selama berstatus draf. Baris yang sudah
  diubah jumlahnya, dicentang, atau ditambah manual MUST tetap; baris otomatis yang belum disentuh
  dihitung ulang dari stok terkini (ditambah, diperbarui, atau dihilangkan). Barang yang dihapus
  pengelola daftar hari itu MUST tidak ditambahkan kembali oleh pembuatan ulang.
- **FR-006**: Daftar MUST dikelompokkan per lokasi (Bar, Kitchen); setiap baris menampilkan nama
  barang, satuan, stok (saat baris dibuat atau terakhir dibuat ulang), par level, jumlah saran (kosong untuk barang manual), dan jumlah
  final.
- **FR-007**: Pengelola daftar MUST bisa mengubah jumlah final (> 0, maksimal 2 desimal), menambah barang aktif
  lokasi itu yang belum ada di kelompoknya, dan menghapus baris, selama daftar berstatus draf.
- **FR-008**: Pengelola daftar MUST bisa mencentang dan menghapus centang "sudah dibeli" per baris; tampilan
  menunjukkan "{x} dari {y} sudah dibeli". Mencentang MUST tidak mengubah stok.
- **FR-009**: Status daftar MUST draf → selesai; menandai selesai mencatat siapa dan kapan, dan
  daftar selesai tidak bisa diubah. Jika ada baris belum dicentang, sistem meminta konfirmasi.
  Pengelola daftar MUST bisa membuka lagi daftar hari ini (selesai → draf, isi tetap, siapa/kapan selesai
  dikosongkan); daftar tanggal sebelumnya MUST tetap hanya baca apa pun statusnya.
- **FR-010**: Pengelola daftar MUST bisa melihat daftar tanggal-tanggal sebelumnya, hanya baca, terbaru lebih
  dulu.
- **FR-011**: Staf MUST bisa melihat daftar (hari ini dan sebelumnya) hanya untuk lokasinya dan MUST
  tidak bisa mengubah apa pun pada daftar, ditegakkan oleh sistem, bukan hanya disembunyikan di
  tampilan.
- **FR-012**: Admin MUST bisa mengatur jam pembuatan (jam:menit WIB); perubahan berlaku mulai
  pembuatan berikutnya.
- **FR-013**: Jika daftar hari ini belum ada setelah jam pembuatan lewat, sistem MUST membuatnya
  saat daftar hari ini dibuka; sebelum jam itu pengelola daftar bisa menekan "Buat sekarang".
- **FR-014**: Halaman Stok MUST menampilkan pintasan ke daftar belanja hari ini beserta jumlah
  barang kritis lokasi yang sedang dilihat. Beranda (admin dan staf) MUST menampilkan kartu "Daftar
  belanja hari ini" dengan progres "{x} dari {y} sudah dibeli" (staf: baris lokasinya saja), atau
  "Dibuat otomatis pukul {jam}" jika belum ada. Navbar tidak berubah.
- **FR-015**: Setiap daftar MUST menyimpan kapan dibuat, oleh jadwal atau pengelola siapa, kapan
  terakhir dibuat ulang, dan siapa/kapan menandai selesai; setiap baris menyimpan siapa terakhir
  mengubahnya.
- **FR-016**: Semua teks MUST Bahasa Indonesia; tampilan mobile-first dengan checkbox dan input
  jumlah berukuran sentuh minimal 44 px.

### Key Entities

- **Daftar belanja**: satu per tanggal; status draf/selesai; kapan dan oleh siapa dibuat, dibuat
  ulang, dan diselesaikan.
- **Barang yang dihapus**: catatan barang–lokasi yang dihapus admin dari daftar hari itu, supaya
  tidak muncul lagi saat dibuat ulang.
- **Baris daftar**: satu barang di satu lokasi dalam satu daftar; stok dan par saat dibuat, jumlah
  saran (kosong jika manual), jumlah final, asal (otomatis/manual), sudah diubah admin atau belum,
  sudah dibeli atau belum, siapa terakhir mengubah.
- **Pengaturan jam pembuatan**: satu nilai jam:menit WIB untuk seluruh cafe, default 07.00.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Daftar otomatis berisi tepat semua barang aktif di bawah par level di setiap lokasi
  dengan jumlah saran sesuai rumus, dan tidak ada barang lain, dibuktikan dengan test otomatis.
- **SC-002**: Menjalankan pembuatan otomatis berulang (termasuk bersamaan) untuk satu tanggal selalu
  menghasilkan satu daftar, dan membuat ulang tidak menimpa baris yang diubah, dicentang, atau
  ditambah admin, dibuktikan dengan test otomatis.
- **SC-003**: Setiap upaya staf mengubah daftar belanja ditolak dan staf tidak bisa membaca baris
  lokasi lain, dibuktikan dengan test otomatis.
- **SC-004**: Owner bisa meninjau dan menyesuaikan daftar 15 barang (mengubah beberapa jumlah dan
  mencentang) dalam < 3 menit di HP.
- **SC-005**: Pada hari kerja biasa, daftar hari ini sudah tersedia saat owner membuka aplikasi
  setelah jam pembuatan, tanpa langkah manual.

## Assumptions

- "Pengelola daftar" = admin (owner) atau supervisor; merekalah yang mengubah daftar. Pengaturan
  jam pembuatan hanya admin. Supervisor melihat semua lokasi seperti admin. Selama peran supervisor
  belum ada (fitur 006), pengelola daftar efektif hanya admin.
- Tanggal dan jam memakai WIB, sama seperti fitur lain.
- Stok terkini dan par level memakai data yang sama dengan halaman Stok (barang kritis = stok di
  bawah par).
- Status "diekspor" dari PROJECT_BRIEF ditunda ke feature export PDF; feature ini hanya draf →
  selesai.
- Daftar hari sebelumnya tidak dibawa atau digabung ke hari ini.
- Pembuatan otomatis berjalan di sisi server tanpa perlu aplikasi dibuka.
