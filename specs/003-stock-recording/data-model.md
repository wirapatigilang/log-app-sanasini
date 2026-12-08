# Data Model: Pencatatan Stok

Builds on `locations`, `profiles` (feature 001) and `items`, `item_locations` (feature 002).

## stock_movements

| Column | Type | Rules |
|--------|------|-------|
| id | uuid pk default `gen_random_uuid()` | |
| item_id | uuid not null | FK (`item_id`, `location_id`) → `item_locations` |
| location_id | text not null | |
| tipe | text not null | in (`masuk`, `keluar`, `waste`) |
| qty | numeric(12,2) not null | `masuk` → qty > 0; `keluar`/`waste` → qty < 0 |
| catatan | text | null or `char_length` ≤ 200, trimmed, empty → null |
| user_id | uuid not null → profiles | the recorder |
| created_at | timestamptz not null default now() | |
| deleted_at | timestamptz | null = counted |
| deleted_by | uuid → profiles | set together with `deleted_at` |

- Check: `(deleted_at is null) = (deleted_by is null)`.
- Index: (`location_id`, `item_id`) where `deleted_at is null`; (`location_id`, `created_at`).
- Never deleted (no delete grant, no delete policy).

## stock_movement_changes

| Column | Type | Rules |
|--------|------|-------|
| id | bigint identity pk | |
| movement_id | uuid not null → stock_movements | |
| changed_by | uuid not null → profiles | |
| change | text not null | in (`tipe`, `qty`, `catatan`, `deleted`) |
| old_value | text | |
| new_value | text | |
| changed_at | timestamptz not null default now() | |

RLS on, no policies (written only by functions; read by service role / future history feature).

## view current_stock (security_invoker)

One row per active `item_locations` row of an active item:
`item_id, location_id, nama, kategori, satuan, par_level, stok, is_kritis` where
`stok = coalesce(sum(qty) filter (where deleted_at is null), 0)` and `is_kritis = stok < par_level`.

## Helpers

- `app.wib_date(timestamptz) returns date` — `(ts at time zone 'Asia/Jakarta')::date`, immutable.

## State of a movement

`active` (deleted_at null) → `deleted` (soft delete, terminal). Edits keep it active and write
one `stock_movement_changes` row per changed field. Staff may edit/delete only their own active
movement of the current WIB date in a location they can access; admin any active movement.
