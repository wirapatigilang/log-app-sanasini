# Quickstart: Daftar Belanja Otomatis

## Prerequisites

Docker running, `npx supabase start`, `.env.local` as in README, seed data (some items below par).

## Automated

```bash
npx supabase db reset && npm run lint && npm run typecheck && npm test && npm run build
```

Expected: `tests/purchase.test.ts` covers selection and formula (SC-001), one list per date under
concurrent runs and rebuild keeping touched/removed rows (SC-002), staff refusal and location
filter (SC-003); `tests/queue.test.ts` still passes after the move.

Check the job exists: `select jobname, schedule from cron.job;` → `purchase-list-tick`, `*/5 * * * *`.

## Manual (production build, 390px)

1. Admin, after 07.00 WIB: Beranda shows "Daftar belanja hari ini · 0 dari {y} sudah dibeli";
   `/belanja` lists Bar and Kitchen rows with stok, par, saran = final.
2. Change Gula pasir final to 10, add Biji kopi (Bar, 2), remove Bawang merah, check two rows:
   progress "2 dari {y}"; stock on the Stok page unchanged.
3. "Buat ulang daftar": Gula 10, Biji kopi, checked rows and the removal stay.
4. Staf Bar: Beranda card counts Bar only; `/belanja` shows Bar rows read-only.
5. Offline (DevTools): check a row → "belum terkirim"; reload offline → page opens; online →
   sent. "Tambah barang" disabled while offline.
6. "Tandai selesai" with unchecked rows → confirm; list read-only; "Buka lagi" → draft again.
7. Riwayat: yesterday's list opens read-only (create one with `purchase_list_run` at a past time
   via the service client if none).
8. Change the time to a later hour: today's list unchanged.
9. Time 15 rows reviewed and adjusted: < 3 min (SC-004).

## Recorded results

2026-12-12, local Supabase, production build, headless Chrome at 390px.

- Automated: `npx supabase db reset`, `npm run lint`, `npm run typecheck`, `npm test` (8 files,
  78 tests, incl. `tests/purchase.test.ts` 9 and `tests/queue.test.ts` 3), `npm run build`: all pass.
- `select jobname, schedule from cron.job` → `purchase-list-tick | */5 * * * *`.
- Step 1 (run before 07.00 WIB): `/belanja` showed "Daftar hari ini dibuat otomatis pukul 07.00"
  and "Buat sekarang"; pressing it created the list (Bar 2, Kitchen 2 rows, saran per formula).
  Checking Gula pasir → "1 dari 4 sudah dibeli", Beranda card updated.
- Step 4: staf Bar saw only the Bar group, checkbox disabled, no input/buttons; Stok link
  "Daftar belanja hari ini · 2 barang kritis".
- Steps 2, 3, 6, 7, 8 are covered by the database tests (set_final, add, remove, rebuild, done,
  reopen, past_list, set_time) but were not clicked through in the UI.
- Not run: step 5 (offline in DevTools) and step 9 (timed review, SC-004).
- Roles: list writes go through `app.can_manage_purchase()` (admin now, supervisor with feature 006).
