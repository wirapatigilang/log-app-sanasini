# Contract: Database (items)

Migration `supabase/migrations/<timestamp>_items.sql`. Functions are `security definer`, run in
one transaction, check `app.is_admin()` first, and raise the listed message key on refusal. The
Server Action maps keys to Indonesian text (see [ui.md](ui.md)).

`p_pars` is a JSON object from location id to par level, e.g. `{"bar": 2, "kitchen": 5.5}`;
the keys are the locations the item is used in.

## admin_create_item(p_nama text, p_kategori text, p_satuan text, p_pars jsonb) returns uuid

- Inserts `items`, one `item_locations` row per key, and `item_changes` rows: `created`, then
  `location_added` (new_value = par level) per location.
- Errors: `not_admin`, `nama_required`, `kategori_required`, `invalid_satuan`,
  `location_required` (empty `p_pars`), `invalid_location`, `invalid_par` (negative, not a number,
  or more than 2 decimals), `nama_taken`.

## admin_update_item(p_id uuid, p_nama text, p_kategori text, p_satuan text, p_pars jsonb, p_active boolean) returns void

- Updates changed fields; for locations: key not in an active row → activate or insert
  (`location_added`); active row missing from `p_pars` → `active = false`
  (`location_removed`, old_value = last par); par changed → `par_level` (old, new).
- One `item_changes` row per actual change (SC-004: exactly one row per par change).
- Errors: same as create plus `not_found`.

## Read access (RLS) — must hold for direct requests (SC-002)

| Caller | Request | Expected |
|--------|---------|----------|
| staf Bar | select `items` | only active items with an active Bar row |
| staf Bar | select `item_locations` | only active Bar rows of active items; no Kitchen rows |
| staf Bar | select `item_changes` | nothing |
| staf | insert / update / delete on `items`, `item_locations`, `item_changes` | refused, 0 rows changed |
| staf | call `admin_create_item` / `admin_update_item` | `not_admin` |
| anon | any select or function | nothing / refused |
| admin | select `items`, `item_locations` | all rows, active and inactive |
| staf Kitchen | same as staf Bar, mirrored | mirrored |
