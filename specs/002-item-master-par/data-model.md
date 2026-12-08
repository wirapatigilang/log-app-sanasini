# Data Model: Master Barang dan Par Level

Builds on feature 001 (`locations`, `profiles`, helpers `app.is_admin()`,
`app.can_access_location()`). All timestamps `timestamptz`, shown in WIB.

## items

| Column | Type | Rules |
|--------|------|-------|
| id | uuid | primary key, default `gen_random_uuid()` |
| nama | text | not null, `btrim`, 1–80 chars; unique index on `lower(nama)` (FR-002) |
| kategori | text | not null, `btrim`, 1–40 chars (FR-003) |
| satuan | text | not null, check in `('L','ml','kg','g','pcs','btl','pak')` (FR-004) |
| active | boolean | not null, default true (FR-007) |
| created_by | uuid | not null, references `profiles(id)` |
| created_at | timestamptz | not null, default `now()` |

Never deleted (no delete policy, no delete in functions).

## item_locations

| Column | Type | Rules |
|--------|------|-------|
| item_id | uuid | references `items(id)` |
| location_id | text | references `locations(id)` |
| par_level | numeric(10,2) | not null, check `>= 0` (FR-005) |
| active | boolean | not null, default true; false = item no longer used here (FR-009) |

Primary key `(item_id, location_id)`. Rule enforced in the functions: every item keeps at least
one active row.

## item_changes (audit, FR-010)

| Column | Type | Rules |
|--------|------|-------|
| id | bigint | identity primary key |
| item_id | uuid | not null, references `items(id)` |
| changed_by | uuid | not null, references `profiles(id)` |
| change | text | check in `('created','nama','kategori','satuan','active','location_added','location_removed','par_level')` |
| location_id | text | references `locations(id)`; set for `location_*` and `par_level` |
| old_value | text | null for `created` and `location_added` |
| new_value | text | null for `location_removed` |
| changed_at | timestamptz | not null, default `now()` |

`created` stores `new_value = '<nama>/<kategori>/<satuan>'` plus one `location_added` row per
location with its par level.

## State

- Item: `active` ⇄ `inactive` (admin only). Inactive items keep their `item_locations` rows.
- Item location: `active` ⇄ `inactive` (admin only); par level kept while inactive and restored
  value is whatever the admin enters when re-adding.

## Visibility (RLS, see contracts/database.md)

| Who | items | item_locations | item_changes |
|-----|-------|----------------|--------------|
| admin | all | all | none (no policy) |
| staf | active, with an active row in own location | own location, active row of an active item | none |
