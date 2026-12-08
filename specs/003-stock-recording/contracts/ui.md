# Contract: Navigation, Stok page, Catat Drawer and Server Actions

All screens: Bahasa Indonesia, 360–430px first, touch targets ≥ 44px, input text ≥ 16px
(Constitution III). Styling follows the existing tokens (Figma v2/v3).

## Navigation (FR-018)

- Staf: floating bottom navbar Stok (`/stok/<own>`) · Catat (centre, round primary button that
  opens the Catat Drawer). No other items yet.
- Admin: Stok · Barang · Catat (centre button) · User.
- Later: Beranda was added first for both roles, and feature 004 adds Opname for staf (see
  `specs/004-stock-opname/contracts/ui.md`).
- Main content keeps bottom padding so nothing hides under the navbar.

## Stok page `/stok/[lokasi]` (FR-013–FR-016, FR-020)

1. Header (existing) and, for admin, tabs Bar / Kitchen.
2. Alert when N > 0: "N barang di bawah minimum".
3. Search input "Cari barang…" (filters by name, case-insensitive, client side).
4. Stock list from `current_stock`, sorted by name. Row: nama; "stok / par satuan"; progress bar
   (clamped 0–100%); badge **Kritis** (stok < par) or **Aman**. Negative stock shown as is.
   Empty: "Belum ada barang"; no match: "Barang tidak ditemukan".
5. "Catatan saya hari ini" (staf) / "Catatan hari ini" (admin): today's (WIB) non-deleted
   movements of this location, newest first. Row: tipe badge (Masuk/Keluar/Waste), nama barang,
   "± jumlah satuan", jam (HH.mm), and for admin the recorder's name. Tap → Drawer in edit mode.
   Empty: "Belum ada catatan hari ini".

## Catat Drawer (bottom Sheet, FR-002–FR-005, FR-007, FR-017)

- Admin only: location Select (default: the Stok tab currently open, else Bar).
- Tipe: three equal segmented buttons Masuk / Keluar / Waste, default **Keluar**.
- Barang: search input + list of the location's items (nama, "stok satuan"); tapping one selects
  it (selected item shown as a chip with a change button).
- Jumlah: − input + (step 1, min 0) with quick picks 0,5 · 1 · 2 · 5 (tap sets the amount);
  `inputMode="decimal"`.
- Catatan (optional, max 200).
- Primary "Simpan" (52px). Common path after opening: pick item → quick pick → Simpan (3 taps).
- Success: inline "Tersimpan · stok {nama} sekarang {stok} {satuan}" and the form resets the
  amount and item, keeping tipe (and location) for the next entry; Stok page refreshes.
- `negative_stock`: inline warning "Stok {nama} jadi {stok} {satuan}, cek lagi" with buttons
  "Simpan tetap" (resend with allow negative) and "Batal".
- Edit mode (from today's list): title "Ubah catatan", fields prefilled (item and location fixed),
  buttons "Simpan perubahan" and "Hapus catatan" (asks "Hapus catatan ini?" once).
- Network failure: "Gagal menyimpan. Periksa koneksi lalu coba lagi."; fields keep their values.

## Server Actions (`src/app/(app)/catat/actions.ts`)

| Action | Input | Success | Errors shown |
|--------|-------|---------|--------------|
| `listCatatItems` | location | `{ item_id, nama, satuan, stok }[]` of active items in that location | – |
| `recordMovement` | location, item_id, tipe, jumlah, catatan, allow_negative | `{ ok, stok }` | "Pilih barang"; "Jumlah harus lebih dari 0, maksimal 2 desimal"; "Catatan maksimal 200 karakter"; "Barang tidak tersedia di lokasi ini"; "Anda tidak bisa mencatat untuk lokasi ini"; negative → `{ negative: stok }` |
| `updateMovement` | id, tipe, jumlah, catatan, allow_negative | `{ ok, stok }` | the above plus "Catatan hari sebelumnya hanya bisa dikoreksi admin"; "Anda hanya bisa mengubah catatan sendiri"; "Catatan tidak ditemukan" |
| `deleteMovement` | id | `{ ok, stok }` | the three above |

Each action validates on the server (comma → dot), calls the RPC in
[database.md](database.md), and revalidates `/stok/[lokasi]`.
