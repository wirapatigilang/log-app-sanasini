<!--
Sync Impact Report
- Version change: (template, unversioned) → 1.0.0
- Modified principles: template placeholders replaced with:
  I. Data Stok Dapat Diaudit (NON-NEGOTIABLE)
  II. Akses Ditegakkan di Server (NON-NEGOTIABLE)
  III. Mobile-First dan Cepat Dipakai
  IV. Tahan Koneksi Lemah
  V. Logika Bisnis Teruji (Test-First untuk inti)
  VI. Sederhana dan Hemat Biaya (added; template had 5 principle slots)
- Added sections: Additional Constraints, Development Workflow (filled template sections 2 and 3)
- Removed sections: none
- Templates: not modified (dependent templates read this file at runtime)
- Follow-up TODOs:
  - Existing code predates this constitution and does not yet comply: db/schema.sql has no
    audit columns (who/when, voided entries) or access rules, is not a versioned migration, and
    the project has no test runner. See Next Actions in the amendment summary.
-->

# Log Stok Sana Sini Constitution

PWA pencatatan stok harian Bar dan Kitchen cafe Sana Sini.

## Core Principles

### I. Data Stok Dapat Diaudit (NON-NEGOTIABLE)

- Stok MUST dihitung dari riwayat pergerakan barang, tidak pernah disimpan sebagai angka
  yang ditimpa.
- Data MUST NOT dihapus permanen; koreksi dilakukan dengan menandai entri lama dan menambah
  entri baru.
- Setiap perubahan MUST mencatat siapa yang mengubah dan kapan.

**Rationale**: owner harus bisa menelusuri setiap selisih stok saat opname.

### II. Akses Ditegakkan di Server (NON-NEGOTIABLE)

- Hak akses per peran (admin, staf) dan per lokasi (Bar, Kitchen) MUST ditegakkan di lapisan
  data, bukan hanya disembunyikan di UI.
- Setiap tabel atau endpoint baru MUST punya aturan akses sebelum dipakai.

**Rationale**: staf memakai HP pribadi, sehingga UI tidak bisa dipercaya sebagai batas keamanan.

### III. Mobile-First dan Cepat Dipakai

- Setiap layar MUST dirancang untuk HP lebar 360–430px terlebih dahulu.
- Mencatat satu entri MUST bisa selesai dalam 3 tap atau kurang dan di bawah 15 detik.
- Area sentuh MUST minimal 44px; teks input MUST minimal 16px; interaksi MUST NOT bergantung
  pada hover.

**Rationale**: staf mencatat sambil bekerja di bar dan kitchen, sering dengan satu tangan.

### IV. Tahan Koneksi Lemah

- Entri yang gagal terkirim MUST disimpan di perangkat dan dikirim ulang otomatis saat online,
  tanpa kehilangan data.
- UI MUST menunjukkan entri yang belum tersinkron.

**Rationale**: sinyal di area cafe tidak selalu stabil.

### V. Logika Bisnis Teruji (Test-First untuk inti)

- Perhitungan stok, opname, dan saran beli MUST punya test otomatis yang ditulis sebelum atau
  bersamaan dengan implementasinya.
- Test tersebut MUST lolos sebelum fitur dianggap selesai.

**Rationale**: kesalahan hitung stok langsung berdampak pada belanja dan kerugian cafe.

### VI. Sederhana dan Hemat Biaya

- Solusi MUST bisa berjalan di free tier hosting untuk satu cafe.
- Layanan berbayar per pesan atau per request MUST NOT dipakai tanpa persetujuan eksplisit.
- Dependency baru SHOULD dihindari jika kebutuhan bisa dipenuhi stack yang sudah ada (YAGNI).

**Rationale**: aplikasi untuk usaha kecil; biaya bulanan dan beban perawatan harus minimal.

## Additional Constraints

- Bahasa antarmuka MUST Bahasa Indonesia; kode, nama variabel, dan pesan commit dalam bahasa
  Inggris.
- Semua tanggal dan jadwal MUST memakai zona waktu Asia/Jakarta (WIB).
- Aplikasi MUST dapat di-install sebagai PWA.
- Perubahan skema database MUST melalui file migrasi yang ter-versioning.
- Di luar scope: POS/kasir, akuntansi, pembayaran, dan pengiriman pesan otomatis lewat
  WhatsApp API.

## Development Workflow

- Fitur dikerjakan per fase sesuai `PROJECT_BRIEF.md`, melalui alur
  specify → clarify → plan → tasks → implement.
- Fitur di luar fase yang sedang berjalan MUST NOT dikerjakan tanpa persetujuan.
- Sebuah task dianggap selesai hanya jika build, lint, typecheck, dan test lolos.
- Setiap plan MUST memuat Constitution Check terhadap prinsip I–VI; pelanggaran harus ditulis
  beserta alasannya di bagian Complexity Tracking.

## Governance

- Constitution ini lebih tinggi dari praktik lain di project.
- Amandemen dilakukan dengan menjalankan ulang `/speckit-constitution`, disertai alasan
  perubahan.
- Versi mengikuti semantic versioning: MAJOR untuk penghapusan atau perubahan makna prinsip,
  MINOR untuk prinsip atau bagian baru, PATCH untuk perbaikan kata.
- Kepatuhan diperiksa lewat Constitution Check di setiap plan dan saat review sebelum merge.

**Version**: 1.0.0 | **Ratified**: 2026-12-08 | **Last Amended**: 2026-12-08
