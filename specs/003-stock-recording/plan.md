# Implementation Plan: Pencatatan Stok Cepat dan Halaman Stok

**Branch**: `003-stock-recording` (spec directory; git branch `main`) | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/003-stock-recording/spec.md`

## Summary

Staff record Masuk / Keluar / Waste in a bottom Drawer opened from a new staff navbar (Stok ·
Catat), in three taps for the common case; the Stok page shows each active item's current stock
against its par level with progress, Kritis/Aman badges, an "N barang di bawah minimum" alert,
search, and today's entries for same-day correction. Stock is never stored: a `current_stock`
view sums signed `stock_movements`. Writes go only through `security definer` functions that
check location, ownership and the WIB same-day rule, lock the item+location row, write audit rows
in `stock_movement_changes`, and return the new stock. See [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 5, Node 22+

**Primary Dependencies**: unchanged (Next.js 16.5 App Router, `@supabase/ssr`, Tailwind 4 +
shadcn/ui, `radix-ui`, `lucide-react`); reuses shadcn `sheet`, `tabs`, `badge`, `select`; no new
npm dependency

**Storage**: Supabase Postgres; one new migration in `supabase/migrations/`

**Testing**: Vitest integration tests against local Supabase (`tests/stock.test.ts`), written
with the functions (Constitution V)

**Target Platform**: mobile browsers at 360–430px

**Project Type**: web application (single Next.js project, database as backend)

**Performance Goals**: one entry < 15 s and ≤ 3 taps (SC-001); Stok page < 2 s on 4G with 200
items and 10 000 movements (SC-004) — one view query with a partial index

**Constraints**: free tiers; Indonesian UI; WIB dates; `qty numeric(12,2)`; no hard delete

**Scale/Scope**: 2 locations, < 200 items each, ~100 movements/day; 1 extended route, 1 Drawer,
1 new navbar

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design: passing with one
recorded deviation (IV).*

| Principle | Status | How |
|-----------|--------|-----|
| I. Data auditable | Pass | Stock = `sum(qty)` in a view, never stored. Movements are soft-deleted (`deleted_at`, `deleted_by`); every edit/delete writes `stock_movement_changes` with actor, time, old and new value; creation keeps `user_id`, `created_at` (data-model.md). |
| II. Access enforced on server | Pass | RLS on both tables and `security_invoker` view before use; no write policies; functions check location, ownership and WIB same day; tests call the database directly (contracts/database.md). |
| III. Mobile-first | Pass | Bottom Sheet, default tipe, quick picks, 3-tap path, 44px targets, 16px inputs, `inputMode="decimal"`, navbar centre button (contracts/ui.md). |
| IV. Weak connection | **Deviation** | Offline queue deferred to its own feature at the user's request (spec Assumptions). This feature keeps the form filled and shows a clear failure message. See Complexity Tracking. |
| V. Tested business logic | Pass | Stock math, sign per type, negative check, same-day and ownership rules get integration tests written with the functions; they must pass before done. |
| VI. Simple and cheap | Pass | No new dependency; client-side search; one view query per page. |
| Constraints | Pass | Indonesian UI; WIB via `app.wib_date`; versioned migration; `timestamptz`. |
| Workflow | Pass | `lint`, `typecheck`, `test`, `build` are the definition of done (quickstart.md). |

## Project Structure

### Documentation (this feature)

```text
specs/003-stock-recording/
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
supabase/migrations/<timestamp>_stock_movements.sql   # tables, view, RLS, wib_date, 3 functions
supabase/seed.sql                                     # + sample movements for local dev

src/
├── components/
│   ├── bottom-nav.tsx            # NEW: shared navbar (staf: Stok·Catat, admin: Stok·Barang·Catat·User); replaces admin-nav.tsx
│   ├── ui/progress.tsx           # NEW small progress bar (div-based, no dependency)
├── app/(app)/
│   ├── layout.tsx                # renders BottomNav + CatatSheet for everyone, bottom padding
│   ├── catat/
│   │   ├── catat-sheet.tsx       # client: Drawer (record + edit mode), open state via context
│   │   └── actions.ts            # listCatatItems, recordMovement, updateMovement, deleteMovement
│   └── stok/[lokasi]/
│       ├── page.tsx              # loads current_stock + today's movements (server)
│       ├── stock-list.tsx        # client: search, alert, rows with progress and badge
│       └── today-list.tsx        # client: today's entries, tap → CatatSheet edit mode

tests/stock.test.ts               # RLS table, functions, stock math, audit rows
tests/teardown.ts                 # also removes movements of "Test item …" rows
```

**Structure Decision**: same single Next.js project; Postgres (RLS + functions + view) stays the
backend. The Catat Drawer lives in the layout so the navbar can open it from any page; there is
no `/catat` page, so `catat/` only holds the sheet and its actions.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| IV. No offline save/retry yet | The user scoped offline queueing out of this feature; it needs its own design (service-worker storage, retry, "belum tersinkron" UI) | Building it here would double the feature and delay basic recording; until then a failed save keeps the form filled with a clear message, so no entry is silently lost |
