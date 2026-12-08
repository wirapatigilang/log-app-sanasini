# Data Model: Stock Opname

## opname_sessions (new)

| Column | Type | Rules |
|--------|------|-------|
| id | uuid pk | `gen_random_uuid()` |
| location_id | text | fk `locations`, not null |
| status | text | `draft` \| `saved` \| `discarded`, default `draft` |
| started_by | uuid | fk `profiles`, not null |
| started_at | timestamptz | default `now()` |
| saved_by, saved_at | uuid, timestamptz | both set iff `status = 'saved'` |
| discarded_by, discarded_at | uuid, timestamptz | both set iff `status = 'discarded'` |
| catatan | text | ≤ 200 chars, optional, set at save |

- Unique index `(location_id) where status = 'draft'` (one draft per location).
- Index `(location_id, saved_at desc) where status = 'saved'` (last opname).
- Transitions: draft → saved (`opname_save`), draft → discarded (`opname_discard`). No other
  transition; saved and discarded rows are final.

## opname_counts (new)

| Column | Type | Rules |
|--------|------|-------|
| session_id | uuid | fk `opname_sessions`, pk part |
| item_id | uuid | fk `items`, pk part; composite fk to `item_locations(item_id, location_id)` is not used because items may be detached during a draft |
| fisik | numeric(12,2) | null = not counted; else `>= 0 and <= 9999999` |
| stok_pembanding | numeric(12,2) | set with every non-null fisik (R3) |
| counted_by | uuid | fk `profiles`, last writer |
| counted_at | timestamptz | server time of last write |
| selisih | numeric(12,2) | null until saved; at save fisik − stok_pembanding, or null if the item was no longer active in the location |

## stock_movements (changed)

- `tipe` check adds `opname`.
- New column `opname_session_id uuid` fk `opname_sessions`, null for other tipes.
- qty check becomes: `(tipe = 'masuk' and qty > 0) or (tipe in ('keluar','waste') and qty < 0)
  or (tipe = 'opname' and qty <> 0 and opname_session_id is not null)`; and `opname_session_id is
  null or tipe = 'opname'`.
- Opname rows: `user_id` = saver, `created_at` = save time, `catatan` = session catatan.

## RLS

- `opname_sessions`, `opname_counts` (via session): select when
  `app.can_access_location(location_id)`; revoke all from anon; no insert/update/delete policies.
- `current_stock` unchanged; it already sums opname rows.
