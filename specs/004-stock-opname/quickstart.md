# Quickstart: Stock Opname

Setup as in feature 001 ([quickstart](../001-role-location-access/quickstart.md)):
`npx supabase start`, `npx supabase db reset`, `.env.local`, `npm run dev`.

## Automated checks (definition of done)

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

`tests/opname.test.ts` must cover every row of the "Must hold" table in
[contracts/database.md](contracts/database.md) (SC-001, SC-002, SC-004, SC-006);
`tests/opname-queue.test.ts` covers the queue: last write per item wins, failed send keeps the
entry, success removes it, `stokSeen` kept only for offline entries (SC-005).

## Manual walkthrough (390px, production build: `npm run build && npm start`)

1. Log in as `kitchen@sanasini.test`: navbar Beranda · Stok · Catat · Opname.
2. Opname → all Kitchen items with "Sistem …". Fill Gula pasir 4,5, Ayam fillet = its stock,
   leave Bawang merah blank. Each counted row shows "diisi Staf Kitchen · {jam}".
3. Ringkasan → "2 dihitung · 1 selisih · 1 tidak dihitung", Gula −1,5. Kembali keeps values.
4. Leave the page, open Beranda → "Lanjutkan opname · 2 dari 3 dihitung"; reopen, values intact.
5. Second browser as admin opens Opname Kitchen → same draft; fills Bawang merah; the staff
   browser sees it after refresh.
6. DevTools offline: fill a count → "belum terkirim"; reload page offline → it opens with the
   value; Simpan shows "Sambungkan internet untuk menyimpan". Back online → mark disappears within
   20 s.
7. Simpan opname → "Opname tersimpan · n barang disesuaikan"; Stok shows the counted numbers,
   blank item unchanged, "Opname terakhir hari ini {jam} · Staf Kitchen"; today's list shows
   Opname rows without edit.
8. Time a 30-item opname with known numbers: < 10 min (SC-003).

## Recorded results

(filled in by /speckit-implement)
