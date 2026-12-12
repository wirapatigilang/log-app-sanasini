# Research: Daftar Belanja Otomatis

## R1. Scheduling the morning list

- **Decision**: `pg_cron` job `purchase-list-tick` every 5 minutes calling
  `app.purchase_list_tick(now())`, which creates today's list (WIB) if the current WIB time is at
  or past `app_settings.purchase_list_time` and no list exists. Opening `/belanja` after that time
  calls the same creation (`purchase_list_ensure`), so a missed run is healed on first view.
- **Rationale**: `pg_cron` 1.6 ships with Supabase local and hosted (free tier). A fixed tick means
  changing the time is just updating one setting row; no job rescheduling or WIB→UTC cron math.
  Worst-case delay 5 minutes, well inside SC-005.
- **Alternatives**: cron at the exact time, rescheduled on every setting change (fragile, UTC
  conversion); Vercel Schedules hitting an API route (needs a secret endpoint and service key in
  the app); create-on-open only (staff/owner might see "belum ada" and the list would carry the
  opener's time instead of 07.00).

## R2. One list per date

- **Decision**: `unique (tanggal)` and `insert … on conflict (tanggal) do nothing`; the builder
  fills rows only when its insert won. Rebuild locks the list row `for update`.
- **Rationale**: concurrent tick + ensure + admin "Buat sekarang" all race safely (SC-002).

## R3. Suggestion and rounding

- **Decision**: `app.suggest_qty(par, stok, satuan)` = `par * 2 - stok`, then `ceil` for
  `pcs`, `btl`, `pak`; `ceil(x * 100) / 100` for `kg`, `g`, `L`, `ml` (spec Q1 B). Stock and par
  are already 2-decimal, so the decimal branch only guards future data.
- **Selection**: `current_stock` rows (item active, item_location active) with `stok < par_level`
  (the same `is_kritis` the Stok page shows). Par 0 never qualifies.

## R4. Rebuild without overwriting admin work

- **Decision**: a row is *touched* when `source = 'manual'`, `edited_at is not null` (final amount
  changed), `bought_at is not null`, or `removed_at is not null`. Touched rows never change on
  rebuild. Untouched auto rows are system working data (like draft opname counts): rebuild
  updates them in place (new snapshot, saran, final = saran) when still below par and deletes
  them when not; it inserts rows for newly qualifying item–locations that have no row at all.
  Deleting untouched rows loses no one's work and nothing auditable.
- **Alternatives**: keep a separate "removed items" table (an extra entity; the soft-removed row
  already records it, spec Q2 A).

## R5. Editing rules

- Only admin; only today's list (`tanggal = app.wib_date(now())`); only `draft`, except
  `purchase_list_reopen` (done → draft, today only). Past lists are read-only whatever the status.
- Final amount: `> 0`, `<= 9999999`, ≤ 2 decimals (`invalid_qty`).
- Add: item active and active in that location (`item_unavailable`); an existing non-removed row
  for the item–location → `already_listed`; an existing removed row is restored with the new
  amount (`source` unchanged, `removed_*` cleared, `edited_at` set).
- Two admins: last write wins (spec edge case).

## R6. Offline at the market

- **Decision**: move `src/app/(app)/opname/[lokasi]/queue.ts` to `src/lib/queue.ts`, generic:
  `enqueue(store, key, id, value)`, `pending(store, key)`, `flush(store, key, send)`. Opname keeps
  its behaviour (it computes `stokSeen` before enqueueing). The list queues `{ rowId, bought?,
  final? }` per row; key `belanja-queue:<listId>`. `public/sw.js` adds `/belanja` to its
  network-first rule.
- **Rationale**: owners check items off at the market where signal is weak (Constitution IV);
  reuse instead of a second queue.
- **Not queued**: add, remove, rebuild, done, reopen, set time — disabled offline with
  "Sambungkan internet untuk {aksi}".

## R7. Time setting

- **Decision**: `app_settings` single row (`id = true` primary key check), column
  `purchase_list_time time not null default '07:00'`; read by everyone authenticated, written by
  `purchase_list_set_time` (admin). Changing it never touches an existing list (spec edge case).
