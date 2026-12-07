# Data Model: Akun dan Akses per Peran dan Lokasi

All tables live in `public` with RLS enabled. Helper functions live in schema `app`.
No row is ever hard-deleted (Constitution I).

## locations

| Field | Type | Rules |
|-------|------|-------|
| id | text PK | `'bar'` or `'kitchen'`; seeded by the migration |
| nama | text not null | `'Bar'`, `'Kitchen'` |

RLS: select where `app.can_access_location(id)`. No insert/update/delete for any app role.

## profiles

One row per auth user. `id` = `auth.users.id`.

| Field | Type | Rules |
|-------|------|-------|
| id | uuid PK, FK `auth.users(id)` | |
| nama | text not null | trimmed, 1–80 chars |
| email | text not null unique | lowercase copy of the auth email, for the admin list |
| role | text not null | `'admin'` or `'staf'` |
| location_id | text FK `locations(id)` null | check: `role = 'staf'` ⇔ `location_id is not null` |
| active | boolean not null default true | |
| sessions_revoked_at | timestamptz not null default `'-infinity'` | set to `now()` on deactivate and password change |
| created_at | timestamptz not null default now() | |

RLS:
- select: own row (`id = auth.uid()`) or `app.is_admin()`.
- insert / update / delete: none. All writes go through the admin functions in
  [contracts/database.md](contracts/database.md).

State transitions:
- `active: true → false`: sets `sessions_revoked_at`, deletes the user's `auth.sessions`, bans the
  auth user. Refused when it would leave zero active admins.
- `active: false → true`: unbans; the old password works again.
- `role: staf → admin`: `location_id` becomes null. `admin → staf`: `location_id` required;
  refused when it would leave zero active admins.

## user_changes (audit)

| Field | Type | Rules |
|-------|------|-------|
| id | bigint identity PK | |
| user_id | uuid FK `profiles(id)` not null | the user that was changed |
| changed_by | uuid FK `profiles(id)` not null | the admin who made the change |
| change | text not null | `'created'`, `'nama'`, `'role'`, `'location'`, `'active'`, `'password'` |
| old_value | text null | |
| new_value | text null | never the password itself |
| changed_at | timestamptz not null default now() | shown in WIB when a report screen exists |

RLS: enabled, no policies (written only by `security definer` functions; no screen in this
feature, per clarification).

## View: profile_names

`(id, nama)` of profiles the caller may name: all rows for admins; for staff, users in the same
location plus all admins. Includes inactive users (their names appear in history). Owned by
`postgres`, granted `select` to `authenticated`.

## Helper functions (schema `app`, `stable`, `security definer`)

| Function | Returns |
|----------|---------|
| `current_profile()` | caller's `profiles` row, or nothing if inactive or the JWT `iat` is older than `sessions_revoked_at` |
| `is_admin()` | `current_profile().role = 'admin'` |
| `can_access_location(loc text)` | `is_admin()` or `current_profile().location_id = loc` |

Every later table with a `location_id` MUST use `app.can_access_location(location_id)` in its
select, insert and update policies and add an RLS test (spec Assumptions, Constitution II).
