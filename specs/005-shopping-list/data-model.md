# Data Model: Daftar Belanja Otomatis

All in migration `supabase/migrations/20261208000008_purchase_lists.sql`. RLS on every table, no
write policies, `revoke all … from anon`.

## app_settings

| Column | Type | Rules |
|--------|------|-------|
| id | boolean pk | default true, `check (id)` (single row) |
| purchase_list_time | time | not null, default `07:00` (WIB) |
| updated_by | uuid fk profiles | null until first change |
| updated_at | timestamptz | default now() |

Seeded with one row by the migration. Select: authenticated.

## purchase_lists

| Column | Type | Rules |
|--------|------|-------|
| id | uuid pk | default gen_random_uuid() |
| tanggal | date | not null, **unique** (WIB date) |
| status | text | `draft` \| `selesai`, default `draft` |
| created_by | uuid fk profiles | null = created by schedule or on open |
| created_at | timestamptz | default now() |
| rebuilt_by / rebuilt_at | uuid / timestamptz | set together on each manual rebuild |
| done_by / done_at | uuid / timestamptz | set together iff status = `selesai` (cleared on reopen) |

State: `draft` → `selesai` (admin, today only) → `draft`
(reopen, today only). Lists with `tanggal` before today are read-only in any status.

Select: authenticated (staff need the header to see their rows).

## purchase_list_items

| Column | Type | Rules |
|--------|------|-------|
| id | uuid pk | default gen_random_uuid() |
| list_id | uuid fk purchase_lists | not null |
| item_id | uuid fk items | not null |
| location_id | text fk locations | not null |
| unique (list_id, item_id, location_id) | | one row per item–location per list, removed included |
| source | text | `auto` \| `manual` |
| stok | numeric(12,2) | snapshot when the row was created or last rebuilt |
| par_level | numeric(10,2) | snapshot, same moment |
| qty_saran | numeric(12,2) | null for `manual`; > 0 for `auto` |
| qty_final | numeric(12,2) | not null, > 0, ≤ 9999999 |
| edited_at | timestamptz | set when admin changes qty_final (or restores a removed row) |
| bought_by / bought_at | uuid / timestamptz | set together when checked, cleared when unchecked |
| removed_by / removed_at | uuid / timestamptz | set together when admin removes; row stays |
| updated_by / updated_at | uuid / timestamptz | last admin change of any kind |

Derived: **touched** = `source = 'manual' or edited_at is not null or bought_at is not null or
removed_at is not null`. Progress "x dari y" counts non-removed rows; x = those with bought_at.

Select: admin all; staf rows where `app.can_access_location(location_id)`.

Removed rows are hidden from the list UI and the progress but keep the record of the decision
(spec Q2 A).
