# Contract: Database (stock movements)

Migration `supabase/migrations/<timestamp>_stock_movements.sql`. Functions are `security
definer`, `set search_path = ''`, run in one transaction, raise the listed message key on refusal,
and are granted to `authenticated` only. The Server Actions map keys to Indonesian text
([ui.md](ui.md)). `p_qty` is always positive; the function applies the sign from `p_tipe`.

## record_movement(p_item_id uuid, p_location_id text, p_tipe text, p_qty numeric, p_catatan text, p_allow_negative boolean) returns numeric

- Caller must have an active profile and `app.can_access_location(p_location_id)`.
- The item must be active and have an active `item_locations` row for the location (locked
  `for update`).
- Inserts one `stock_movements` row (`user_id = auth.uid()`), returns the new stock.
- Errors: `not_allowed` (no profile / other location), `item_unavailable` (inactive item or not
  used in the location), `invalid_tipe`, `invalid_qty` (≤ 0, null, more than 2 decimals, or
  above 9 999 999), `catatan_too_long` (> 200), `negative_stock` (result < 0 and
  `p_allow_negative` false; `detail` = resulting stock as text).

## update_movement(p_id uuid, p_tipe text, p_qty numeric, p_catatan text, p_allow_negative boolean) returns numeric

- Allowed for admin on any active movement; for staf only on their own active movement whose
  `app.wib_date(created_at)` is today and whose location they can access.
- Locks the item_locations row, updates changed fields, writes one `stock_movement_changes` row
  per changed field (`tipe`, `qty`, `catatan`; old and new as text), returns the new stock.
- Errors: `not_found` (missing or already deleted), `not_owner`, `past_day`, `not_allowed`
  (no profile, or staf who can no longer access the location), plus the validation
  errors of `record_movement` (`negative_stock` when the edit makes stock < 0).

## delete_movement(p_id uuid) returns numeric

- Same permission rule as `update_movement`. Sets `deleted_at = now()`, `deleted_by =
  auth.uid()`, writes `stock_movement_changes` (`deleted`, old_value = qty), returns new stock.
- Errors: `not_found`, `not_owner`, `past_day`, `not_allowed`.

## Read access (RLS) — must hold for direct requests (SC-003)

| Caller | Request | Expected |
|--------|---------|----------|
| staf Bar | select `stock_movements` | only Bar rows (any recorder, including deleted) |
| staf Bar | select `current_stock` | only Bar rows of active items used in Bar |
| staf Bar | select `stock_movement_changes` | nothing |
| staf | insert / update / delete on `stock_movements`, `stock_movement_changes` | refused, 0 rows changed |
| staf Bar | `record_movement` for `kitchen` | `not_allowed` |
| staf Bar | `record_movement` for a Kitchen-only or inactive item in `bar` | `item_unavailable` |
| staf | `update_movement` / `delete_movement` on another user's movement | `not_owner` |
| staf | `update_movement` / `delete_movement` on own movement from yesterday (WIB) | `past_day` |
| admin | any of the three functions on any location / any day | succeeds |
| anon | any select or function | nothing / refused |

## Stock math (SC-002) — must hold

- `current_stock.stok` = sum of `qty` of non-deleted movements for that item+location, 0 when none.
- After `update_movement` the sum uses the new qty; after `delete_movement` the row no longer
  counts; `is_kritis` = `stok < par_level`.
- Concurrent `record_movement` calls on the same item+location both count.
