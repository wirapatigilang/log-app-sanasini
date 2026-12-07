# log-app-sanasini

Catat barang masuk/keluar harian Bar & Kitchen cafe Sana Sini, hitung stok terkini, susun daftar belanja (ekspor PDF).

Stack: Next.js (App Router, TypeScript, Tailwind) + Postgres (`postgres` client).

## Setup

```bash
npm install
cp .env.example .env.local   # isi DATABASE_URL
npm run db:migrate           # aman dijalankan berulang
npm run dev
```

Skema ada di `db/schema.sql`. Stok tidak disimpan: dihitung dari jumlah `movements` per barang (view `stock`).
