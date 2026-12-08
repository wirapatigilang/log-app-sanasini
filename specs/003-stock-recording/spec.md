# Feature Specification: Pencatatan Stok Cepat dan Halaman Stok

**Feature Branch**: `003-stock-recording` (spec directory; work is currently on `main`)

**Created**: 2026-12-08

**Status**: Draft

**Input**: User description: "Pencatatan stok cepat dan halaman stok per lokasi (lihat
PROJECT_BRIEF.md bagian 3, 4 Fase 1, 6, 7 layar 1–2, dan 9). Staf mencatat masuk, keluar, dan
waste secepat mungkin dan melihat stok terkini lokasinya beserta barang di bawah par level; admin
melihat stok kedua lokasi. Stok = jumlah semua pergerakan; form catat cepat ≤ 3 tap sebagai Drawer;
staf hanya untuk lokasinya dan barang aktif di lokasinya; jumlah > 0 dengan maksimal 2 desimal;
koreksi oleh staf hanya untuk catatan miliknya di hari yang sama, setelah itu hanya admin; hapus =
soft delete; halaman stok dengan stok, satuan, progress terhadap par, badge Kritis/Aman, pencarian,
dan alert jumlah barang di bawah minimum. Di luar scope: opname, riwayat dengan filter, daftar
belanja, simpan offline, export PDF."

## Clarifications

### Session 2026-12-08

- Q: Apakah Keluar/Waste yang membuat stok negatif ditolak atau diperbolehkan? → A: Diperbolehkan,
  dengan peringatan "Stok jadi −X, cek lagi" yang harus dikonfirmasi sebelum disimpan.
- Q: Di mana staf menemukan catatannya hari ini untuk dikoreksi? → A: Daftar "Catatan saya hari
  ini" di halaman Stok; ketuk satu catatan untuk mengubah atau menghapusnya.
- Q: Bagaimana staf membuka Catat? → A: Navbar staf dengan Stok dan Catat (tombol tengah); menu
  lain ditambahkan saat fiturnya ada.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Staf mencatat pemakaian atau barang masuk dalam 3 tap (Priority: P1)

Rina, staf Kitchen, baru memakai 1 kg ayam fillet. Ia membuka Catat, tipe "Keluar" sudah
terpilih, mengetik "ay" lalu memilih "Ayam fillet", menekan pilihan cepat "1", lalu Simpan.
Drawer menampilkan "Tersimpan · stok Ayam fillet sekarang 3 kg". Saat supplier datang, ia
mencatat "Masuk" 5 kg dengan cara yang sama.

**Why this priority**: pencatatan adalah sumber semua angka stok; tanpa ini halaman stok,
stok kritis, dan daftar belanja tidak punya data.

**Independent Test**: login sebagai staf Kitchen, catat Masuk 5 lalu Keluar 1 untuk satu barang,
dan pastikan stok barang itu bertambah 4 dari sebelumnya.

**Acceptance Scenarios**:

1. **Given** staf Kitchen membuka Catat, **When** ia memilih barang Kitchen, jumlah 1, lalu
   Simpan dengan tipe Keluar, **Then** catatan tersimpan atas namanya untuk lokasi Kitchen dan
   Drawer menampilkan stok terbaru barang itu.
2. **Given** form Catat, **When** tipe Masuk dipilih dan jumlah 5 disimpan, **Then** stok barang
   bertambah 5; untuk Keluar atau Waste stok berkurang sebesar jumlahnya.
3. **Given** form Catat, **When** jumlah 0, negatif, kosong, atau lebih dari 2 desimal, **Then**
   penyimpanan ditolak dengan pesan yang menjelaskan isian yang salah.
4. **Given** staf Bar, **When** ia mencari barang di Catat, **Then** hanya barang aktif yang
   dipakai di Bar yang muncul.
5. **Given** stok Gula pasir di Bar 1 kg, **When** staf mencatat Keluar 2 kg, **Then**
   form menampilkan peringatan "Stok Gula pasir jadi −1 kg, cek lagi" dan catatan baru tersimpan
   setelah staf menekan "Simpan tetap"; jika staf membatalkan, tidak ada yang tersimpan.
6. **Given** stok barang negatif, **When** halaman Stok dibuka, **Then** stok tampil sebagai angka
   negatif dengan badge Kritis.

---

### User Story 2 - Staf melihat stok lokasinya dan barang yang kritis (Priority: P1)

Sebelum shift, Dimas (staf Bar) membuka halaman Stok. Di atas tampil "3 barang di bawah
minimum". Di daftar, Susu UHT tampil "2 / 6 L" dengan progress pendek dan badge Kritis; Biji
kopi tampil "800 / 500 g" dengan badge Aman. Ia mengetik "sus" untuk menemukan Susu UHT.

**Why this priority**: staf dan admin perlu tahu apa yang harus dibeli atau dipakai hemat; ini
juga cara memastikan catatan mereka benar.

**Independent Test**: dengan beberapa catatan yang sudah ada, buka halaman Stok sebagai staf Bar
dan pastikan stok tiap barang sama dengan jumlah catatannya, badge sesuai par level, dan alert
menghitung barang kritis dengan benar.

**Acceptance Scenarios**:

1. **Given** catatan Masuk 6 dan Keluar 4 untuk Susu UHT di Bar dengan par 6 L, **When** staf
   Bar membuka Stok, **Then** Susu UHT tampil stok 2 L, progress 2/6, badge Kritis.
2. **Given** stok sama dengan par level, **When** halaman Stok dibuka, **Then** badge Aman
   (Kritis hanya jika stok di bawah par).
3. **Given** 3 barang Bar di bawah par, **When** staf Bar membuka Stok, **Then** alert "3 barang
   di bawah minimum" tampil; jika tidak ada, alert tidak tampil.
4. **Given** admin, **When** ia membuka Stok, **Then** ada tab Bar dan Kitchen dan masing-masing
   menampilkan stok lokasinya; staf tidak melihat tab lokasi lain.
5. **Given** barang aktif yang belum pernah dicatat, **When** halaman Stok dibuka, **Then**
   stoknya 0 dan badge-nya Kritis jika par level di atas 0.
6. **Given** daftar stok, **When** staf mengetik sebagian nama barang, **Then** daftar hanya
   menampilkan barang yang namanya mengandung teks itu (tanpa membedakan huruf besar dan kecil).

---

### User Story 3 - Staf membetulkan catatan yang salah di hari yang sama (Priority: P2)

Rina salah mengetik 10 kg alih-alih 1 kg. Ia membuka catatannya hari ini, mengubah jumlah menjadi
1, atau menghapus catatan itu. Keesokan harinya ia tidak bisa lagi mengubahnya; hanya admin yang
bisa.

**Why this priority**: salah ketik pasti terjadi; tanpa koreksi, stok salah sampai opname.

**Independent Test**: sebagai staf, buat catatan, ubah jumlahnya, lalu hapus; pastikan stok
mengikuti setiap langkah dan catatan yang dihapus tetap tersimpan sebagai terhapus. Coba ubah
catatan kemarin sebagai staf dan pastikan ditolak, lalu sebagai admin dan pastikan berhasil.

**Acceptance Scenarios**:

1. **Given** catatan milik staf yang dibuat hari ini, **When** ia mengubah jumlah, tipe, atau
   catatannya, **Then** perubahan tersimpan, stok mengikuti nilai baru, dan perubahan tercatat
   (siapa, kapan, nilai lama).
2. **Given** catatan milik staf yang dibuat hari ini, **When** ia menghapusnya, **Then** catatan
   tidak lagi dihitung di stok, tetapi tetap tersimpan dengan tanda terhapus, siapa, dan kapan.
3. **Given** catatan staf dari hari sebelumnya (WIB), **When** staf mencoba mengubah atau
   menghapusnya, **Then** ditolak dengan pesan "Catatan hari sebelumnya hanya bisa dikoreksi
   admin".
4. **Given** catatan staf lain, **When** staf mencoba mengubah atau menghapusnya, **Then** ditolak.
5. **Given** catatan dari hari mana pun, **When** admin mengubah atau menghapusnya, **Then**
   berhasil dan tercatat.
6. **Given** staf ingin membetulkan catatan, **When** ia mencari catatannya hari ini, **Then** ia
   menemukannya di daftar "Catatan saya hari ini" di halaman Stok (terbaru di atas: tipe, barang,
   jumlah, jam), dan mengetuk satu catatan membuka form ubah/hapus.

---

### User Story 4 - Admin mencatat untuk lokasi mana pun (Priority: P3)

Owner kadang menerima barang sendiri. Ia membuka Catat, memilih lokasi Bar atau Kitchen, lalu
mencatat seperti staf.

**Why this priority**: membantu, tetapi staf mencatat sebagian besar pergerakan.

**Independent Test**: login sebagai admin, catat Masuk untuk Kitchen lalu untuk Bar, dan pastikan
masing-masing stok lokasi berubah.

**Acceptance Scenarios**:

1. **Given** admin membuka Catat, **When** ia memilih lokasi Kitchen dan menyimpan, **Then**
   catatan tersimpan untuk Kitchen atas nama admin; daftar barang mengikuti lokasi yang dipilih.
2. **Given** admin membuka Catat dari tab Bar di halaman Stok, **When** form terbuka, **Then**
   lokasi Bar sudah terpilih.

---

### Edge Cases

- Barang dinonaktifkan atau dilepas dari lokasi setelah dicatat: catatan lamanya tetap tersimpan;
  barang itu hilang dari pilihan Catat dan dari halaman Stok lokasi itu.
- Barang aktif dengan par level 0 dan stok 0: badge Aman (tidak di bawah par).
- Jumlah dengan koma ("0,5") diterima sama seperti titik.
- Dua staf mencatat barang yang sama hampir bersamaan: kedua catatan tersimpan dan stok menghitung
  keduanya.
- Staf yang dinonaktifkan atau dipindah lokasi: catatan lamanya tetap atas namanya dan di lokasi
  aslinya; ia tidak bisa mengoreksinya lagi untuk lokasi lama.
- Batas "hari yang sama" adalah tanggal kalender WIB (00.00–23.59 Asia/Jakarta).
- Koneksi putus saat menyimpan: pesan gagal yang jelas dan isian form tidak hilang (simpan offline
  dan kirim ulang otomatis di luar scope feature ini).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Sistem MUST menghitung stok terkini setiap barang per lokasi sebagai jumlah semua
  catatan pergerakan yang belum dihapus (Masuk positif, Keluar dan Waste negatif); stok tidak
  disimpan sebagai angka yang diubah langsung.
- **FR-002**: Pengguna MUST bisa mencatat pergerakan dengan tipe Masuk, Keluar, atau Waste, satu
  barang, jumlah, dan catatan opsional (maksimal 200 karakter).
- **FR-003**: Jumlah MUST lebih dari 0 dengan maksimal 2 angka desimal, dalam satuan barang; koma
  dan titik diterima sebagai pemisah desimal.
- **FR-004**: Form Catat MUST memungkinkan kasus umum selesai dalam 3 tap atau kurang setelah form
  terbuka (tipe default Keluar, pilih barang dari pencarian, pilihan cepat 0,5 / 1 / 2 / 5 yang
  langsung mengisi jumlah, Simpan), dengan tombol − dan + serta input manual untuk jumlah lain.
- **FR-005**: Form Catat MUST tampil sebagai Drawer dari bawah di HP dan setelah tersimpan MUST
  menampilkan stok terbaru barang itu beserta satuannya.
- **FR-006**: Staf MUST hanya bisa mencatat untuk lokasinya sendiri dan hanya untuk barang aktif
  yang dipakai di lokasinya; ditegakkan di server, bukan hanya di tampilan.
- **FR-007**: Admin MUST bisa mencatat untuk lokasi mana pun dengan memilih lokasi di form.
- **FR-008**: Setiap catatan MUST menyimpan pencatat, lokasi, dan waktu dibuat.
- **FR-009**: Staf MUST bisa mengubah (tipe, jumlah, catatan) atau menghapus catatan miliknya yang
  dibuat pada tanggal WIB yang sama; catatan lain atau dari hari sebelumnya MUST ditolak untuk
  staf.
- **FR-010**: Admin MUST bisa mengubah atau menghapus catatan mana pun.
- **FR-011**: Menghapus catatan MUST berupa soft delete (tetap tersimpan dengan siapa dan kapan
  dihapus); catatan tidak pernah dihapus permanen.
- **FR-012**: Setiap perubahan pada catatan MUST tercatat: siapa, kapan, dan nilai lama.
- **FR-013**: Halaman Stok MUST menampilkan semua barang aktif yang dipakai di lokasi itu dengan
  stok terkini, satuan, par level, progress stok terhadap par level, dan badge Kritis (stok < par)
  atau Aman (stok ≥ par).
- **FR-014**: Halaman Stok MUST menampilkan alert "N barang di bawah minimum" bila N > 0.
- **FR-015**: Halaman Stok MUST punya pencarian nama barang tanpa membedakan huruf besar dan kecil.
- **FR-016**: Admin MUST melihat tab Bar dan Kitchen di halaman Stok; staf hanya melihat lokasinya.
- **FR-017**: Keluar atau Waste yang membuat stok di bawah 0 MUST diperbolehkan setelah
  pengguna mengonfirmasi peringatan yang menyebut stok hasilnya; stok negatif tampil apa adanya
  dengan badge Kritis.
- **FR-018**: Staf MUST mendapat bottom navbar berisi Stok dan Catat (tombol tengah yang membuka
  Drawer Catat); menu lain ditambahkan saat fiturnya tersedia. Admin membuka Catat dari navbar
  admin.
- **FR-020**: Halaman Stok MUST menampilkan daftar "Catatan saya hari ini" bagi staf (catatan
  miliknya pada tanggal WIB ini yang belum dihapus, terbaru di atas); admin melihat semua catatan
  hari ini di lokasi yang dibuka. Mengetuk satu catatan membuka form ubah/hapus.
- **FR-019**: Semua teks tampilan MUST dalam Bahasa Indonesia; layar dirancang untuk HP lebar
  360–430px dengan area sentuh minimal 44px.

### Key Entities

- **Catatan pergerakan stok**: satu kejadian Masuk, Keluar, atau Waste untuk satu barang di satu
  lokasi; berisi tipe, jumlah bertanda, catatan, pencatat, waktu dibuat, dan tanda terhapus
  (siapa, kapan).
- **Riwayat perubahan catatan**: jejak setiap ubah atau hapus atas catatan pergerakan: siapa,
  kapan, field yang berubah, nilai lama dan nilai baru.
- **Stok terkini** (turunan, tidak disimpan): per barang per lokasi, jumlah catatan yang belum
  dihapus, dibandingkan dengan par level dari feature 002 untuk status Kritis/Aman.
- Menggunakan **Barang**, **Barang per lokasi** (par level), **Lokasi**, dan **Pengguna** dari
  feature 001 dan 002.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Staf mencatat satu entri kasus umum (stok tidak menjadi negatif) dalam ≤ 3 tap setelah form terbuka dan di bawah
  15 detik dari membuka form sampai melihat stok terbaru.
- **SC-002**: Untuk setiap barang dan lokasi, stok yang tampil selalu sama dengan jumlah catatan
  yang belum dihapus, termasuk setelah ubah dan hapus, dibuktikan dengan test otomatis.
- **SC-003**: Staf tidak bisa mencatat, mengubah, atau menghapus untuk lokasi lain, dan tidak bisa
  mengubah catatan hari sebelumnya atau milik orang lain, dibuktikan dengan test otomatis.
- **SC-004**: Halaman Stok terbuka dalam < 2 detik di HP kelas menengah dengan koneksi 4G untuk
  lokasi berisi hingga 200 barang dan 10.000 catatan.
- **SC-005**: Setiap catatan yang dihapus tetap bisa ditelusuri (siapa, kapan, nilai lama).

## Assumptions

- Stok awal setiap barang adalah 0; stok yang sudah ada di rak dicatat sebagai Masuk (atau lewat
  opname di feature berikutnya).
- "Hari yang sama" mengikuti tanggal kalender Asia/Jakarta (WIB).
- Tipe default di form Catat adalah Keluar karena paling sering dipakai; staf bisa menggantinya.
- Progress terhadap par level dibatasi 0–100% di tampilan; stok di atas par tetap menampilkan
  angka sebenarnya.
- Simpan offline dan kirim ulang otomatis (Constitution IV) belum masuk feature ini dan menjadi
  feature terpisah; feature ini menampilkan pesan gagal yang jelas dan tidak mengosongkan form.
- Riwayat lengkap dengan filter (tanggal, lokasi, tipe) adalah feature terpisah.
- Admin home dan navigasi baru di desain Figma v3 belum diterapkan di feature ini kecuali yang
  dibutuhkan untuk membuka Catat.
