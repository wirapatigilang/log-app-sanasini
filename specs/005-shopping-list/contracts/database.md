# Contract: Database (daftar belanja)

Migration `supabase/migrations/20261208000008_purchase_lists.sql`. Public functions are
`security definer`, `set search_path = ''`, one transaction each, raise the listed key on refusal,
granted to `authenticated` (tick: `service_role` only). Server Actions map keys to Indonesian text
([ui.md](ui.md)).

List managers = admin or supervisor, checked in one place: `app.can_manage_purchase()` (role in
`admin`, `supervisor`; the supervisor role itself arrives with feature 006, and supervisor read
access comes from `app.can_access_location` treating supervisor like admin there).

Common checks for manager writes on a list (`app.list_for_update(p_list_id)`): list exists
(`not_found`), caller is a list manager (`not_allowed`), `tanggal` = today WIB (`past_list`), status draft
(`list_done`), row locked `for update`.

## Internal

- `app.suggest_qty(par numeric, stok numeric, satuan text) returns numeric` —
  `par * 2 - stok`, `ceil` for pcs/btl/pak, ceil to 2 decimals otherwise.
- `app.build_purchase_list(p_tanggal date, p_by uuid) returns uuid` — insert list on conflict do
  nothing; if inserted, add one `auto` row per `current_stock` row with `stok < par_level`
  (snapshot stok, par, saran = final). Returns the list id either way; never changes an existing
  list.
- `app.purchase_list_tick(p_now timestamptz) returns uuid` — if the WIB time of `p_now` ≥
  `purchase_list_time`, `build_purchase_list(wib_date(p_now), null)`; else null.
- pg_cron job `purchase-list-tick`, `*/5 * * * *`, `select app.purchase_list_tick(now())`.

## purchase_list_run(p_now timestamptz) returns uuid  — service_role only

Thin public wrapper of `app.purchase_list_tick` so tests can drive the schedule at any time.

## purchase_list_ensure() returns uuid

- Any authenticated user. Same as the tick at `now()`: returns today's list id, creating it if the
  set time has passed; null before that time when no list exists.

## purchase_list_create_now() returns uuid

- List manager only (`not_allowed`). Creates today's list regardless of the time (`created_by` = caller);
  returns the existing one if already there.

## purchase_list_rebuild(p_list_id uuid) returns jsonb

- Common checks. Untouched auto rows: update in place (snapshot, saran, final) if still below par,
  delete otherwise; insert auto rows for qualifying item–locations with no row; touched rows
  unchanged. Sets rebuilt_by/at. Returns `{added, updated, dropped, kept}`.

## purchase_list_set_final(p_row_id uuid, p_qty numeric) returns void

- Common checks via the row's list; row not removed (`not_found`); `invalid_qty` unless
  `0 < p_qty <= 9999999` with ≤ 2 decimals. Sets qty_final, edited_at, updated_by/at.

## purchase_list_set_bought(p_row_id uuid, p_bought boolean) returns void

- Common checks; row not removed. Sets or clears bought_by/at; updated_by/at. Never touches stock.

## purchase_list_add(p_list_id uuid, p_item_id uuid, p_location_id text, p_qty numeric) returns uuid

- Common checks; `invalid_qty`; item active and active in the location (`item_unavailable`);
  existing non-removed row → `already_listed`; existing removed row → restore (clear removed_*,
  set qty_final, edited_at); otherwise insert `manual` row with snapshot stok/par, `qty_saran`
  null. Returns the row id.

## purchase_list_remove(p_row_id uuid) returns void

- Common checks; sets removed_by/at, updated_by/at (idempotent on an already removed row).

## purchase_list_done(p_list_id uuid) / purchase_list_reopen(p_list_id uuid) returns void

- Done: common checks; sets status `selesai`, done_by/at.
- Reopen: list manager, today only (`past_list`), status must be `selesai` (`not_done`); sets `draft`,
  clears done_*.

## purchase_list_set_time(p_time time) returns void

- Admin only (supervisor refused: settings stay with the owner). Updates `app_settings`; existing lists unchanged.

## Read access (RLS)

- `app_settings`, `purchase_lists`: select for authenticated.
- `purchase_list_items`: select when `app.is_admin() or app.can_access_location(location_id)`.
- No insert/update/delete policies; anon has nothing.
