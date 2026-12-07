# Quickstart: Akun dan Akses per Peran dan Lokasi

## Prerequisites

- Node 22+ and npm.
- Docker Desktop **running** (the local Supabase stack runs in containers).

## Setup

```bash
npm install
npx supabase start          # API on http://127.0.0.1:55321 (ports 553xx, see README)
npx supabase db reset       # applies supabase/migrations and supabase/seed.sql
cp .env.example .env.local  # fill ANON_KEY and SERVICE_ROLE_KEY from `npx supabase status -o env`
npm run dev
```

Seeded local users (password `password123`, local only):

| Email | Role | Location |
|-------|------|----------|
| admin@sanasini.test | admin | – |
| bar@sanasini.test | staf | Bar |
| kitchen@sanasini.test | staf | Kitchen |

## Automated checks (definition of done)

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

`npm test` runs the RLS and admin-function tests in `tests/` against the local stack. They must
cover every row of the table in [contracts/database.md](contracts/database.md) (SC-001).

## Manual walkthrough (phone width 390px in browser devtools)

1. Log in as `bar@sanasini.test` → lands on `/stok/bar`, no Kitchen tab (Story 1).
2. Close the tab, reopen `/` → still on `/stok/bar` without logging in (SC-004).
3. Open `/stok/kitchen` → redirected to `/stok/bar`. Open `/admin/users` → redirected (Story 2).
4. Log in as admin in another browser → `/stok/bar` with Bar / Kitchen tabs (Story 4).
5. Admin creates `baru@sanasini.test`, staf Kitchen → log in as that user in a private window →
   `/stok/kitchen` (Story 3, SC-002). Time it: under 1 minute (SC-005).
6. Admin moves `bar@sanasini.test` to Kitchen → bar user's next page load shows Kitchen only.
7. Admin deactivates the bar user → bar user's next page load goes to `/login`; logging in shows
   "Akun Anda nonaktif. Hubungi admin." (SC-006).
8. Admin tries to deactivate themself as the only admin → "Minimal harus ada satu admin aktif".
   With other admins active it is still refused: "Anda tidak bisa menonaktifkan akun sendiri".
   `npm test` deactivates the test admins it creates (`tests/teardown.ts`), so this step works
   after a test run; `npx supabase db reset` also restores the three seeded users.
   - Admin "Ganti password" (US3 scenario 5): 2026-12-08, production build at 390px: "Password
     diganti" shown, old password refused, new password lands on `/stok/bar`.
9. Login timing on a real phone over 4G: from tapping "Masuk" to the stock page < 3 s (SC-003).
   - 2026-12-08, local production build, headless Chrome at 390px: 77–140 ms (5 runs).
   - Real phone over 4G: not measured yet.

## First admin in production

1. Supabase dashboard → Authentication → Add user (email + password, auto-confirm).
2. SQL editor:
   `insert into profiles (id, nama, email, role) values ('<user id>', '<nama>', '<email>', 'admin');`
