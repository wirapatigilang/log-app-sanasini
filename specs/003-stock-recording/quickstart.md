# Quickstart: Pencatatan Stok Cepat dan Halaman Stok

Setup is the same as feature 001 ([quickstart](../001-role-location-access/quickstart.md)):
`npx supabase start`, `npx supabase db reset`, `.env.local`, `npm run dev`.

## Automated checks (definition of done)

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

`tests/stock.test.ts` must cover every row of the RLS table and the stock-math rules in
[contracts/database.md](contracts/database.md): SC-002 (stock = sum of non-deleted movements,
after record, update and delete), SC-003 (other location, other user, yesterday), negative stock
refusal without `allow_negative`, and audit rows for every change (SC-005). Yesterday's rows are
inserted with the service client and a back-dated `created_at`.

## Manual walkthrough (390px)

1. Log in as `kitchen@sanasini.test`: bottom navbar Stok · Catat. Stok shows the alert
   "N barang di bawah minimum", rows with stok/par, progress and Kritis/Aman badges.
2. Catat → (Keluar default) pick "Ayam fillet" → quick pick 1 → Simpan: 3 taps, inline
   "Tersimpan · stok Ayam fillet sekarang …". Time it from opening the Drawer: < 15 s (SC-001).
3. Catat Masuk 5 for the same item → stock +5 on the Stok page.
4. Catat Keluar larger than the stock → warning "… jadi −… kg, cek lagi"; "Batal" saves nothing,
   "Simpan tetap" saves; Stok shows the negative number with Kritis.
5. "Catatan saya hari ini" lists the entries; open one, change the amount → stock follows; delete
   it → it disappears and stock follows.
6. Amount "0", "-1", "1,234" → amount error; "0,5" → saved as 0,5.
7. Log in as admin: navbar Stok · Barang · Catat · User; Catat has a location Select; record for
   Bar, then Kitchen; tabs show each; "Catatan hari ini" shows recorder names.
8. Stok page load on a phone over 4G: < 2 s (SC-004).

## Recorded results

2026-12-08, local production build, headless Chrome at 390px, after `npx supabase db reset`:

- `npm run lint`, `typecheck`, `test` (58 tests, 5 files; `tests/stock.test.ts` 11) and `build`
  pass.
- Steps 1–7 pass: alert "2 barang di bawah minimum" (Kitchen); Catat Ayam fillet → 1 → Simpan in
  3 taps, 1,2 s from first tap to "Tersimpan · stok Ayam fillet sekarang 2 kg" (SC-001); Keluar 5
  Bawang merah → "Stok Bawang merah jadi -3,5 kg, cek lagi", Batal saves nothing; "1,234" refused
  with fields kept; edit 1 → 2 and delete from "Catatan saya hari ini"; admin Catat defaults to the
  open Kitchen tab, records Masuk 2, today's list shows "Owner" / "Staf Kitchen".
- Step 8 (real phone over 4G): not measured yet.
