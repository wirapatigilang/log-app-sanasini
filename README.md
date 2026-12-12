# Log Stok Sana Sini

PWA pencatatan stok harian Bar dan Kitchen cafe Sana Sini. Lihat `PROJECT_BRIEF.md` dan
`.specify/memory/constitution.md`.

Stack: Next.js (App Router, TypeScript, Tailwind, shadcn/ui) + Supabase (Postgres, Auth, RLS).

## Setup lokal

Butuh Node 22+ dan Docker Desktop yang sedang berjalan (hanya untuk Supabase lokal di laptop).

```bash
npm install
npx supabase start           # API di http://127.0.0.1:55321, Studio di :55323
npx supabase db reset        # jalankan supabase/migrations + supabase/seed.sql
npx supabase status -o env   # salin ANON_KEY dan SERVICE_ROLE_KEY ke .env.local (lihat .env.example)
npm run dev
```

Port Supabase project ini 553xx (bukan default 543xx) supaya bisa jalan berdampingan dengan
project Supabase lain.

User lokal (password `password123`): `admin@sanasini.test`, `bar@sanasini.test`,
`kitchen@sanasini.test`.

`supabase/seed.sql` juga mengisi contoh barang (Gula pasir, Susu UHT, Biji kopi arabika, Ayam
fillet, Bawang merah, Sirup vanilla, dan satu barang nonaktif Santan instan) beserta par level
per lokasi, plus contoh catatan stok (masuk/keluar/waste) sehingga sebagian barang berstatus
Kritis dan sebagian Aman, supaya halaman Stok dan Barang langsung ada isinya.

## Opname

Menu Opname (staf) atau tombol "Mulai opname" di halaman Stok membuka draf opname lokasi itu;
satu draf per lokasi, dipakai bersama. Barang yang tidak diisi tidak berubah stoknya. Saat
disimpan, selisih (fisik − stok sistem saat hitungan masuk) dicatat sebagai baris Opname yang
tidak bisa diubah atau dihapus.

Hitungan tetap bisa diisi tanpa sinyal: disimpan di HP (localStorage) dan dikirim otomatis saat
online; "Simpan opname" baru aktif setelah semua terkirim. Halaman opname bisa dibuka ulang
offline lewat service worker (`public/sw.js`) yang hanya terdaftar di production build
(`npm run build && npm start`), tidak di `npm run dev`.

## Daftar belanja

Setiap 5 menit job `pg_cron` `purchase-list-tick` memeriksa jam pembuatan (default 07.00 WIB, diubah
admin di halaman Daftar belanja). Setelah jam itu lewat, daftar hari ini dibuat sekali dari semua
barang aktif di bawah par: saran = par × 2 − stok, dibulatkan ke atas (bilangan bulat untuk
pcs/btl/pak, 2 desimal untuk lainnya). Membuka `/belanja` setelah jamnya juga membuat daftar jika
job terlewat; sebelum jamnya admin bisa menekan "Buat sekarang".

Admin (nanti juga supervisor, fitur 006) mengubah jumlah final, menambah dan menghapus barang,
mencentang "sudah dibeli" (tidak menambah stok), membuat ulang, menandai selesai, dan membuka lagi
daftar hari ini. Buat ulang hanya menghitung ulang baris otomatis yang belum disentuh; barang yang
diubah, dicentang, ditambah manual, atau dihapus tetap. Centang dan jumlah tetap bisa diisi tanpa
sinyal (antrean di HP, `src/lib/queue.ts`). Staf hanya melihat baris lokasinya. Daftar hari
sebelumnya ada di Riwayat, hanya baca.

## Cek sebelum selesai

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

`npm test` butuh Supabase lokal yang menyala.

## Admin pertama di production

1. Supabase dashboard → Authentication → Add user (email + password, auto-confirm).
2. SQL editor:
   `insert into profiles (id, nama, email, role) values ('<user id>', '<nama>', '<email>', 'admin');`
