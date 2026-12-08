# Contract: Routes, Navigation and Server Actions (items)

All screens: Bahasa Indonesia, 360–430px first, touch targets ≥ 44px, input text ≥ 16px
(Constitution III). Styling follows feature 001's Figma tokens.

## Navigation (FR-017)

- Admin: floating bottom navbar on every `(app)` page — Stok (`/`), Barang (`/admin/barang`),
  User (`/admin/users`); the current section is highlighted.
- Avatar menu (everyone): name + Keluar.
- Staf: no navbar in this feature. (Feature 003 adds a navbar for everyone: staf Stok · Catat,
  admin Stok · Barang · Catat · User.)

## Routes

| Route | Who | Behavior |
|-------|-----|----------|
| `/stok/[lokasi]` | signed in | Existing page. Adds the item list of that location: active items sorted by name, each row "nama" and "kategori · par N satuan". Empty: "Belum ada barang". Read only. |
| `/admin/barang` | admin | Search box (nama), filters kategori, lokasi (Semua/Bar/Kitchen), status (Aktif/Nonaktif/Semua, default Aktif). Rows: nama, kategori, satuan, par per location, badge Nonaktif. Button "Tambah barang". Tapping a row opens the edit Drawer. Empty: "Belum ada barang"; no match: "Barang tidak ditemukan". Staf → redirect to `/stok/<own location>`. |

## Drawer form (bottom Sheet, FR-015)

Fields: Nama, Kategori (with suggestions), Satuan (Select: L, ml, kg, g, pcs, btl, pak), and per
location a checkbox "Dipakai di Bar/Kitchen" with a par level input (`inputMode="decimal"`)
shown when checked. Edit adds a Switch "Aktif". Primary button "Simpan" (52px).

## Server Actions

| Action | Input | Success | Errors shown |
|--------|-------|---------|--------------|
| `createItem` | nama, kategori, satuan, par_<location> for checked locations | close Drawer, list refreshed | "Nama barang wajib diisi"; "Kategori wajib diisi"; "Pilih satuan"; "Pilih minimal satu lokasi"; "Par level harus angka 0 atau lebih, maksimal 2 desimal"; "Nama barang sudah dipakai" |
| `updateItem` | id + the above + aktif | close Drawer, list refreshed | the above |

Each action calls `requireAdmin()`, validates on the server (comma → dot for par level), then
calls the RPC in [database.md](database.md).
