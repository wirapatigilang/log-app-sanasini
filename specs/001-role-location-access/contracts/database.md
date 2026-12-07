# Contract: Database functions (RPC)

Called with the signed-in user's session, so `auth.uid()` is the actor. All are
`security definer`, run in one transaction, and raise a Postgres error with the listed message
key on refusal. The Server Action maps keys to Indonesian text (see [ui.md](ui.md)).

Common precondition for every function: `app.is_admin()` is true, else `not_admin`.

## admin_create_profile(p_id uuid, p_nama text, p_email text, p_role text, p_location_id text)

- Inserts the `profiles` row and one `user_changes` row (`change = 'created'`,
  `new_value = '<role>/<location or ->'`).
- Errors: `not_admin`, `location_required` (staf without location), `location_not_allowed`
  (admin with location), `email_taken`.

## admin_update_profile(p_id uuid, p_nama text, p_role text, p_location_id text, p_active boolean)

- Writes one `user_changes` row per field that actually changed (`nama`, `role`, `location`,
  `active`), with old and new values.
- `staf → admin` clears `location_id`.
- When `active` becomes false: sets `sessions_revoked_at = now()` and deletes the user's rows in
  `auth.sessions`.
- Locks all active admin rows (`for update`) before checking the last-admin rule.
- Errors: `not_admin`, `location_required`, `last_admin` (change would leave zero active
  admins, including an admin deactivating or demoting themself as the last one),
  `self_deactivate` (an admin deactivating their own account while other admins are active).
- Returns `active_changed boolean` so the action knows to ban or unban.

## admin_set_password(p_id uuid, p_password text)

Migration `20261208000003_password_and_self_guard.sql` (replaces `admin_record_password_change`).

- Sets the bcrypt hash in `auth.users`, sets `sessions_revoked_at = now()`, deletes the user's
  `auth.sessions` rows, writes `user_changes` (`change = 'password'`, no values), all in one
  transaction.
- Errors: `not_admin`, `weak_password` (< 8 characters), `not_found`.
- Trigger `guard_password_change` on `auth.users` refuses any other password update, including a
  user calling the Auth API to change their own password (FR-006).

## Direct table access (must be refused, tested in SC-001)

| Caller | Attempt | Expected |
|--------|---------|----------|
| staf Bar | select `locations` | only `bar` |
| staf Bar | select `profiles` | only own row |
| staf Bar | select `profile_names` | Bar users + admins, no Kitchen staff |
| staf Bar | insert/update `profiles` (any row, incl. own role or location) | 0 rows changed / error |
| staf Bar | call any `admin_*` function | `not_admin` |
| staf Bar | select/insert `user_changes` | nothing returned / error |
| any user | after deactivation or password change, with the old access token | all selects above return nothing |
| anon | any table or function | nothing / error |
