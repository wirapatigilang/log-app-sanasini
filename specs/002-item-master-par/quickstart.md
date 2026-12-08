# Quickstart: Master Barang dan Par Level

Setup is the same as feature 001 ([quickstart](../001-role-location-access/quickstart.md)):
`npx supabase start`, `npx supabase db reset`, `.env.local`, `npm run dev`.

## Automated checks (definition of done)

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

`tests/items.test.ts` covers every row of the RLS table in
[contracts/database.md](contracts/database.md) (SC-002), inactive items hidden from staf but still
readable by admin with their changes (SC-003), and exactly one `item_changes` row per par change
(SC-004).

## Manual walkthrough (390px)

1. Admin sees the bottom navbar Stok · Barang · User; avatar menu shows only Keluar.
2. Barang → Tambah barang: "Gula pasir", kategori "Bahan kering", kg, Bar 2, Kitchen 5 → saved,
   listed with both par levels. Time it: under 1 minute (SC-001).
3. Add "gula PASIR" → "Nama barang sudah dipakai". Save with no location → "Pilih minimal satu
   lokasi". Par "-1" → par error. Par "0,5" → saved as 0,5.
4. Edit Gula pasir: Kitchen 5 → 8 → saved.
5. Deactivate another item → hidden with status filter Aktif, shown with Nonaktif.
6. Log in as `bar@sanasini.test`: Stok shows Gula pasir "Bahan kering · par 2 kg", no Kitchen-only
   or inactive items, no navbar, no edit actions. Open `/admin/barang` → back to `/stok/bar`.
7. Filters: search "gul", kategori, lokasi Kitchen, status — results match all filters at once.

## Recorded results (2026-12-08)

Headless Chrome at 390×844 against a production build (`npm run build` + `npm start`), 20 checks
passed:

1. Admin login → `/stok/bar`; bottom navbar rendered; seeded "Gula pasir" listed on Stok.
2. `/admin/barang` lists items with par per location ("Bar 2 · Kitchen 5"); no horizontal
   overflow at 390px; inputs are 48px tall (≥ 44px touch target, 16px text).
3. Add "Gula aren …" with Bar 2,5 and Kitchen 5 from the Drawer in ~0,5 s (SC-001 « 1 minute).
4. Duplicate name → "Nama barang sudah dipakai"; no location → "Pilih minimal satu lokasi";
   par "-1" → "Par level harus angka 0 atau lebih, maksimal 2 desimal"; par "0,5" accepted.
5. Edit Kitchen par 5 → 8; list shows "Bar 2,5 · Kitchen 8".
6. Deactivate hides the item under the default Aktif filter; it appears under Nonaktif.
7. Staf Bar → `/stok/bar` with own-location item and par, no Kitchen-only item, no navbar;
   opening `/admin/barang` → redirected to `/stok/bar`.

`npm run lint && npm run typecheck && npm test && npm run build` all pass; `npm test` = 47 tests
(19 in `tests/items.test.ts`).
