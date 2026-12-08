# Feature Specification: Stock Opname

**Feature Branch**: `004-stock-opname` (spec directory; branch is the user's choice)

**Created**: 2026-12-08

**Status**: Draft

**Input**: User description: "Stock opname (lihat PROJECT_BRIEF.md bagian 3–4). Staf dan admin
menghitung fisik secara berkala supaya stok sistem kembali akurat dan selisihnya terlihat. Staf
memulai sesi untuk lokasinya, admin untuk lokasi mana pun; sistem menampilkan barang aktif lokasi
itu dengan stok sistem; barang yang tidak diisi tidak dihitung (bukan nol); ringkasan sebelum
simpan; simpan mencatat pergerakan opname sebesar fisik − stok sistem; stok sistem yang dipakai
adalah stok saat disimpan; draf bisa dilanjutkan, satu draf aktif per lokasi; opname tersimpan
tidak bisa diubah; sesi menyimpan siapa, mulai, dan simpan; halaman stok menampilkan opname
terakhir; bisa diisi offline tanpa duplikasi; Bahasa Indonesia, mobile-first, input besar. Di luar
scope: jadwal/pengingat, laporan tren selisih, scan barcode, opname sebagian per kategori."

## Clarifications

### Session 2026-12-08

- Q: Siapa yang boleh melanjutkan draf yang dimulai orang lain? → A: Semua staf lokasi itu dan
  admin boleh melanjutkan dan menyimpan; sesi mencatat pemulai dan penyimpan.
- Q: Stok pembanding diambil kapan? → A: Per barang, saat jumlah fisiknya diisi; catatan yang
  dibuat sesudah barang dihitung tetap berlaku di atas hasil opname.
- Q: Bolehkah opname disimpan final saat offline? → A: Tidak; hitungan boleh diisi offline, tetapi
  Simpan opname hanya saat online ("Sambungkan internet untuk menyimpan").
- Q: Untuk hitungan yang diisi offline, stok pembandingnya diambil dari mana? → A: Stok sistem
  terakhir yang tampil di perangkat saat hitungan diisi; angka itu dikirim bersama hitungannya.
- Q: Jika dua orang mengisi hitungan barang yang sama di draf bersama, angka mana yang dipakai?
  → A: Isian terakhir yang sampai di server; setiap barang menampilkan "diisi {nama} · {jam}".
- Q: Saat online, stok pembanding diambil dari angka di layar atau stok server? → A: Stok server
  saat hitungan sampai, lalu layar diperbarui dengan angka itu; angka di layar hanya dipakai untuk
  hitungan yang diisi offline.
- Q: Siapa yang boleh membuang draf opname? → A: Pemulai draf dan admin; staf lain hanya bisa
  melanjutkannya.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Menghitung fisik dan menyamakan stok (Priority: P1)

Staf Kitchen membuka Opname, melihat semua barang aktif Kitchen beserta stok menurut sistem, lalu
mengisi jumlah fisik barang yang ia hitung. Sebelum menyimpan, ia melihat ringkasan: berapa barang
dihitung, berapa yang selisih, dan selisih plus/minus tiap barang. Setelah ia menyimpan, stok
setiap barang yang dihitung sama dengan jumlah fisiknya, dan barang yang tidak diisi tidak berubah.

**Why this priority**: inilah inti fitur. Tanpa ini stok sistem tidak bisa dikembalikan ke kenyataan.

**Independent Test**: catat beberapa pergerakan, mulai opname, isi fisik untuk sebagian barang,
simpan, lalu bandingkan halaman Stok dengan angka fisik yang diisi.

**Acceptance Scenarios**:

1. **Given** stok sistem Gula pasir 6 kg, **When** staf mengisi fisik 4,5 dan menyimpan, **Then**
   tercatat pergerakan opname −1,5 kg dan stok Gula pasir menjadi 4,5 kg.
2. **Given** stok sistem Ayam fillet 3 kg, **When** staf mengisi fisik 3, **Then** ringkasan
   menandai barang itu "sesuai" dan tidak ada pergerakan yang dicatat untuknya.
3. **Given** staf tidak mengisi Bawang merah, **When** opname disimpan, **Then** stok Bawang merah
   tidak berubah dan ringkasan menyebutnya "tidak dihitung".
4. **Given** staf mengisi fisik 0 untuk Susu UHT yang stok sistemnya 2 L, **When** disimpan,
   **Then** tercatat opname −2 L dan stok menjadi 0 (0 adalah hitungan, bukan "tidak diisi").
5. **Given** ringkasan sedang ditampilkan, **When** staf menekan "Kembali", **Then** semua angka
   yang sudah diisi tetap ada dan bisa diubah.

---

### User Story 2 - Draf dan melanjutkan nanti (Priority: P2)

Staf menghitung sebagian barang, lalu harus melayani tamu. Ia meninggalkan opname dan kembali
nanti; angka yang sudah diisi masih ada dan ia melanjutkan sampai selesai.

**Why this priority**: menghitung 30+ barang jarang selesai tanpa gangguan di jam kerja.

**Independent Test**: isi sebagian barang, tutup aplikasi, buka lagi, pastikan angka masih ada dan
opname bisa disimpan.

**Acceptance Scenarios**:

1. **Given** draf Kitchen berisi 12 hitungan, **When** staf membuka Opname lagi, **Then** draf
   terbuka dengan 12 hitungan itu.
2. **Given** sudah ada draf aktif untuk Bar, **When** pengguna lain membuka Opname Bar, **Then** ia
   diarahkan ke draf yang sama, bukan membuat draf kedua, dan boleh melanjutkan serta menyimpannya.
3. **Given** draf aktif, **When** pemulainya (atau admin) memilih "Buang draf" dan mengonfirmasi,
   **Then** draf hilang tanpa mengubah stok, dan opname baru bisa dimulai.

---

### User Story 3 - Opname terakhir terlihat di halaman Stok (Priority: P3)

Staf dan admin melihat di halaman Stok kapan opname terakhir disimpan untuk lokasi itu dan oleh
siapa, sehingga tahu seberapa bisa dipercaya angka stoknya.

**Why this priority**: informasi pendukung; nilai utamanya ada di US1.

**Independent Test**: simpan opname, buka halaman Stok lokasi itu, cek tanggal dan nama.

**Acceptance Scenarios**:

1. **Given** opname Bar disimpan oleh Rina hari ini 10.15, **When** halaman Stok Bar dibuka,
   **Then** tampil "Opname terakhir hari ini 10.15 · Rina".
2. **Given** lokasi belum pernah diopname, **When** halaman Stok dibuka, **Then** tampil "Belum
   pernah opname".

---

### User Story 4 - Mengisi opname saat sinyal putus (Priority: P2)

Gudang kitchen sering tanpa sinyal. Staf tetap bisa mengisi jumlah fisik; angka tersimpan di
perangkat dan terkirim saat online, tanpa hilang dan tanpa tercatat dua kali.

**Why this priority**: prinsip konstitusi IV (Tahan Koneksi Lemah); opname dilakukan di area yang
sinyalnya paling buruk.

**Independent Test**: matikan koneksi, isi beberapa hitungan, nyalakan lagi, pastikan hitungan
sampai di draf tepat satu kali.

**Acceptance Scenarios**:

1. **Given** perangkat offline, **When** staf mengisi 8 hitungan, **Then** hitungan tetap ada
   setelah aplikasi ditutup dan dibuka lagi, dan UI menandai "belum terkirim".
2. **Given** hitungan belum terkirim, **When** perangkat online lagi, **Then** hitungan terkirim
   otomatis dan tanda "belum terkirim" hilang; mengirim ulang hitungan yang sama tidak membuat
   duplikat.
3. **Given** perangkat offline, **Then** Simpan opname tidak tersedia dengan pesan
   "Sambungkan internet untuk menyimpan", sementara hitungan tetap bisa diisi.

---

### Edge Cases

- Ada catatan masuk/keluar untuk sebuah barang sesudah fisiknya dihitung: stok pembanding barang
  itu tetap stok saat hitungannya diterima server, jadi catatan sesudahnya tetap berlaku di atas hasil opname
  (contoh: hitung Gula 4 kg pukul 09.00 saat sistem 5, Keluar 1 kg pukul 09.30, simpan 10.00 →
  opname −1, stok akhir 3 kg). Catatan sebelum barang dihitung sudah termasuk dalam pembanding.
- Hitungan sebuah barang diubah: stok pembanding ikut diperbarui ke stok saat diubah.
- Dua orang mengisi barang yang sama di draf bersama: isian yang terakhir sampai di server yang
  dipakai (beserta stok pembandingnya); barang menampilkan "diisi {nama} · {jam}" sehingga orang
  lain tahu barang itu sudah dihitung.
- Hitungan diisi offline: stok pembanding adalah stok sistem terakhir yang tampil di perangkat saat
  hitungan diisi, dikirim bersama hitungannya; tidak bergantung pada jam perangkat. Catatan dari
  perangkat lain yang belum terlihat saat itu ikut tertimpa oleh hasil opname untuk barang itu.
- Barang baru diaktifkan di lokasi selama draf terbuka: muncul di daftar sebagai belum dihitung.
- Barang dinonaktifkan atau dilepas dari lokasi selama draf: hitungannya diabaikan saat disimpan
  dan ringkasan menyebutnya.
- Jumlah fisik negatif, lebih dari 2 desimal, atau di atas 9 999 999: ditolak dengan pesan.
- Semua barang dibiarkan kosong: Simpan tidak tersedia ("Belum ada barang yang dihitung").
- Dua orang menekan Simpan untuk draf yang sama hampir bersamaan: hanya satu yang tercatat, yang
  lain mendapat pesan bahwa opname sudah disimpan.
- Staf dipindah lokasi atau dinonaktifkan saat draf terbuka: ia tidak bisa lagi menyimpan draf itu.
- Stok sistem saat ini negatif (dari Keluar yang dikonfirmasi): opname menyamakan ke angka fisik
  seperti biasa.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Staf MUST bisa memulai opname hanya untuk lokasinya; admin MUST bisa memulai untuk
  lokasi mana pun. Permintaan staf untuk lokasi lain MUST ditolak di server, bukan hanya
  disembunyikan di UI.
- **FR-002**: Sesi opname MUST menampilkan semua barang aktif yang dipakai di lokasi itu dengan
  nama, satuan, stok menurut sistem, dan kolom jumlah fisik; dengan pencarian nama.
- **FR-003**: Jumlah fisik MUST ≥ 0, maksimal 2 desimal, dalam satuan barang. Kolom kosong berarti
  "tidak dihitung", berbeda dengan 0.
- **FR-004**: Input jumlah fisik MUST besar dan mudah diketuk (area tap ≥ 44px, keyboard angka,
  pindah ke barang berikutnya tanpa menutup keyboard).
- **FR-005**: Sebelum menyimpan, sistem MUST menampilkan ringkasan: jumlah barang dihitung, jumlah
  barang selisih, jumlah tidak dihitung, dan per barang selisih: stok sistem, fisik, selisih (+/−).
- **FR-006**: Saat disimpan, untuk setiap barang dihitung yang fisiknya ≠ stok sistem, sistem MUST
  mencatat satu pergerakan bertipe opname sebesar fisik − stok sistem, dalam satu kesatuan (semua
  tercatat atau tidak sama sekali). Barang tanpa selisih dan barang tidak dihitung tidak dicatat.
- **FR-007**: Stok sistem pembanding setiap barang MUST adalah stok server saat hitungannya sampai
  di server (online), atau stok yang tampil di perangkat saat hitungan diisi jika diisi offline
  (dikirim bersama hitungannya). Setelah hitungan diterima, stok sistem di layar MUST diperbarui ke
  angka pembanding itu; pergerakan sesudah waktu itu tetap berlaku di atas hasil opname.
  Ringkasan MUST menampilkan selisih yang sama dengan yang akan dicatat.
- **FR-008**: Pengguna MUST bisa meninggalkan opname dan melanjutkannya nanti sebagai draf; hanya
  boleh ada satu draf aktif per lokasi. Semua staf lokasi itu dan admin MUST bisa melanjutkan,
  mengisi, dan menyimpan draf tersebut.
- **FR-009**: Draf MUST bisa dibuang hanya oleh pemulainya atau admin, dengan konfirmasi, tanpa
  mengubah stok; permintaan buang dari staf lain MUST ditolak di server.
- **FR-010**: Opname yang sudah disimpan dan pergerakan opname-nya MUST tidak bisa diubah atau
  dihapus oleh siapa pun. Kesalahan dikoreksi dengan opname baru atau catatan masuk/keluar biasa.
- **FR-011**: Setiap sesi MUST menyimpan lokasi, siapa yang memulai, kapan mulai, siapa yang
  menyimpan, kapan disimpan, dan per barang: stok sistem pembanding, fisik, selisih.
- **FR-012**: Halaman Stok MUST menampilkan tanggal-jam opname terakhir yang disimpan untuk lokasi
  itu dan nama yang menyimpannya, atau "Belum pernah opname".
- **FR-013**: Hitungan yang diisi saat offline MUST tersimpan di perangkat, ditandai "belum
  terkirim", dan terkirim otomatis saat online tepat satu kali (pengiriman ulang tidak membuat
  duplikat). Simpan opname MUST hanya tersedia saat online dan semua hitungan sudah terkirim.
- **FR-014**: Pergerakan opname MUST ikut dalam perhitungan stok terkini seperti tipe lain dan
  tampil di "Catatan hari ini" sebagai Opname dengan selisihnya, tanpa opsi ubah/hapus.
- **FR-015**: Menu Opname MUST bisa dibuka dari navbar staf dan, untuk admin, dari halaman Stok dan
  Beranda; jika ada draf aktif, Beranda
  menampilkan "Lanjutkan opname" dengan jumlah barang yang sudah dihitung.
- **FR-016**: Semua teks dalam Bahasa Indonesia, angka memakai koma desimal.
- **FR-017**: Setiap barang yang sudah dihitung di draf MUST menampilkan siapa yang terakhir
  mengisinya dan jamnya; jika dua orang mengisi barang yang sama, isian terakhir yang sampai di
  server MUST menggantikan isian sebelumnya.

### Key Entities

- **Sesi opname**: satu penghitungan fisik untuk satu lokasi. Status draf atau disimpan; pemulai,
  waktu mulai, penyimpan, waktu simpan. Maksimal satu draf per lokasi.
- **Hitungan opname**: jumlah fisik satu barang dalam satu sesi, waktu diisi, siapa yang mengisi,
  dan stok sistem pembanding pada waktu itu; setelah disimpan juga selisihnya.
- **Pergerakan stok (tipe opname)**: catatan pergerakan yang sudah ada (feature 003) dengan tipe
  baru opname; nilainya bisa + atau −, terkait ke sesi opname-nya.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Setelah opname disimpan, stok terkini setiap barang yang dihitung sama dengan jumlah
  fisik yang diisi ditambah pergerakan yang tercatat sesudah barang itu dihitung (sama persis jika
  tidak ada), dibuktikan dengan test otomatis.
- **SC-002**: Barang yang tidak diisi tidak berubah stoknya setelah opname disimpan, dibuktikan
  dengan test otomatis.
- **SC-003**: Staf menyelesaikan opname 30 barang dalam < 10 menit (diukur dari membuka Opname
  sampai tersimpan, dengan angka fisik sudah diketahui).
- **SC-004**: Staf tidak bisa memulai, mengisi, atau menyimpan opname untuk lokasi lain,
  dibuktikan dengan test otomatis.
- **SC-005**: Hitungan yang diisi offline sampai di server tepat satu kali setelah online kembali,
  tanpa ada yang hilang, dibuktikan dengan test.
- **SC-006**: Opname yang disimpan tidak bisa diubah atau dihapus, dibuktikan dengan test.

## Assumptions

- Peran, lokasi, barang, par level, dan pergerakan stok dari feature 001–003 sudah ada; opname
  menambah tipe pergerakan baru, bukan sistem stok baru.
- Selisih opname tidak memerlukan alasan per barang; catatan opsional satu untuk seluruh sesi.
- Opname selalu mencakup seluruh barang aktif lokasi (opname sebagian per kategori di luar scope),
  tetapi barang boleh dibiarkan tidak dihitung.
- Tidak ada batas waktu draf; draf lama tetap ada sampai disimpan atau dibuang.
- "Catatan koreksi" berarti catatan Masuk/Keluar/Waste biasa dari feature 003.
- Penyimpanan offline berlaku untuk hitungan opname di feature ini; antrean offline untuk catat
  cepat (feature 003) tetap di luar scope.
- Opname tersimpan tidak menghapus catatan lama; riwayat lengkap tetap ada.
