# Implementation Plan: Daftar Belanja Otomatis

**Branch**: `005-shopping-list` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/005-shopping-list/spec.md`

## Summary

One shopping list per WIB date (`purchase_lists`, unique on `tanggal`) with one row per
item–location (`purchase_list_items`). A `pg_cron` job runs every 5 minutes and creates today's
list once the admin-set time (default 07.00, in `app_settings`) has passed; opening the list after
that time creates it too, so a missed run never leaves owners without a list. Suggestions are
`par × 2 − stok` rounded up per satuan (whole numbers for pcs/btl/pak, 2 decimals otherwise),
with stok and par snapshotted per row. Admin edits final amounts, adds, removes (soft: the row
stays with `removed_at`, so rebuilds never re-add it), checks rows bought, rebuilds today's list
(only untouched auto rows change), marks it done, and can reopen today's list. Staff read their
location's rows only. Every write is a `security definer` function; checkbox and final-amount
changes queue on the phone when offline, reusing feature 004's queue. See
[research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 5, Node 22+

**Primary Dependencies**: unchanged (Next.js 16.5 App Router, `@supabase/ssr`, Tailwind 4 +
shadcn/ui, `lucide-react`); Postgres extension `pg_cron` (bundled with Supabase local and hosted,
free tier included); no new npm dependency

**Storage**: Supabase Postgres, one new migration; `localStorage` queue on the phone

**Testing**: Vitest integration tests against local Supabase (`tests/purchase.test.ts`), written
with the functions (Constitution V); the shared queue keeps its unit test

**Target Platform**: mobile browsers at 360–430px; installed PWA

**Project Type**: web application (single Next.js project, database as backend)

**Performance Goals**: review and adjust 15 rows in < 3 min (SC-004): one tap per checkbox, one
input per row saved in the background; list ready ≤ 5 min after the set time (SC-005)

**Constraints**: free tiers; Indonesian UI; WIB; `numeric(12,2)`; no hard delete; staff read-only
enforced in the database

**Scale/Scope**: 1 list per day, < 50 rows; 2 routes (`/belanja`, `/belanja/[tanggal]`), 1 card on
Beranda, 1 shortcut on Stok

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design: passing.*

| Principle | Status | How |
|-----------|--------|-----|
| I. Data auditable | Pass | The list is a plan, not stock: stock still changes only through Masuk entries. Lists keep created (by schedule = null or admin), rebuilt, done by/at; rows keep `updated_by/updated_at`, `bought_by/at`, `removed_by/at`. Removing is soft (`removed_at`); nothing is deleted. |
| II. Access on server | Pass | RLS select: admin all, staf rows of `app.can_access_location(location_id)`; no write policies; every write is a `security definer` function that checks `app.is_admin()`, list date = today and status; tests call the database directly (contracts/database.md). |
| III. Mobile-first | Pass | 44px checkboxes, 48px amount input with 16px+ text, rows grouped Bar/Kitchen, progress at the top, sticky "Tandai selesai" (contracts/ui.md). |
| IV. Weak connection | Pass | Check/uncheck and final amount queue in `localStorage` (shared queue from 004) and resend automatically; rows show "belum terkirim"; `/belanja` reopens offline through the service worker. Add, remove, rebuild, done and reopen need a connection and say so ("Sambungkan internet …"). |
| V. Tested logic | Pass | Selection (active, below par, per location), formula and rounding, one list per date under concurrent calls, rebuild keeping touched/removed rows, staff refusal: tests written with the functions. |
| VI. Simple and cheap | Pass | `pg_cron` is part of Supabase (no paid scheduler, no Vercel cron); one fixed 5-minute job instead of rescheduling on every time change. |
| Constraints | Pass | Indonesian UI, WIB via `app.wib_date` and `Asia/Jakarta` time, versioned migration, PWA unchanged. |
| Workflow | Pass | `lint`, `typecheck`, `test`, `build` define done (quickstart.md). |

## Project Structure

### Documentation (this feature)

```text
specs/005-shopping-list/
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
supabase/migrations/20261208000008_purchase_lists.sql  # settings, lists, rows, RLS, functions, pg_cron job
supabase/config.toml                                    # unchanged (pg_cron is created by the migration)

public/sw.js                                     # network-first also for /belanja pages
src/
├── lib/
│   ├── queue.ts                                 # MOVED from opname/[lokasi]/queue.ts, generic per key
│   └── purchase.ts                              # todayList summary for Beranda and Stok
├── app/(app)/
│   ├── page.tsx                                 # Beranda: "Daftar belanja hari ini" card
│   ├── belanja/
│   │   ├── page.tsx                             # today: ensure list, render (admin edit / staf read)
│   │   ├── [tanggal]/page.tsx                   # past date, read-only (reuses the list view)
│   │   ├── purchase-list.tsx                    # client: groups, rows, progress, checkbox, amount, queue
│   │   ├── add-item.tsx                         # client: admin add-item sheet (search active items)
│   │   └── actions.ts                           # setFinal, setBought, addItem, removeItem, rebuild, done, reopen, setTime
│   ├── opname/[lokasi]/opname-form.tsx          # imports the moved queue
│   └── stok/[lokasi]/page.tsx                   # "Daftar belanja hari ini · {n} barang kritis"
tests/purchase.test.ts                           # database contract tests
tests/opname-queue.test.ts → tests/queue.test.ts # follows the moved queue
tests/teardown.ts                                # removes rows of test items and test-made lists
```

**Structure Decision**: same single Next.js project with Postgres as backend, following 003 and
004. One route for today plus a dated route for history; the list view component is shared.

## Complexity Tracking

| Item | Why needed | Simpler alternative rejected because |
|------|------------|--------------------------------------|
| `pg_cron` extension | FR-001 needs creation without anyone opening the app | Creating only on open (FR-013) alone misses SC-005 and Staff seeing it first; Vercel cron needs a public endpoint and secret |
| Partial offline (check/amount only) | Constitution IV, at the market | Queuing add/remove/rebuild would need conflict rules nobody asked for; they show a clear "needs internet" message instead |
