# Implementation Plan: Stock Opname

**Branch**: `004-stock-opname` (spec directory; git branch `spec-4`) | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/004-stock-opname/spec.md`

## Summary

Staff (and admin, for any location) count physical stock in a shared per-location draft at
`/opname/[lokasi]`, see a summary, and save. Each count stores its comparison stock: the server
stock when the count arrives, or for counts entered offline the stock the phone showed. Saving
writes one `stock_movements` row of the new tipe `opname` (fisik − pembanding) per counted item
with a difference, in one transaction, and the session becomes immutable. Counts entered offline
wait in a small on-device queue and are re-sent automatically; resending is an idempotent upsert.
A hand-written service worker lets the opname page reopen without signal. See
[research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 5, Node 22+

**Primary Dependencies**: unchanged (Next.js 16.5 App Router, `@supabase/ssr`, Tailwind 4 +
shadcn/ui, `radix-ui`, `lucide-react`); no new npm dependency (no Serwist/Workbox, no IndexedDB
wrapper)

**Storage**: Supabase Postgres, one new migration; on the phone `localStorage` (count queue) and
the Cache Storage of a service worker (opname page shell)

**Testing**: Vitest integration tests against local Supabase (`tests/opname.test.ts`), written
with the functions (Constitution V); a small Vitest unit test for the client queue

**Target Platform**: mobile browsers at 360–430px; installable PWA (manifest added here)

**Project Type**: web application (single Next.js project, database as backend)

**Performance Goals**: 30 items in < 10 min (SC-003): one input per row, `enterKeyHint="next"`
moves to the next row, each count saved in the background (no blocking spinner)

**Constraints**: free tiers; Indonesian UI; WIB; `numeric(12,2)`, fisik ≥ 0; no hard delete;
saved sessions immutable

**Scale/Scope**: 2 locations, < 200 items each, a few opnames per week; 1 new route, 1 new
navbar item for staff, 1 line on Stok and Beranda

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design: passing.*

| Principle | Status | How |
|-----------|--------|-----|
| I. Data auditable | Pass | Stock stays `sum(qty)`; opname adds movements, never overwrites. Sessions keep starter, start, saver, save time; counts keep who/when/pembanding/selisih. Discard is a status (`discarded`), not a delete; draft counts are working data (last write wins, R4) — stock data is created only at save and is then immutable; a cleared count keeps its row with `fisik = null`. Opname movements cannot be edited or deleted (`opname_locked`). |
| II. Access on server | Pass | RLS select by `app.can_access_location`; no write policies; four `security definer` functions check location, draft status and discard ownership; tests call the database directly (contracts/database.md). |
| III. Mobile-first | Pass | One large decimal input per row (48px, 16px+ text), next-row keyboard flow, search and "Belum dihitung" filter, sticky Ringkasan/Simpan bar (contracts/ui.md). |
| IV. Weak connection | Pass | Counts queue in `localStorage` and resend on `online`, on focus and every 20 s; rows show "belum terkirim"; the page reopens offline through the service worker; Simpan needs online and an empty queue (spec Q3). This also starts paying down feature 003's recorded deviation (Catat queue stays out of scope). |
| V. Tested logic | Pass | Opname math (counted = fisik, uncounted unchanged, later movements still apply, offline baseline), location refusal, immutability, idempotent resend and the client queue get tests written with the code. |
| VI. Simple and cheap | Pass | No dependency; service worker is ~40 lines with two cache rules; summary computed client-side from the same numbers the server records. |
| Constraints | Pass | Indonesian UI, WIB dates via `app.wib_date`/`timeWib`, versioned migration, PWA manifest (`src/app/manifest.ts`). |
| Workflow | Pass | `lint`, `typecheck`, `test`, `build` define done (quickstart.md). |

## Project Structure

### Documentation (this feature)

```text
specs/004-stock-opname/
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
supabase/migrations/<timestamp>_stock_opname.sql  # sessions, counts, tipe opname, RLS, 4 functions, edit lock
supabase/seed.sql                                 # unchanged (no seeded opname)

public/sw.js                                      # NEW service worker (opname page + static assets)
src/
├── app/
│   ├── manifest.ts                               # NEW PWA manifest
│   └── (app)/
│       ├── layout.tsx                            # registers the service worker (production only)
│       ├── page.tsx                              # Beranda: last opname line, "Lanjutkan opname" card
│       ├── opname/[lokasi]/
│       │   ├── page.tsx                          # server: start-or-resume draft, items + counts
│       │   ├── opname-form.tsx                   # client: rows, search, filter, Ringkasan, Simpan
│       │   ├── actions.ts                        # startOpname, setCount, saveOpname, discardOpname
│       │   └── queue.ts                          # localStorage queue + flush (pure, unit-tested)
│       └── stok/[lokasi]/page.tsx                # "Opname terakhir …" line + Opname link
├── components/bottom-nav.tsx                     # staf: Beranda · Stok · Catat · Opname
└── lib/sw-register.tsx                           # tiny client component calling navigator.serviceWorker.register

tests/opname.test.ts                              # database contract tests
tests/opname-queue.test.ts                        # queue unit test
tests/teardown.ts                                 # also removes test opname sessions/counts
```

**Structure Decision**: same single Next.js project with Postgres (RLS + functions) as backend,
following feature 003. Opname gets its own route because it is a long, focused task, unlike the
Catat Drawer.

## Complexity Tracking

No unjustified violations. The service worker is new infrastructure, but Constitution IV and the
PWA constraint require it and no installed dependency provides it.
