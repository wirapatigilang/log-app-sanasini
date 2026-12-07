# Research: Akun dan Akses per Peran dan Lokasi

Stack is fixed by `PROJECT_BRIEF.md` §5 (Next.js App Router + Supabase + shadcn/ui, hosted on
Netlify). Research below only settles how this feature uses it.

## R1. Session handling in Next.js 16

- **Decision**: `@supabase/ssr` with cookie sessions. `src/proxy.ts` (Next 16 renamed
  `middleware` to `proxy`) only refreshes the session cookie and does an optimistic redirect to
  `/login` when there is no session. All real checks happen in a Data Access Layer
  (`src/lib/auth.ts`, memoized with React `cache`) and in Postgres RLS.
- **Rationale**: Next.js docs (`node_modules/next/dist/docs/app/guides/authentication.md`)
  say Proxy runs on every route, including prefetches, and must not hit the database. Role,
  location and active status must be read fresh on every request (FR-008, FR-014), so they are
  read in the DAL, not stored in the cookie or JWT.
- **Alternatives**: role in JWT via a custom access token hook (rejected: stale until token
  refresh, breaks FR-014); client-side Supabase client (rejected: not needed, all mutations are
  Server Actions).

## R2. Long-lived session on the phone (FR-002, SC-004)

- **Decision**: keep Supabase defaults: 1-hour access token, refresh token that does not expire
  on its own. No inactivity timeout (clarified: one person per device).
- **Rationale**: the session then lasts until logout, deactivation or admin password change.

## R3. Deactivation and admin password change must end live sessions (FR-002, FR-008, SC-006)

- **Decision**: three layers, all set in one place (see contracts):
  1. `profiles.sessions_revoked_at` is set to `now()` on deactivate and on password change.
     RLS helper `app.current_profile()` returns nothing when `active = false` or when the JWT
     `iat` is older than `sessions_revoked_at`. The DAL uses the same row, so the next request is
     refused and redirected to `/login`.
  2. The user's rows in `auth.sessions` are deleted, so the refresh token cannot mint a new
     access token with a fresh `iat`.
  3. On deactivate the auth user is banned (`ban_duration: '876000h'`, unbanned with `'none'`),
     so a new login fails with error code `user_banned`, mapped to
     "Akun Anda nonaktif. Hubungi admin."
- **Rationale**: Supabase does not revoke existing sessions on an admin password update, and an
  access token stays valid up to 1 hour. Layer 1 makes the cut immediate; layer 2 stops refresh.
- **Risk to verify in the first task**: deleting from `auth.sessions` from a `security definer`
  function owned by `postgres`. Fallback: call the Auth admin API per session.

## R4. Admin user management with audit (FR-005–FR-009, FR-015)

- **Decision**: profile changes go through `security definer` SQL functions called with the
  admin's own session (`auth.uid()` = actor). Each function checks `app.is_admin()`, applies the
  change, writes `user_changes` rows in the same transaction, and enforces "at least one active
  admin" with `select … for update` on admin rows. Auth-side operations (create user, set
  password, ban) use the service-role key in Server Actions, only after the DAL confirms the
  caller is an active admin.
- **Rationale**: audit and the last-admin rule stay atomic and cannot be skipped by calling the
  table directly. The service-role key never reaches the browser.
- **Create flow**: Auth admin `createUser` (email confirmed) → `admin_create_profile` RPC. If the
  RPC fails, the action deletes the just-created auth user so no orphan login exists.
- **Alternatives**: DB triggers on `profiles` for audit (rejected: inserts by the service role
  have no `auth.uid()`, so the actor would be lost).

## R5. Staff may see colleague names only (FR-011)

- **Decision**: `profiles` RLS: a user reads only their own row; admins read all. A view
  `profile_names (id, nama)` owned by `postgres` exposes names filtered to the caller's location
  plus all admins (admins see everyone).
- **Rationale**: RLS filters rows, not columns; a narrow view is the smallest way to hide email,
  role and status.

## R6. Location identity

- **Decision**: `locations.id` is a text key: `'bar'`, `'kitchen'`. Seeded in the migration.
- **Rationale**: readable URLs (`/stok/bar`) and policies without lookups; exactly two fixed
  locations.

## R7. Testing (Constitution V, SC-001)

- **Decision**: Vitest integration tests against the local Supabase stack (`supabase start`,
  needs Docker). Tests sign in as seeded users with `@supabase/supabase-js` and call the database
  directly, which is exactly the "outside the UI" path of FR-010.
- **Alternatives**: pgTAP (rejected: second test language); Playwright for redirects (rejected
  for now: extra dependency; redirects are covered by the quickstart walkthrough).

## R8. Replace the pre-brief scaffold

- **Decision**: delete `db/schema.sql`, `src/lib/db.ts`, the `postgres` dependency, the
  `db:migrate` script, and the local `sanasini` database. Schema now lives in
  `supabase/migrations/` (Constitution: versioned migrations).
