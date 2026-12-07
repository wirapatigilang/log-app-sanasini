# Feature Specification: Akun dan Akses per Peran dan Lokasi

**Feature Branch**: `001-role-location-access` (spec directory; work is currently on `main`)

**Created**: 2026-12-08

**Status**: Draft

**Input**: User description: "Akun dan akses per peran dan lokasi untuk aplikasi Log Stok Sana Sini
(lihat PROJECT_BRIEF.md bagian 2–3). Login email + password dengan sesi yang tetap aktif di HP;
peran admin dan staf; staf terikat ke tepat satu lokasi (Bar atau Kitchen); admin mengelola user;
staf hanya bisa membaca dan menulis data lokasinya, juga di luar UI; staf langsung ke halaman stok
lokasinya, admin ke halaman stok dengan pilihan lokasi. Di luar scope: pencatatan stok, master
barang, daftar belanja, reset password lewat email."

## Clarifications

### Session 2026-12-08

- Q: Apakah staf harus bisa mengganti password-nya sendiri setelah menerima password awal dari
  admin? → A: Tidak; hanya admin yang mengatur dan mengganti password.
- Q: Apakah satu HP atau tablet bisa dipakai bergantian oleh beberapa staf? → A: Tidak; setiap
  perangkat dipakai satu orang dan sesi tetap aktif sampai Keluar.
- Q: Apakah staf boleh melihat nama rekan kerja di lokasinya? → A: Ya, hanya nama user di
  lokasinya sendiri dan nama semua admin; email, peran, dan status tetap tertutup.
- Q: Apakah owner perlu layar untuk melihat catatan perubahan user? → A: Tidak; catatan hanya
  disimpan, layar laporan menyusul di fase berikutnya.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Staf login dan langsung melihat lokasinya (Priority: P1)

Staf Bar membuka aplikasi di HP pribadinya, login dengan email dan password yang diberikan owner,
lalu langsung masuk ke halaman stok Bar. Besok pagi saat membuka aplikasi lagi, ia tidak perlu
login ulang.

**Why this priority**: tanpa login, tidak ada fitur lain yang bisa dipakai. Ini juga titik masuk
yang paling sering dipakai staf setiap hari.

**Independent Test**: dengan satu akun staf yang dibuat saat setup, login di HP lalu pastikan
halaman stok lokasi staf tersebut yang terbuka, dan tetap terbuka setelah aplikasi ditutup dan
dibuka lagi.

**Acceptance Scenarios**:

1. **Given** akun staf Bar yang aktif, **When** staf login dengan email dan password yang benar,
   **Then** halaman stok Bar terbuka tanpa pilihan lokasi lain.
2. **Given** staf sudah login, **When** aplikasi ditutup lalu dibuka lagi keesokan harinya,
   **Then** staf langsung berada di halaman stok Bar tanpa diminta login.
3. **Given** staf sudah login, **When** staf memilih Keluar, **Then** sesi berakhir dan halaman
   login tampil; membuka aplikasi lagi tetap menampilkan halaman login.
4. **Given** halaman login, **When** email atau password salah, **Then** muncul pesan
   "Email atau password salah" tanpa menyebut bagian mana yang salah.

---

### User Story 2 - Staf tidak bisa mengakses data lokasi lain (Priority: P1)

Staf Bar hanya melihat dan mengubah data Bar. Walaupun ia mencoba membuka alamat halaman Kitchen
secara langsung, atau mengirim permintaan ke server di luar aplikasi, data Kitchen tetap tidak
bisa dibaca atau diubah.

**Why this priority**: staf memakai HP pribadi, jadi tampilan aplikasi tidak bisa dijadikan batas
keamanan (Constitution II). Batas ini harus ada sebelum fitur pencatatan stok dibangun di atasnya.

**Independent Test**: dengan akun staf Bar, coba baca dan tulis data milik Kitchen lewat aplikasi
maupun langsung ke server; semua percobaan harus ditolak, dibuktikan dengan test otomatis.

**Acceptance Scenarios**:

1. **Given** staf Bar sudah login, **When** ia membuka alamat halaman stok Kitchen secara langsung,
   **Then** ia diarahkan kembali ke halaman stok Bar.
2. **Given** staf Bar sudah login, **When** ia meminta data Kitchen langsung ke server di luar
   aplikasi, **Then** server tidak mengembalikan data Kitchen apa pun.
3. **Given** staf Bar sudah login, **When** ia mencoba menulis data dengan lokasi Kitchen langsung
   ke server, **Then** penulisan ditolak dan tidak ada data yang berubah.
4. **Given** staf sudah login, **When** ia membuka halaman pengelolaan user, **Then** akses ditolak
   dan ia diarahkan ke halaman stok lokasinya.
5. **Given** staf Bar sudah login, **When** ia meminta data user langsung ke server, **Then** ia
   hanya mendapat nama user Bar dan nama admin, tanpa email, peran, atau status, dan tidak ada
   data user Kitchen.

---

### User Story 3 - Admin mengelola user (Priority: P2)

Owner menambah staf baru dari HP atau laptop: mengisi nama, email, password awal, peran, dan
lokasi. Staf itu bisa langsung login. Owner juga bisa memindahkan staf ke lokasi lain, mengubah
perannya, mengganti passwordnya, dan menonaktifkan staf yang sudah berhenti.

**Why this priority**: diperlukan untuk menambah orang tanpa bantuan developer, tetapi akun awal
bisa dibuat saat setup sehingga Story 1 dan 2 tetap bisa diuji tanpa story ini.

**Independent Test**: admin membuat user staf Kitchen baru, lalu user itu login di perangkat lain
dan langsung melihat halaman stok Kitchen; setelah dinonaktifkan, user itu tidak bisa login lagi.

**Acceptance Scenarios**:

1. **Given** admin sudah login, **When** admin menambah user staf dengan lokasi Kitchen,
   **Then** user baru bisa langsung login dan masuk ke halaman stok Kitchen.
2. **Given** admin mengisi form user baru, **When** peran staf dipilih tanpa lokasi,
   **Then** user tidak tersimpan dan muncul pesan bahwa lokasi wajib dipilih.
3. **Given** user staf aktif yang sedang login di HP-nya, **When** admin menonaktifkannya,
   **Then** permintaan berikutnya dari HP itu ditolak, staf diarahkan ke halaman login, dan
   login baru ditolak dengan pesan "Akun Anda nonaktif. Hubungi admin."
4. **Given** staf Bar yang sedang login, **When** admin memindahkannya ke Kitchen,
   **Then** pada permintaan berikutnya staf hanya bisa mengakses data Kitchen.
5. **Given** admin mengganti password seorang staf, **When** staf login dengan password lama,
   **Then** login ditolak; dengan password baru, login berhasil.

---

### User Story 4 - Admin memilih lokasi di halaman stok (Priority: P3)

Setelah login, owner masuk ke halaman stok dan bisa berpindah antara Bar dan Kitchen.

**Why this priority**: admin bisa memakai aplikasi tanpa ini selama halaman stok menampilkan satu
lokasi, tetapi owner perlu melihat kedua lokasi tanpa ganti akun.

**Independent Test**: login sebagai admin, pastikan halaman stok terbuka dengan pilihan Bar dan
Kitchen, dan berpindah lokasi menampilkan data lokasi yang dipilih.

**Acceptance Scenarios**:

1. **Given** akun admin aktif, **When** admin login, **Then** halaman stok terbuka dengan pilihan
   lokasi Bar dan Kitchen.
2. **Given** admin di halaman stok Bar, **When** admin memilih Kitchen, **Then** halaman
   menampilkan data Kitchen.

---

### Edge Cases

- Admin mencoba menonaktifkan dirinya sendiri, atau mengubah admin aktif terakhir menjadi staf:
  ditolak dengan pesan bahwa minimal harus ada satu admin aktif.
- Admin menambah user dengan email yang sudah terdaftar (termasuk milik user nonaktif): ditolak
  dengan pesan "Email sudah dipakai".
- User diubah dari staf menjadi admin: lokasinya dikosongkan dan ia mendapat akses ke semua
  lokasi. Dari admin menjadi staf: lokasi wajib dipilih.
- User nonaktif diaktifkan kembali: bisa login lagi dengan password terakhirnya.
- Banyak percobaan login gagal berturut-turut pada satu akun: login untuk akun itu ditahan
  sementara.
- Login saat tidak ada koneksi: muncul pesan bahwa login butuh koneksi internet. Sesi yang sudah
  aktif tetap terbuka saat offline.
- Data milik user yang dinonaktifkan tetap tersimpan dan tetap menunjukkan siapa pembuatnya.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Sistem MUST mengizinkan login dengan email dan password.
- **FR-002**: Sesi MUST tetap aktif di perangkat sampai user memilih Keluar, akunnya dinonaktifkan,
  atau passwordnya diganti oleh admin.
- **FR-003**: Setiap user MUST punya tepat satu peran: `admin` atau `staf`.
- **FR-004**: Setiap staf MUST terikat ke tepat satu lokasi (Bar atau Kitchen); admin MUST NOT
  terikat ke lokasi dan bisa mengakses semua lokasi.
- **FR-005**: Admin MUST bisa menambah user dengan nama, email, password awal, peran, dan lokasi
  (wajib untuk staf). User baru MUST bisa langsung login.
- **FR-006**: Admin MUST bisa mengubah nama, peran, dan lokasi user, serta mengganti password user.
  Hanya admin yang bisa mengatur password; staf MUST NOT bisa mengganti password-nya sendiri.
- **FR-007**: Admin MUST bisa menonaktifkan dan mengaktifkan kembali user. User MUST NOT bisa
  dihapus permanen (Constitution I).
- **FR-008**: User nonaktif MUST NOT bisa login, dan sesinya yang masih aktif MUST ditolak pada
  permintaan berikutnya.
- **FR-009**: Sistem MUST menolak perubahan yang membuat tidak ada admin aktif.
- **FR-010**: Staf MUST hanya bisa membaca dan menulis data lokasinya sendiri. Aturan ini MUST
  ditegakkan di server untuk semua data yang terikat lokasi, termasuk permintaan yang tidak
  berasal dari aplikasi (Constitution II).
- **FR-011**: Staf MUST hanya bisa melihat nama user di lokasinya sendiri dan nama semua admin;
  email, peran, dan status aktif user lain MUST NOT terbaca oleh staf. Staf MUST NOT bisa mengubah
  data user mana pun, termasuk peran dan lokasinya sendiri.
- **FR-012**: Halaman dan aksi pengelolaan user MUST hanya bisa diakses admin.
- **FR-013**: Setelah login, staf MUST diarahkan ke halaman stok lokasinya; admin MUST diarahkan
  ke halaman stok dengan pilihan lokasi Bar dan Kitchen.
- **FR-014**: Perubahan peran atau lokasi MUST berlaku pada permintaan berikutnya dari user
  tersebut, tanpa harus login ulang.
- **FR-015**: Setiap pembuatan user, perubahan peran, lokasi, status aktif, dan penggantian
  password MUST mencatat siapa yang mengubah dan kapan (Constitution I). Catatan ini hanya
  disimpan; layar untuk melihatnya di luar scope feature ini.
- **FR-016**: Pesan login gagal MUST NOT mengungkap apakah email terdaftar.
- **FR-017**: Semua teks antarmuka MUST dalam Bahasa Indonesia; layar MUST dirancang untuk HP
  lebar 360–430px dengan area sentuh minimal 44px dan teks input minimal 16px (Constitution III).

### Key Entities

- **Lokasi**: tempat stok disimpan. Tepat dua: Bar dan Kitchen.
- **User**: orang yang memakai aplikasi. Punya nama, email, peran, lokasi (hanya untuk staf), dan
  status aktif/nonaktif.
- **Catatan perubahan user**: siapa mengubah user mana, apa yang diubah (dibuat, peran, lokasi,
  status, password), dan kapan.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Test otomatis membuktikan staf Bar tidak bisa membaca maupun menulis data Kitchen,
  dan sebaliknya, baik lewat aplikasi maupun permintaan langsung ke server: 0 data bocor.
- **SC-002**: User staf yang baru dibuat admin bisa login dalam percobaan pertama, tanpa langkah
  tambahan.
- **SC-003**: Dari menekan tombol Masuk sampai halaman stok terbuka kurang dari 3 detik di HP
  kelas menengah dengan koneksi 4G.
- **SC-004**: Staf yang sudah login tidak diminta login ulang selama ia belum Keluar dan akunnya
  tetap aktif, minimal selama 30 hari pemakaian rutin.
- **SC-005**: Owner bisa menambah satu user staf baru dalam kurang dari 1 menit.
- **SC-006**: User yang dinonaktifkan kehilangan akses paling lambat pada permintaan berikutnya
  dari perangkatnya.

## Assumptions

- Admin membuat password awal untuk staf dan menyampaikannya langsung. Karena reset password lewat
  email di luar scope, staf yang lupa password meminta admin menggantinya (FR-006).
- Akun admin pertama dibuat saat setup aplikasi, bukan lewat aplikasi.
- Boleh ada lebih dari satu admin.
- Halaman stok dalam feature ini hanya kerangka dengan pilihan lokasi; isi stok dibuat di feature
  pencatatan stok. Data terikat lokasi yang dibuat feature berikutnya MUST memakai aturan akses
  dari FR-010 dan menambah test-nya sendiri.
- Penahanan sementara setelah banyak login gagal memakai batas bawaan layanan login yang dipakai.
- Sesi disimpan di perangkat; jika user menghapus data browser atau aplikasi, ia harus login ulang.
- Setiap perangkat dipakai satu orang (HP pribadi); perangkat bersama dan pergantian user cepat di
  luar scope, sehingga tidak ada batas waktu sesi karena tidak dipakai.
- Di luar scope: pencatatan stok, master barang, daftar belanja, reset password lewat email,
  login dengan magic link.
