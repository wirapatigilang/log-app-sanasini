# Feature Specification: Master Barang dan Par Level

**Feature Branch**: `002-item-master-par` (spec directory; work is currently on `spec-1`)

**Created**: 2026-12-08

**Status**: Draft

**Input**: User description: "Master barang dan par level untuk aplikasi Log Stok Sana Sini (lihat
PROJECT_BRIEF.md bagian 3–4). Admin menambah, mengubah, dan menonaktifkan barang (nama, kategori,
satuan, status aktif); satu barang bisa dipakai di Bar, Kitchen, atau keduanya dengan par level
terpisah per lokasi; barang tidak pernah dihapus permanen; nama unik tanpa membedakan huruf besar
dan kecil; admin mencari dan memfilter berdasarkan nama, kategori, dan lokasi; staf melihat
barang lokasinya beserta par level tanpa bisa mengubah; setiap perubahan par level tercatat; form
tampil sebagai Drawer di HP. Di luar scope: pencatatan masuk dan keluar, stok terkini, supplier,
konversi satuan, import barang dari file."

## Clarifications

### Session 2026-12-08

- Q: Apakah satuan barang dipilih dari daftar tetap, atau admin bisa menambah satuan sendiri? →
  A: Daftar tetap di aplikasi (L, ml, kg, g, pcs, btl, pak); menambah satuan berarti mengubah
  aplikasi.
- Q: Di mana staf melihat daftar barang dan par level lokasinya, dan bagaimana admin membuka
  halaman-halaman penting? → A: Staf melihat barang di halaman Stok. Admin mendapat bottom navbar
  dengan menu Stok · Barang · User; menu avatar tinggal berisi Keluar. Staf belum mendapat navbar
  sampai menu Catat, Opname, Riwayat, dan Belanja tersedia.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Admin menambah barang dengan par level per lokasi (Priority: P1)

Owner menyiapkan daftar barang sebelum staf mulai mencatat. Ia membuka menu Barang di navbar,
menekan "Tambah barang", lalu di Drawer mengisi nama "Gula pasir", kategori "Bahan kering", satuan
kg, mencentang Bar dengan minimum 2 kg dan Kitchen dengan minimum 5 kg, lalu menyimpan. Barang itu
langsung muncul di daftar.

**Why this priority**: tanpa daftar barang, staf tidak bisa mencatat stok apa pun, dan fitur
stok kritis serta daftar belanja tidak punya data dasar.

**Independent Test**: login sebagai admin, tambah satu barang untuk dua lokasi dengan par level
berbeda, lalu pastikan barang muncul di daftar dengan par level yang benar per lokasi.

**Acceptance Scenarios**:

1. **Given** admin di halaman barang, **When** ia menambah barang dengan nama, kategori, satuan,
   dan par level untuk Bar dan Kitchen, **Then** barang tersimpan sebagai aktif dan tampil di
   daftar dengan par level masing-masing lokasi.
2. **Given** sudah ada barang "Gula Pasir", **When** admin menambah barang bernama "gula pasir",
   **Then** penyimpanan ditolak dengan pesan "Nama barang sudah dipakai".
3. **Given** form tambah barang, **When** admin tidak memilih lokasi mana pun, **Then**
   penyimpanan ditolak dengan pesan bahwa minimal satu lokasi harus dipilih.
4. **Given** form tambah barang, **When** par level diisi angka negatif atau bukan angka, **Then**
   penyimpanan ditolak dengan pesan yang menjelaskan isian yang salah.

---

### User Story 2 - Admin mengubah dan menonaktifkan barang (Priority: P1)

Kitchen berhenti memakai santan instan. Owner membuka barang itu, menonaktifkannya, dan barang itu
hilang dari pilihan staf. Untuk gula, owner menaikkan minimum di Kitchen dari 5 kg ke 8 kg; sistem
mencatat siapa yang mengubah, kapan, dan bahwa nilai lamanya 5 kg.

**Why this priority**: daftar barang berubah seiring menu; tanpa ubah dan nonaktifkan, daftar
cepat tidak akurat, sementara riwayat harus tetap utuh (Constitution I).

**Independent Test**: ubah par level satu barang, nonaktifkan barang lain, lalu pastikan
catatan perubahan berisi nilai lama dan barang nonaktif tidak muncul di daftar staf tetapi masih
ada di daftar admin dengan filter "Nonaktif".

**Acceptance Scenarios**:

1. **Given** barang aktif dengan par level Kitchen 5 kg, **When** admin mengubahnya menjadi 8 kg,
   **Then** par level baru berlaku dan tercatat perubahan berisi pengubah, waktu, nilai lama 5,
   dan nilai baru 8.
2. **Given** barang aktif, **When** admin menonaktifkannya, **Then** barang tidak muncul di daftar
   barang staf dan tidak bisa dipilih untuk pencatatan, tetapi data dan catatannya tetap ada.
3. **Given** barang nonaktif, **When** admin mengaktifkannya kembali, **Then** barang muncul lagi
   di daftar staf lokasinya dengan par level terakhirnya.
4. **Given** barang dipakai di Bar dan Kitchen, **When** admin melepas Bar dari barang itu,
   **Then** barang tidak lagi muncul di daftar Bar, tetap muncul di Kitchen, dan par level Bar
   terakhir tetap tersimpan di catatan perubahan.
5. **Given** admin di halaman barang, **When** ia mencari bagian nama dan memfilter kategori,
   lokasi, atau status, **Then** daftar hanya menampilkan barang yang cocok dengan semua filter.

---

### User Story 3 - Staf melihat barang lokasinya tanpa bisa mengubah (Priority: P2)

Staf Bar membuka halaman Stok di HP-nya untuk mengecek minimum sirup sebelum shift. Ia hanya
melihat barang aktif di Bar beserta kategori dan par level Bar, tanpa tombol ubah. Barang Kitchen tidak
terlihat sama sekali.

**Why this priority**: staf perlu tahu batas minimum, tetapi daftar barang dan par level adalah
keputusan owner; batas ini harus aman walaupun staf mencoba di luar aplikasi (Constitution II).

**Independent Test**: login sebagai staf Bar, pastikan daftar hanya berisi barang aktif Bar
dengan par level Bar; lalu coba ubah barang atau par level langsung ke server dan pastikan
ditolak.

**Acceptance Scenarios**:

1. **Given** staf Bar sudah login, **When** ia membuka halaman Stok, **Then** ia melihat hanya
   barang aktif yang dipakai di Bar beserta par level Bar, tanpa aksi tambah, ubah, atau
   nonaktifkan.
2. **Given** staf Bar sudah login, **When** ia meminta data barang atau par level Kitchen
   langsung ke server, **Then** ia tidak menerima data Kitchen.
3. **Given** staf sudah login, **When** ia mencoba menambah, mengubah, atau menonaktifkan barang
   atau par level langsung ke server, **Then** permintaan ditolak dan tidak ada data yang berubah.
4. **Given** staf sudah login, **When** ia membuka alamat halaman pengelolaan barang secara
   langsung, **Then** ia diarahkan ke halaman Stok lokasinya.

---

### Edge Cases

- Nama dengan spasi di awal atau akhir ("  Gula pasir ") disimpan tanpa spasi tersebut dan
  dicek keunikannya setelah dirapikan.
- Nama sama dengan barang **nonaktif**: ditolak dengan pesan "Nama barang sudah dipakai";
  admin diarahkan untuk mengaktifkan kembali barang lama.
- Par level 0: diizinkan, artinya barang dipakai di lokasi itu tanpa batas minimum (tidak pernah
  ditandai kritis).
- Par level desimal (misal 0,5 kg): diizinkan sampai dua angka di belakang koma; koma dan titik
  sama-sama diterima sebagai pemisah desimal.
- Admin melepas satu-satunya lokasi barang: ditolak; untuk berhenti memakai barang sepenuhnya,
  admin menonaktifkannya.
- Satuan barang diubah: diizinkan dan tercatat; par level tetap angkanya dan dibaca dalam satuan
  baru.
- Dua admin mengubah barang yang sama hampir bersamaan: perubahan terakhir yang tersimpan
  berlaku, dan keduanya tercatat di catatan perubahan.
- Daftar kosong atau pencarian tanpa hasil: tampil pesan "Belum ada barang" atau "Barang tidak
  ditemukan".

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Admin MUST bisa menambah barang dengan nama, kategori, satuan, dan minimal satu
  lokasi pemakaian (Bar dan/atau Kitchen) beserta par level untuk setiap lokasi yang dipilih.
  Barang baru berstatus aktif.
- **FR-002**: Nama barang MUST wajib diisi (1–80 karakter setelah spasi di awal dan akhir
  dibuang) dan unik di antara semua barang, aktif maupun nonaktif, tanpa membedakan huruf besar
  dan kecil.
- **FR-003**: Kategori MUST wajib diisi (1–40 karakter). Saat mengisi, admin MUST bisa memilih
  dari kategori yang sudah dipakai atau mengetik kategori baru.
- **FR-004**: Satuan MUST dipilih dari daftar tetap: L, ml, kg, g, pcs, btl, pak. Admin MUST NOT
  bisa mengetik satuan lain; menambah satuan ke daftar adalah perubahan aplikasi.
- **FR-005**: Par level MUST berupa angka ≥ 0 dengan maksimal dua angka desimal, disimpan
  terpisah per barang per lokasi.
- **FR-006**: Admin MUST bisa mengubah nama, kategori, satuan, lokasi pemakaian, dan par level
  barang, dengan aturan validasi yang sama seperti saat menambah.
- **FR-007**: Admin MUST bisa menonaktifkan dan mengaktifkan kembali barang. Barang dan par
  level MUST NOT bisa dihapus permanen (Constitution I).
- **FR-008**: Barang nonaktif MUST NOT muncul di daftar barang staf maupun di pilihan barang
  untuk pencatatan, tetapi MUST tetap tersimpan dan terbaca untuk riwayat dan catatan yang
  merujuknya.
- **FR-009**: Melepas lokasi dari barang MUST menghentikan pemakaian barang itu di lokasi
  tersebut tanpa menghapus par level terakhirnya dari catatan perubahan; minimal satu lokasi
  MUST tetap terpilih.
- **FR-010**: Setiap pembuatan barang, perubahan nama, kategori, satuan, status aktif, lokasi
  pemakaian, dan par level MUST mencatat siapa yang mengubah, kapan, nilai lama, dan nilai baru
  (Constitution I). Catatan ini hanya disimpan; layar untuk melihatnya di luar scope feature ini.
- **FR-011**: Admin MUST bisa mencari barang berdasarkan bagian nama (tanpa membedakan huruf
  besar dan kecil) dan memfilter berdasarkan kategori, lokasi, dan status aktif; semua filter
  yang dipilih MUST berlaku bersamaan.
- **FR-012**: Staf MUST hanya bisa melihat barang aktif yang dipakai di lokasinya beserta par
  level lokasinya; barang dan par level lokasi lain MUST NOT terbaca oleh staf, termasuk lewat
  permintaan yang tidak berasal dari aplikasi (Constitution II).
- **FR-013**: Staf MUST NOT bisa menambah, mengubah, menonaktifkan, atau mengaktifkan barang
  maupun par level; aturan ini MUST ditegakkan di server.
- **FR-014**: Halaman dan aksi pengelolaan barang MUST hanya bisa diakses admin; staf yang
  membuka alamatnya diarahkan ke halaman Stok lokasinya.
- **FR-016**: Staf MUST melihat daftar barang lokasinya (nama, kategori, par level) di halaman
  Stok. Admin di halaman Stok MUST melihat daftar yang sama untuk lokasi yang dipilih di tab.
- **FR-017**: Admin MUST punya bottom navbar dengan menu Stok, Barang, dan User, area sentuh
  minimal 44px, dan menu halaman aktif ditandai. Menu avatar untuk admin hanya berisi Keluar.
  Staf belum mendapat navbar di feature ini.
- **FR-015**: Di HP, form tambah dan ubah barang MUST tampil sebagai Drawer dari bawah layar.
  Semua teks MUST dalam Bahasa Indonesia, layar dirancang untuk lebar 360–430px dengan area
  sentuh minimal 44px dan teks input minimal 16px (Constitution III).

### Key Entities

- **Barang**: sesuatu yang distok cafe. Punya nama (unik tanpa membedakan huruf besar dan
  kecil), kategori, satuan, dan status aktif/nonaktif. Tidak pernah dihapus.
- **Par level barang per lokasi**: batas minimum satu barang di satu lokasi (Bar atau
  Kitchen). Keberadaannya menandakan barang dipakai di lokasi itu; bisa dihentikan tanpa dihapus.
- **Catatan perubahan barang**: siapa mengubah barang mana, apa yang diubah (dibuat, nama,
  kategori, satuan, status, lokasi, par level), nilai lama, nilai baru, dan kapan.
- **Lokasi** dan **User**: dari feature 001 (akses per peran dan lokasi).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Admin bisa menambah satu barang baru dengan par level untuk dua lokasi dalam
  kurang dari 1 menit di HP.
- **SC-002**: Test otomatis membuktikan staf tidak bisa menambah, mengubah, atau menonaktifkan
  barang maupun par level, dan tidak bisa membaca barang atau par level lokasi lain: 0 perubahan
  dan 0 data bocor.
- **SC-003**: Barang nonaktif tidak muncul di daftar dan pilihan barang staf, dan tetap bisa
  dibaca beserta catatan perubahannya: dibuktikan dengan test.
- **SC-004**: Setiap perubahan par level menghasilkan tepat satu catatan berisi pengubah, waktu,
  nilai lama, dan nilai baru: dibuktikan dengan test.
- **SC-005**: Dengan 500 barang, hasil pencarian dan filter di daftar admin tampil dalam
  kurang dari 1 detik setelah admin selesai mengetik di HP kelas menengah.

## Assumptions

- Feature 001 (login, peran admin/staf, lokasi Bar dan Kitchen) sudah tersedia dan dipakai apa
  adanya.
- Jumlah barang satu cafe diperkirakan di bawah 500.
- Kategori adalah teks bebas dengan saran dari kategori yang sudah ada; tidak ada layar khusus
  untuk mengelola kategori.
- Daftar satuan tetap (L, ml, kg, g, pcs, btl, pak) cukup untuk MVP; menambah satuan atau
  mengonversi antarsatuan di luar scope.
- Daftar barang di halaman Stok pada feature ini adalah tampilan baca saja tanpa jumlah stok;
  jumlah, badge Kritis/Aman, dan progress terhadap par level ditambahkan di feature pencatatan
  stok.
- "Riwayat" yang merujuk barang nonaktif berasal dari feature berikutnya; di feature ini cukup
  dipastikan barang nonaktif dan catatan perubahannya tetap tersimpan dan terbaca.
- Di layar yang lebih lebar dari HP, form boleh tampil sebagai dialog.
- Di luar scope: pencatatan masuk dan keluar, stok terkini, supplier, konversi satuan, import
  barang dari file, layar catatan perubahan barang.
