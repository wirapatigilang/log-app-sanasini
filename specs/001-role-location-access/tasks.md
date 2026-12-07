---

description: "Task list for Akun dan Akses per Peran dan Lokasi"
---

# Tasks: Akun dan Akses per Peran dan Lokasi

**Input**: Design documents from `specs/001-role-location-access/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included. SC-001 requires the location isolation to be proven by tests, and
Constitution V requires tests for core logic before a feature is done. Write each story's tests
first and confirm they fail before implementing.

**Organization**: Tasks are grouped by user story so each story can be built and tested on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US4)

## Path Conventions

Single Next.js project at the repository root: `src/`, `supabase/`, `tests/` (plan.md).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Replace the pre-brief scaffold and install the brief's stack.

- [X] T001 Remove the pre-brief scaffold (research R8): delete `db/schema.sql` and `src/lib/db.ts`, run `npm uninstall postgres`, remove the `db:migrate` script from `package.json`, run `dropdb sanasini`
- [X] T002 Install dependencies: `npm install @supabase/ssr @supabase/supabase-js` and `npm install -D supabase vitest`; add scripts to `package.json`: `"typecheck": "tsc --noEmit"`, `"test": "vitest run"`
- [X] T003 Run `npx supabase init` to create `supabase/config.toml`; in it set `[auth.email] enable_confirmations = false` and leave refresh-token expiry at its default (research R2)
- [X] T004 [P] Run `npx shadcn@latest init` and add components `button input label card tabs select switch badge` into `src/components/ui/`; in `src/app/globals.css` set `--primary: #005455`, `--destructive: #F04E25`, `--radius: 0.625rem`; make the shadcn `Button` and `Input` default to `h-11` and inputs to `text-base` (16px) (Constitution III)
- [X] T005 [P] Replace `.env.example` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`; create `vitest.config.ts` with `environment: 'node'` that loads `.env.local` via Vite `loadEnv(mode, process.cwd(), '')`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Schema, RLS helpers, session plumbing and test helpers that every story needs.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T006 Create migration `supabase/migrations/<timestamp>_roles_and_access.sql` per data-model.md:
  - `locations (id text primary key, nama text not null)` with rows `('bar','Bar')`, `('kitchen','Kitchen')`
  - `profiles`: `id uuid primary key references auth.users(id)`, `nama text not null` (check: trimmed, 1–80 chars), `email text not null unique` (lowercase), `role text not null check (role in ('admin','staf'))`, `location_id text references locations(id)` with check `(role = 'staf') = (location_id is not null)`, `active boolean not null default true`, `sessions_revoked_at timestamptz not null default '-infinity'`, `created_at timestamptz not null default now()`
  - `user_changes`: `id bigint generated always as identity primary key`, `user_id uuid not null references profiles(id)`, `changed_by uuid not null references profiles(id)`, `change text not null check (change in ('created','nama','role','location','active','password'))`, `old_value text`, `new_value text`, `changed_at timestamptz not null default now()`
  - schema `app` with `stable security definer` functions `app.current_profile()` (own row only when `active` and `(auth.jwt()->>'iat')::bigint >= extract(epoch from sessions_revoked_at)`), `app.is_admin()`, `app.can_access_location(loc text)`; `search_path` pinned; execute granted to `authenticated`
  - RLS enabled on all three tables; policies: `locations` select using `app.can_access_location(id)`; `profiles` select using `id = (select app.current_profile()).id or app.is_admin()`; no insert/update/delete policies; `user_changes` no policies
  - view `profile_names (id, nama)`: all rows for admins; for staff, same `location_id` plus all admins, inactive users included; grant select to `authenticated`, revoke from `anon`
- [X] T007 Create `supabase/seed.sql` inserting 3 local users into `auth.users` and `auth.identities` (password `crypt('password123', gen_salt('bf'))`, email confirmed) plus their `profiles`: `admin@sanasini.test` (admin), `bar@sanasini.test` (staf, `bar`), `kitchen@sanasini.test` (staf, `kitchen`); then run `npx supabase db reset` and confirm all three can sign in
- [X] T008 [P] Create `tests/helpers.ts`: `serviceClient()` (service-role key), `signIn(email, password)` returning a supabase-js client bound to that user, and `createTestUser({ role, location })` that creates an auth user + profile via the service client with a unique email so mutating tests never touch the seeded users
- [X] T009 [P] Create `src/lib/supabase/server.ts` (cookie-bound `createServerClient` from `@supabase/ssr` using `cookies()` from `next/headers`) and `src/lib/supabase/admin.ts` (service-role `createClient`, reads `SUPABASE_SERVICE_ROLE_KEY`; never imported by client components)
- [X] T010 Create `src/proxy.ts` (read `node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md` first): refresh the Supabase session cookie and redirect to `/login` when there is no user and the path is not `/login`; no database reads (research R1); matcher excludes `_next/static`, `_next/image`, favicon and image files
- [X] T011 Create `src/lib/auth.ts` DAL with React `cache`: `getCurrentUser()` selects the caller's own `profiles` row through the RLS client; if no row (inactive or revoked session), call `auth.signOut()` and `redirect('/login')`; `requireAdmin()` additionally redirects staf to `/stok/<location_id>`
- [X] T012 Spike for research R3 risk in `tests/session-revocation.test.ts`: as the service role, call a temporary SQL snippet from a `security definer` function owned by `postgres` that deletes a test user's rows from `auth.sessions`; assert the user's refresh fails afterwards. If it fails, switch the revocation step in contracts/database.md to the Auth admin API before Phase 5

**Checkpoint**: `npx supabase db reset` succeeds, seeded users can sign in, `npm run typecheck` passes.

---

## Phase 3: User Story 1 - Staf login dan langsung melihat lokasinya (Priority: P1) 🎯 MVP

**Goal**: Staff log in with email + password, land on their location's stock page, and stay
logged in until they press Keluar.

**Independent Test**: Log in as `bar@sanasini.test` at 390px width → `/stok/bar`; close and reopen
→ still signed in; Keluar → `/login` (quickstart steps 1–2).

### Tests for User Story 1

- [X] T013 [P] [US1] In `tests/login.test.ts`: seeded staf signs in and reads exactly their own `profiles` row and own `locations` row; wrong password returns the same error for an unknown email and a known email (FR-016)

### Implementation for User Story 1

- [X] T014 [US1] Create `src/app/login/actions.ts` with `signIn(formData)` (validate email + non-empty password on the server; map errors: invalid credentials → "Email atau password salah", code `user_banned` → "Akun Anda nonaktif. Hubungi admin.", network failure → "Login butuh koneksi internet"; on success `redirect('/')`) and `signOut()` → `redirect('/login')`
- [X] T015 [US1] Create `src/app/login/page.tsx`: mobile-first form (Label + Input email, Input password, Button "Masuk" `h-11`, inputs 16px), error text from the action via `useActionState`, all text in Bahasa Indonesia; signed-in visitors redirect to `/`
- [X] T016 [US1] Replace `src/app/page.tsx` with a redirect from `getCurrentUser()`: staf → `/stok/<location_id>`, admin → `/stok/bar`
- [X] T017 [US1] Create `src/app/(app)/layout.tsx`: calls `getCurrentUser()`, renders a header with the user's `nama` and a "Keluar" button (form calling `signOut`), touch target ≥ 44px
- [X] T018 [US1] Create `src/app/(app)/stok/[lokasi]/page.tsx`: shell showing the location name from `locations` (title "Stok <nama>"), `notFound()` for any `lokasi` not in `('bar','kitchen')`, empty-state text "Belum ada data stok"

**Checkpoint**: Story 1 works end to end; `npm test -- login` passes.

---

## Phase 4: User Story 2 - Staf tidak bisa mengakses data lokasi lain (Priority: P1)

**Goal**: Staff cannot read or write another location's data, in the UI or by calling the
database directly.

**Independent Test**: Every row of the access table in contracts/database.md passes as an
automated test (SC-001); quickstart step 3.

### Tests for User Story 2

- [X] T019 [P] [US2] In `tests/rls.test.ts`, one test per row of the table in contracts/database.md, for both directions (Bar vs Kitchen): `locations` returns only own location; `profiles` returns only own row; `profile_names` returns own-location users + admins and no other-location staff, with only `id` and `nama`; insert/update on `profiles` (including own `role` and `location_id`) changes 0 rows; `user_changes` select returns nothing and insert errors; `anon` gets nothing from every table and view

### Implementation for User Story 2

- [X] T020 [US2] In `src/app/(app)/stok/[lokasi]/page.tsx`: when the user is staf and `lokasi !== location_id`, `redirect('/stok/<location_id>')`
- [X] T021 [US2] Create `src/app/(app)/admin/layout.tsx` that calls `requireAdmin()` so staf on any `/admin/*` route are redirected to `/stok/<location_id>`
- [X] T022 [US2] Fix any policy, grant or view gap in `supabase/migrations/<timestamp>_roles_and_access.sql` that T019 exposes, until `npm test -- rls` passes

**Checkpoint**: SC-001 proven by `tests/rls.test.ts`; Stories 1 and 2 both work.

---

## Phase 5: User Story 3 - Admin mengelola user (Priority: P2)

**Goal**: Admin creates users, changes name, role and location, sets passwords, and deactivates
or reactivates users, with every change audited.

**Independent Test**: Admin creates a staf Kitchen user who can log in at once; after
deactivation that user is cut off on the next request (quickstart steps 5–8).

### Tests for User Story 3

- [X] T023 [P] [US3] In `tests/admin-users.test.ts` (use `createTestUser`, never the seeded users for mutations):
  - `admin_create_profile` inserts the profile and one `user_changes` row `change = 'created'`; errors `location_required` (staf without location), `location_not_allowed` (admin with location)
  - `admin_update_profile` writes one `user_changes` row per changed field with old/new values; `staf → admin` clears `location_id`; `last_admin` when deactivating or demoting the only active admin (including self)
  - deactivation: the user's existing access token then gets nothing from `profiles` and `locations`, their `auth.sessions` rows are gone, and after the ban a new sign-in fails with code `user_banned`
  - `admin_record_password_change`: old access token gets nothing; audit row `change = 'password'` has null `old_value` and `new_value`
  - every `admin_*` function called by a staf raises `not_admin`

### Implementation for User Story 3

- [X] T024 [US3] Create migration `supabase/migrations/<timestamp>_admin_user_functions.sql` with `security definer` functions per contracts/database.md: `admin_create_profile(p_id uuid, p_nama text, p_email text, p_role text, p_location_id text)`, `admin_update_profile(p_id uuid, p_nama text, p_role text, p_location_id text, p_active boolean) returns boolean` (locks active admin rows `for update` before the last-admin check; on deactivate sets `sessions_revoked_at = now()` and deletes the user's `auth.sessions`), `admin_record_password_change(p_id uuid)`; each raises the listed error keys; execute granted to `authenticated` only
- [X] T025 [US3] Create `src/app/(app)/admin/users/actions.ts`, each action starting with `requireAdmin()` and server-side validation (`nama` trimmed 1–80 chars, email lowercased, password min 8, staf requires `bar` or `kitchen`):
  - `createUser`: Auth admin `createUser({ email, password, email_confirm: true })` → `admin_create_profile`; if the RPC fails, delete the new auth user; map "already registered" → "Email sudah dipakai"
  - `updateUser`: `admin_update_profile`; when it returns `true`, call Auth admin `updateUserById` with `ban_duration: '876000h'` (deactivated) or `'none'` (reactivated)
  - `setPassword`: Auth admin `updateUserById({ password })` → `admin_record_password_change`
  - map error keys to the Indonesian messages in contracts/ui.md
- [X] T026 [P] [US3] Create `src/app/(app)/admin/users/page.tsx`: list of users (nama, email, peran, lokasi, Badge Aktif/Nonaktif) as tappable rows ≥ 44px linking to `/admin/users/[id]`, Button "Tambah user"
- [X] T027 [P] [US3] Create `src/app/(app)/admin/users/new/page.tsx`: form nama, email, password, peran (Select), lokasi (Select, shown and required only for staf) calling `createUser`, errors via `useActionState`
- [X] T028 [US3] Create `src/app/(app)/admin/users/[id]/page.tsx`: edit form (nama, peran, lokasi, Switch aktif) calling `updateUser` with "Tersimpan" feedback, and a separate "Ganti password" form calling `setPassword` with "Password diganti" feedback
- [X] T029 [US3] Add a link to `/admin/users` in the header in `src/app/(app)/layout.tsx`, shown only when `role === 'admin'`

**Checkpoint**: `npm test -- admin-users` passes; quickstart steps 5–8 pass.

---

## Phase 6: User Story 4 - Admin memilih lokasi di halaman stok (Priority: P3)

**Goal**: Admin switches between Bar and Kitchen on the stock page.

**Independent Test**: Log in as admin → `/stok/bar` with Tabs Bar / Kitchen; tapping Kitchen
shows `/stok/kitchen` (quickstart step 4).

### Tests for User Story 4

- [X] T030 [P] [US4] In `tests/rls.test.ts` add: admin reads both `locations` rows and all `profile_names` rows

### Implementation for User Story 4

- [X] T031 [US4] In `src/app/(app)/stok/[lokasi]/page.tsx`: for admins render shadcn `Tabs` with Bar / Kitchen as links to `/stok/bar` and `/stok/kitchen` (tap targets ≥ 44px, no hover); staf see no tabs

**Checkpoint**: All four stories work on their own.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T032 [P] Update `README.md` setup section to the Supabase flow in quickstart.md (Docker, `supabase start`, `db reset`, env keys, seeded users, first production admin)
- [X] T033 Run `npm run lint && npm run typecheck && npm test && npm run build`; fix every failure
- [X] T034 Walk through quickstart.md steps 1–8 at 390px width and confirm each expected result
- [ ] T035 Measure SC-003 on a real phone over 4G (tap "Masuk" → stock page < 3 s); record the result in `specs/001-role-location-access/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: start immediately. T001 → T002 → T003; T004, T005 parallel after T002.
- **Foundational (Phase 2)**: after Setup. T006 → T007; T008, T009 parallel; T010 and T011 after
  T009; T012 after T007 and T008. Blocks all stories.
- **US1 (Phase 3)**: after Foundational.
- **US2 (Phase 4)**: after Foundational; T020 edits the page created in T018, so run after US1.
- **US3 (Phase 5)**: after Foundational and T012's outcome. T024 → T025 → T026–T028; T029
  edits the layout from T017.
- **US4 (Phase 6)**: after US1 (edits the stock page).
- **Polish (Phase 7)**: after all stories.

### User Story Dependencies

- **US1**: no story dependencies.
- **US2**: database tests (T019) need only Foundational; route guards build on US1's pages.
- **US3**: database part (T023, T024) needs only Foundational; header link needs US1's layout.
- **US4**: builds on US1's stock page.

### Within Each User Story

- Tests first, confirmed failing → migration/functions → actions → pages.

### Parallel Opportunities

- T004 ∥ T005; T008 ∥ T009.
- After Foundational, test files T013, T019, T023 can be written in parallel (different files).
- T026 ∥ T027 (different pages, same actions file already done).

---

## Parallel Example: User Story 3

```bash
# After T024 and T025 are done:
Task: "Create src/app/(app)/admin/users/page.tsx (T026)"
Task: "Create src/app/(app)/admin/users/new/page.tsx (T027)"
```

---

## Implementation Strategy

### MVP First (User Story 1 + 2)

1. Phase 1 Setup → Phase 2 Foundational (includes the R3 spike).
2. Phase 3 US1 → validate login and persistent session.
3. Phase 4 US2 → validate isolation (SC-001). US1 alone is not safe to ship to staff phones
   without US2 (Constitution II), so the MVP is US1 + US2 with users seeded by SQL.

### Incremental Delivery

1. MVP (US1 + US2) → staff can log in safely.
2. US3 → owner manages users without SQL.
3. US4 → owner switches locations.
4. Polish → docs, full checks, phone timing.

---

## Notes

- Every task is done only when `lint`, `typecheck`, `test` and `build` pass (Constitution
  workflow).
- Mutating tests use `createTestUser`, so tests can run in any order.
- The two migration files replace plan.md's single-file sketch so US3's functions ship as their
  own versioned migration.
- Commit after each task or logical group.

## Implementation notes (2026-12-08)

- T005: `vitest.config.ts` loads `.env.local` with Node's built-in `process.loadEnvFile` instead
  of Vite `loadEnv` (no import from a transitive dependency).
- T012: the R3 spike ran once in psql + curl (2 sessions deleted, refresh then failed with
  `refresh_token_not_found`); no separate test file, since T023 covers revocation permanently.
- T011: the DAL does not call `signOut()` when the profile is missing (Server Components cannot
  write cookies); it redirects to `/login`, and the login page only bounces users with a valid
  profile, so there is no redirect loop.
- Setup: Supabase ports moved to 553xx because another local Supabase project uses 543xx;
  `cacheComponents` and `partialPrefetching` were removed from `next.config.ts` because every
  route reads the session and the build refused uncached cookie reads.
- T013 and T019 passed on first run because the rules they test were built in Phase 2; T019 was
  checked by loosening one policy (2 tests failed) and restoring it. T023 failed 8/8 before T024.
- T034: quickstart steps 1–8 passed in headless Chrome at 390px (17 checks). The admin
  "Ganti password" form was not exercised in the browser; its database effect is covered by T023.
- T035 stays open: needs a real phone on 4G against a deployed instance.
- T036: migration `20261208000003_password_and_self_guard.sql`. `admin_set_password` writes the
  bcrypt hash itself (password, revocation and audit in one transaction) and sets a
  transaction-local flag; trigger `guard_password_change` on `auth.users` refuses any other
  password update. Verified: a staf `auth.updateUser({ password })` now fails (test), and the old
  `admin_record_password_change` + GoTrue admin call was removed.
- T038: the self check runs after the last-admin check, so a lone admin still gets `last_admin`.
- T040: checked in headless Chrome against a production build (4 checks).
- Local Supabase allows 30 sign-ins per 5 minutes; running `npm test` and the browser
  walkthrough back to back can hit it, and the login page then shows "Email atau password
  salah".

## Phase 8: Convergence

- [X] T036 CRITICAL: Block staf from changing their own password through the Auth API (`supabase.auth.updateUser({ password })` currently succeeds for `bar@sanasini.test` and is neither audited nor session-revoking); enforce server-side so only `setPassword` (service role) can change passwords, and add a test in `tests/admin-users.test.ts` proving a staf self-change fails per FR-006, FR-015, Constitution II (contradicts)
- [X] T037 Restore the auth guard in `src/app/(app)/layout.tsx` by calling `getCurrentUser()` (removed during the Figma restyle, so a new `(app)` page that forgets its own check is protected only by the proxy) per plan: project structure `layout.tsx  # requires valid profile` (partial)
- [X] T038 Refuse an admin deactivating their own account even when other active admins exist (`admin_update_profile` only refuses the last admin), show "Minimal harus ada satu admin aktif" or a self-specific message, and add a test in `tests/admin-users.test.ts` per spec Edge Cases: admin menonaktifkan dirinya sendiri (partial)
- [X] T039 Stop test runs from leaving active admin users behind (`createTestUser` in `tests/helpers.ts` never cleans up), since extra admins made quickstart step 8 deactivate and ban `admin@sanasini.test` instead of showing the last-admin refusal; deactivate or delete created users after each test, or document `npx supabase db reset` before the walkthrough in `specs/001-role-location-access/quickstart.md` per FR-009, T034 (partial)
- [X] T040 [P] Exercise the admin "Ganti password" form in the browser at 390px (old password rejected, new password logs in) and record the result in `specs/001-role-location-access/quickstart.md` per US3/AC5, T034 (partial)
- [X] T041 [P] Record the Figma restyle in `specs/001-role-location-access/contracts/ui.md`: header replaced by `src/components/page-header.tsx` (Space Mono title, WIB date, 44px avatar menu with Stok / Kelola user / Keluar instead of the header name, "User" link and Keluar button from T017/T029), Plus Jakarta Sans + Space Mono fonts, `public/brand-mark.svg`, `src/lib/date.ts` per T017, T029 (unrequested)
