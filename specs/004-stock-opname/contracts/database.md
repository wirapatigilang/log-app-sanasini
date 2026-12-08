# Contract: Database (stock opname)

Migration `supabase/migrations/<timestamp>_stock_opname.sql`. Functions are `security definer`,
`set search_path = ''`, one transaction each, raise the listed key on refusal, granted to
`authenticated` only. Server Actions map keys to Indonesian text ([ui.md](ui.md)).

## opname_start(p_location_id text) returns uuid

- Caller needs `app.can_access_location(p_location_id)` → else `not_allowed`.
- Returns the existing draft for the location, or creates one (`started_by = auth.uid()`).
  Concurrent calls return the same id (insert … on conflict on the partial unique index).

## opname_set_count(p_session_id uuid, p_item_id uuid, p_fisik numeric, p_stok_seen numeric default null) returns numeric

- Session must exist, be `draft` (`not_draft`), in an accessible location (`not_allowed`).
- Item must be active and used actively in the location (`item_unavailable`).
- `p_fisik` null → mark not counted (fisik and pembanding null). Otherwise `invalid_qty` unless
  `0 <= p_fisik <= 9999999` with ≤ 2 decimals.
- Pembanding = `p_stok_seen` if given (≤ 2 decimals, `invalid_qty` otherwise; negative allowed),
  else `app.stock_of(item, location)` under the item_locations row lock.
- Upsert on (session, item); sets `counted_by = auth.uid()`, `counted_at = now()`; returns the
  stored pembanding (null when cleared). Calling twice with the same values leaves one row.

## opname_save(p_session_id uuid, p_catatan text) returns jsonb

- Locks the session; `not_found`, `not_allowed`, `not_draft` (already saved or discarded),
  `no_counts` (no row with fisik), `catatan_too_long`.
- For each counted row (ordered by item_id, item_locations locked): if the item is still active
  in the location, selisih = fisik − pembanding; insert an `opname` movement when selisih ≠ 0;
  otherwise selisih stays null. Sets saved_by/saved_at/status.
- Returns `{ "counted": n, "changed": m, "skipped": k }`.

## opname_discard(p_session_id uuid) returns void

- Allowed for admin or `started_by = auth.uid()` with location access; else `not_allowed`.
  `not_draft` if not a draft. Sets status `discarded`, discarded_by/at. Stock untouched.

## Changes to feature 003 functions

- `app.assert_can_edit` raises `opname_locked` for tipe `opname` (admin included), so
  `update_movement` / `delete_movement` refuse opname rows.
- `record_movement` keeps refusing tipe `opname` (`invalid_tipe`).

## Must hold (tests)

| Case | Expected |
|------|----------|
| staf Bar `opname_start('kitchen')` / `set_count` / `save` / `discard` on a Kitchen session | `not_allowed` |
| two `opname_start('bar')` calls | same id, one draft row |
| count Gula 4,5 when stock 6, save | one opname movement −1,5; `current_stock` = 4,5 |
| count equal to stock | no movement, selisih 0 |
| item left blank | stock unchanged, no movement |
| fisik 0 | movement −stock; stock 0 |
| count at stock 5, then `record_movement` keluar 1, save with fisik 4 | movement −1, final stock 3 |
| `p_stok_seen` = 5 while server stock is 7, fisik 4 | movement −1, final stock 6 |
| same `set_count` sent twice | one count row, one movement after save |
| second person overwrites count | last value and counted_by stored |
| `opname_save` twice | second `not_draft`, movements written once |
| `update_movement` / `delete_movement` on an opname row (staf and admin) | `opname_locked` |
| staf non-starter `opname_discard` | `not_allowed`; starter and admin succeed |
| direct insert/update on the new tables | refused |
| anon | nothing / refused |
| staf Bar select sessions/counts | only Bar |
