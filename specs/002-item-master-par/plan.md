# Implementation Plan: Master Barang dan Par Level

**Branch**: `002-item-master-par` (spec directory; git branch `spec-2`) | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/002-item-master-par/spec.md`

## Summary

Admins create, edit, deactivate and reactivate items (nama, kategori, satuan) and set a par level
per location in a bottom Drawer; staff see their location's active items with par levels on the
Stok page, read only. Two new tables (`items`, `item_locations`) plus an audit table
(`item_changes`) follow feature 001's pattern: RLS through `app.is_admin()` /
`app.can_access_location()`, and writes only through `security definer` functions that write the
audit rows in the same transaction. Admins get a bottom navbar (Stok · Barang · User). See
[research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 5, Node 22+

**Primary Dependencies**: unchanged from feature 001 (Next.js 16.5 App Router, `@supabase/ssr`,
Tailwind 4 + shadcn/ui, `radix-ui`, `lucide-react`); adds the shadcn `sheet` and `checkbox`
components (Radix primitives already installed, no new npm dependency)

**Storage**: Supabase Postgres; new migration in `supabase/migrations/`

**Testing**: Vitest integration tests against local Supabase (`tests/items.test.ts`)

**Target Platform**: mobile browsers at 360–430px; desktop for admin

**Project Type**: web application (single Next.js project, database as backend)

**Performance Goals**: admin search/filter over 500 items < 1 s after typing (SC-005); add item
with two locations < 1 minute (SC-001)

**Constraints**: free tiers; Indonesian UI; fixed unit list; par level `numeric(10,2) >= 0`

**Scale/Scope**: < 500 items, 2 locations, 1 new admin route, 1 extended route

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design: still passing.*

| Principle | Status | How |
|-----------|--------|-----|
| I. Data auditable | Pass | Items and item locations are never deleted (deactivate only). Every create, field change, location add/remove and par change writes `item_changes` with actor, time, old and new value in the same transaction (data-model.md). No stock quantities here. |
| II. Access enforced on server | Pass | RLS on all three tables before use; no write policies, so writes only via functions that check `app.is_admin()`; staff read limited to active items of their location; tests call the database directly (contracts/database.md). |
| III. Mobile-first | Pass | Bottom Sheet form, 44px targets, 16px inputs, `inputMode="decimal"`, bottom navbar instead of hover menus (contracts/ui.md). |
| IV. Weak connection | Pass (N/A) | Master data is admin-only and needs the network; the offline queue belongs to stock entry. |
| V. Tested business logic | Pass | No stock math. Par validation, uniqueness, location rules, audit rows and RLS get integration tests written with the functions. |
| VI. Simple and cheap | Pass | No new npm dependency (Sheet and Checkbox are Radix, already installed); client-side filtering instead of search infrastructure. |
| Constraints | Pass | Indonesian UI; versioned migration; timestamps `timestamptz`. |
| Workflow | Pass | `lint`, `typecheck`, `test`, `build` are the definition of done (quickstart.md). |

## Project Structure

### Documentation (this feature)

```text
specs/002-item-master-par/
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
supabase/migrations/<timestamp>_items.sql      # tables, RLS, admin_create_item, admin_update_item
supabase/seed.sql                              # + a few sample items for local dev

src/
├── components/
│   ├── admin-nav.tsx                          # NEW client component, bottom navbar (admin)
│   ├── page-header.tsx                        # avatar menu → name + Keluar
│   └── ui/{sheet.tsx,checkbox.tsx}            # NEW shadcn components
├── app/(app)/
│   ├── layout.tsx                             # renders AdminNav for admins, extra bottom padding
│   ├── stok/[lokasi]/page.tsx                 # + item list of the location
│   └── admin/barang/
│       ├── page.tsx                           # loads items + categories (server)
│       ├── item-list.tsx                      # client: search/filters + Drawer state
│       ├── item-form.tsx                      # client: Sheet form (create/edit)
│       └── actions.ts                         # createItem, updateItem

tests/items.test.ts                            # RLS table, functions, audit rows
```

**Structure Decision**: same single Next.js project; Postgres (RLS + functions) stays the backend.
The admin item page is one route with a Drawer instead of separate new/edit routes, because the
spec asks for the form as a Drawer.

## Complexity Tracking

No constitution violations.
