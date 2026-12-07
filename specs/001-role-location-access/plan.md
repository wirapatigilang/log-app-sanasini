# Implementation Plan: Akun dan Akses per Peran dan Lokasi

**Branch**: `001-role-location-access` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-role-location-access/spec.md`

## Summary

Email + password login with a session that lasts until logout, two roles (admin, staf), staff
bound to one location, and admin user management. Access is enforced in Postgres RLS through
three helper functions (`app.current_profile`, `app.is_admin`, `app.can_access_location`) that
every later location-bound table reuses. Admin changes go through `security definer` functions
that write the audit row in the same transaction. Deactivation and admin password changes end
live sessions on the next request via `sessions_revoked_at`. See [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 5, Node 22+ (local: Node 26)

**Primary Dependencies**: Next.js 16.5 (App Router, `proxy.ts`), `@supabase/ssr`,
`@supabase/supabase-js`, Tailwind 4 + shadcn/ui (button, input, label, card, tabs, select,
switch, badge)

**Storage**: Supabase Postgres (Auth + RLS), schema in `supabase/migrations/`

**Testing**: Vitest integration tests against the local Supabase stack (Docker)

**Target Platform**: mobile browsers (iOS Safari, Android Chrome) at 360–430px; desktop for admin

**Project Type**: web application (single Next.js project, database as backend)

**Performance Goals**: login tap → stock page < 3 s on mid-range phone over 4G (SC-003)

**Constraints**: Supabase + Netlify free tiers; service-role key server-only; UI in Bahasa
Indonesia

**Scale/Scope**: one cafe, 2 locations, < 20 users, 6 routes

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design: still passing.*

| Principle | Status | How |
|-----------|--------|-----|
| I. Data auditable | Pass | Users are never deleted, only deactivated. Every create, role, location, status and password change writes `user_changes` with actor and time in the same transaction (data-model.md). No stock data in this feature. |
| II. Access enforced on server | Pass | RLS on every table before use; staff writes refused at the database; admin functions check `app.is_admin()`; tests call the database directly (contracts/database.md). |
| III. Mobile-first | Pass | 360–430px first, `h-11` targets, 16px inputs, Tabs instead of hover (contracts/ui.md). |
| IV. Weak connection | Pass (N/A) | Login needs the network; an existing session keeps working offline. The offline entry queue belongs to the stock-entry feature. |
| V. Tested business logic | Pass | No stock math here. Access rules, last-admin rule and session revocation get integration tests written with the functions. |
| VI. Simple and cheap | Pass | Only brief-listed stack plus Vitest (required by V). No paid per-request services. No client-side Supabase client. |
| Constraints | Pass | Indonesian UI; versioned migrations; timestamps stored as `timestamptz`, shown in WIB. PWA install is a separate Phase 1 feature. |
| Workflow | Pass | `lint`, `typecheck`, `test`, `build` scripts are the definition of done (quickstart.md). |

## Project Structure

### Documentation (this feature)

```text
specs/001-role-location-access/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── database.md
│   └── ui.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── proxy.ts                         # session refresh + redirect to /login (no DB reads)
├── lib/
│   ├── supabase/
│   │   ├── server.ts                # cookie-bound client for Server Components/Actions
│   │   └── admin.ts                 # service-role client, server-only
│   └── auth.ts                      # DAL: getCurrentUser(), requireAdmin() (React cache)
├── app/
│   ├── page.tsx                     # redirect by role
│   ├── login/{page.tsx,actions.ts}
│   └── (app)/
│       ├── layout.tsx               # requires valid profile; header with name + Keluar
│       ├── stok/[lokasi]/page.tsx
│       └── admin/users/{page.tsx,actions.ts,new/page.tsx,[id]/page.tsx}
└── components/ui/                   # shadcn components

supabase/
├── config.toml
├── migrations/<timestamp>_roles_and_access.sql
└── seed.sql                         # 3 local users

tests/
├── rls.test.ts                      # SC-001 table in contracts/database.md
└── admin-users.test.ts              # create, last-admin, revocation, audit rows
```

Removed: `db/schema.sql`, `src/lib/db.ts`, `postgres` dependency, `db:migrate` script, local
`sanasini` database (research R8).

**Structure Decision**: one Next.js project. Postgres (RLS + functions) is the backend; there is
no separate API layer.

## Complexity Tracking

No constitution violations.
