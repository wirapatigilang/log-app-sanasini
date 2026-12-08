---

description: "Task list for Stock Opname"
---

# Tasks: Stock Opname

**Input**: Design documents from `specs/004-stock-opname/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/database.md,
contracts/ui.md, quickstart.md

**Tests**: Required. SC-001, SC-002, SC-004, SC-005 and SC-006 must be proven by tests, and
Constitution V asks for opname tests written with the logic. Test tasks come before their
implementation in each story.

**Organization**: Tasks are grouped by user story so each story can be built and checked on its
own. Story order follows priority: US1 (P1), US2 (P2), US4 (P2), US3 (P3).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US4)

## Path Conventions

Single Next.js project: `src/`, `supabase/`, `tests/`, `public/` at the repository root (plan.md).

---

## Phase 1: Setup

- [X] T001 Create empty test files `tests/opname.test.ts` (Vitest, reusing the session helpers and service client pattern of `tests/stock.test.ts`) and `tests/opname-queue.test.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: tables, the opname movement tipe, read rules, start and count functions, and the
staff navbar entry every story depends on.

- [X] T002 Write failing tests in `tests/opname.test.ts` for read access and start: staf Bar sees only Bar sessions/counts; anon sees nothing; direct insert/update on `opname_sessions`, `opname_counts` refused; staf Bar `opname_start('kitchen')` → `not_allowed`; two `opname_start('bar')` calls return the same id with one draft row; `opname_set_count` validation (`invalid_qty` for -1, 1,234 and > 9999999; `item_unavailable` for an inactive or Kitchen-only item; `not_allowed` for another location's session; null fisik clears); same `set_count` twice → one row; second person overwrites value and `counted_by`; `record_movement` with tipe `opname` → `invalid_tipe`
- [X] T003 Create `supabase/migrations/20261208000007_stock_opname.sql`: table `opname_sessions` (id uuid pk default gen_random_uuid(); location_id text fk locations not null; status text check in ('draft','saved','discarded') default 'draft'; started_by uuid fk profiles not null; started_at timestamptz default now(); saved_by/saved_at both set iff status = 'saved'; discarded_by/discarded_at both set iff status = 'discarded'; catatan text ≤ 200 chars), unique index `(location_id) where status = 'draft'`, index `(location_id, saved_at desc) where status = 'saved'`; table `opname_counts` (session_id fk, item_id fk items, pk (session_id, item_id); fisik numeric(12,2) null or `>= 0 and <= 9999999`; stok_pembanding numeric(12,2) not null when fisik is not null; counted_by uuid fk profiles; counted_at timestamptz; selisih numeric(12,2) null); RLS select policies via `app.can_access_location(location_id)` (counts through their session), `revoke all … from anon`, no write policies
- [X] T004 In the same migration alter `stock_movements`: tipe check adds `'opname'`; add `opname_session_id uuid references opname_sessions`; replace the qty check with `(tipe = 'masuk' and qty > 0) or (tipe in ('keluar','waste') and qty < 0) or (tipe = 'opname' and qty <> 0 and opname_session_id is not null)` plus `opname_session_id is null or tipe = 'opname'`; recreate `app.assert_can_edit` so it raises `opname_locked` for tipe `opname` before any role check (admin included)
- [X] T005 In the same migration add `public.opname_start(p_location_id text) returns uuid` and `public.opname_set_count(p_session_id uuid, p_item_id uuid, p_fisik numeric, p_stok_seen numeric default null) returns numeric` per contracts/database.md (draft + access checks, item active in location with item_locations row locked, pembanding = p_stok_seen or `app.stock_of`, upsert on (session_id, item_id) setting counted_by = auth.uid(), counted_at = now()); `security definer`, `set search_path = ''`, revoke from public/anon, grant to authenticated; run `npx supabase db reset` and make T002 pass
- [X] T006 [P] Extend `tests/teardown.ts`: delete opname movements, counts and sessions belonging to test users or test items before deleting `stock_movement_changes` / items
- [X] T007 [P] Update `src/components/bottom-nav.tsx`: staf items Beranda · Stok (`Warehouse` icon) · Catat · Opname (`ClipboardCheck`, href `/opname/<location>`, active on `/opname`); admin items unchanged except Stok icon `Warehouse`

**Checkpoint**: `npm test` passes T002; sessions and counts exist and are protected.

---

## Phase 3: User Story 1 - Menghitung fisik dan menyamakan stok (Priority: P1) 🎯 MVP

**Goal**: count physical stock, see a summary, save, and stock equals the counts.

**Independent Test**: record movements, start opname, count some items, save, compare Stok page
with the counts (quickstart steps 2, 3, 7).

### Tests for User Story 1

- [X] T008 [US1] Add failing tests to `tests/opname.test.ts` for `opname_save`: Gula 4,5 at stock 6 → one opname movement −1,5 and `current_stock` 4,5 (SC-001); count equal to stock → no movement, selisih 0; blank item unchanged (SC-002); fisik 0 → stock 0; count at stock 5, then `record_movement` keluar 1, save with fisik 4 → movement −1, final 3; `p_stok_seen` 5 while server stock 7, fisik 4 → movement −1, final 6; save twice → second `not_draft`, movements once; `no_counts` with only cleared rows; staf Bar saving a Kitchen session → `not_allowed` (SC-004); item deactivated after counting → skipped, selisih null; `update_movement` / `delete_movement` on an opname row → `opname_locked` for staf and admin (SC-006)

### Implementation for User Story 1

- [X] T009 [US1] Add `public.opname_save(p_session_id uuid, p_catatan text) returns jsonb` to `supabase/migrations/20261208000007_stock_opname.sql` per contracts/database.md (lock session, `not_found`/`not_allowed`/`not_draft`/`no_counts`/`catatan_too_long`, lock counted items' item_locations ordered by item_id, insert opname movements with `user_id = auth.uid()`, `catatan`, `opname_session_id`, write selisih, set saved_by/saved_at/status, return `{counted, changed, skipped}`); grants as T005; `npx supabase db reset`; make T008 pass
- [X] T010 [US1] Create `src/app/(app)/opname/[lokasi]/actions.ts` (`"use server"`): `setCount({ sessionId, itemId, fisik, stokSeen })` (fisik string → number with the `^\d+([.,]\d{1,2})?$` rule, empty → null), `saveOpname({ sessionId, catatan })`, each returning `{ ok?, pembanding?, result?, error? }` with the Indonesian texts of contracts/ui.md and `revalidatePath` of `/stok/[lokasi]`, `/opname/[lokasi]` and `/`
- [X] T011 [US1] Create `src/app/(app)/opname/[lokasi]/page.tsx` (server): staf on another location → redirect to own; call `opname_start`; load session (starter name via `profile_names`), active items of the location from `current_stock`, and counts with `counted_by` names; header "Opname" + "{Lokasi} · mulai {jam} oleh {nama}"; admin Bar/Kitchen tabs like the Stok page
- [X] T012 [US1] Create `src/app/(app)/opname/[lokasi]/opname-form.tsx` (client): progress "{n} dari {total} barang dihitung", chips "Semua"/"Belum dihitung", search "Cari barang…", rows with nama, "Sistem {stok} {satuan}", 48px input (`inputMode="decimal"`, `enterKeyHint="next"`, Enter focuses next row, placeholder "—"), × to clear, inline invalid message, selisih "+x"/"−x"/"sesuai" from fisik − pembanding; each valid change calls `setCount` in a transition and updates the row's pembanding from the response; sticky "Ringkasan" bar above the navbar (disabled with "Belum ada barang yang dihitung")
- [X] T013 [US1] Add the Ringkasan step to `opname-form.tsx`: "{n} dihitung · {m} selisih · {k} tidak dihitung", list of items with selisih (sistem → fisik, signed selisih + satuan), Catatan (≤ 200), "Kembali" keeps values, "Simpan opname" calls `saveOpname`, then shows "Opname tersimpan · {m} barang disesuaikan" and routes to `/stok/<lokasi>`
- [X] T014 [US1] Show opname rows in `src/app/(app)/stok/[lokasi]/today-list.tsx` (and keep the sign in the `page.tsx` mapping): badge "Opname", signed selisih, row not tappable (no edit); include `opname` in the label map and the `Tipe` used by the today list only (Catat keeps masuk/keluar/waste)

**Checkpoint**: US1 works end-to-end online; SC-001, SC-002, SC-004, SC-006 tests pass.

---

## Phase 4: User Story 2 - Draf dan melanjutkan nanti (Priority: P2)

**Goal**: one shared draft per location that anyone in the location can continue; starter or
admin can discard it.

**Independent Test**: quickstart steps 4 and 5.

### Tests for User Story 2

- [X] T015 [US2] Add failing tests to `tests/opname.test.ts` for `opname_discard`: non-starter staf → `not_allowed`; starter and admin succeed; discarded session → `opname_start` creates a new draft; discarding a saved session → `not_draft`; stock unchanged after discard

### Implementation for User Story 2

- [X] T016 [US2] Add `public.opname_discard(p_session_id uuid) returns void` to the migration (admin or `started_by = auth.uid()` with location access, draft only, sets status/discarded_by/discarded_at); grants as T005; make T015 pass
- [X] T017 [US2] Add `discardOpname(sessionId)` to `actions.ts` and a "Buang draf" button in `opname-form.tsx` shown only to the starter or admin, with confirm "Buang draf opname? Hitungan akan hilang." then route to `/stok/<lokasi>`
- [X] T018 [US2] Show "diisi {nama} · {jam}" under each counted row in `opname-form.tsx` (names from the page, the current user's name for own new counts)
- [X] T019 [P] [US2] Add "Mulai opname" / "Lanjutkan opname ({n} dihitung)" link to `src/app/(app)/stok/[lokasi]/page.tsx` (draft lookup by location)
- [X] T020 [P] [US2] Add the "Lanjutkan opname · {n} dari {total} dihitung" card to `src/app/(app)/page.tsx`: staff for their location, admin one card per location with a draft

**Checkpoint**: drafts resume across sessions and users; discard rules hold.

---

## Phase 5: User Story 4 - Mengisi opname saat sinyal putus (Priority: P2)

**Goal**: counts entered offline survive reloads, are sent once when online, and saving waits for
connection.

**Independent Test**: quickstart step 6.

### Tests for User Story 4

- [X] T021 [P] [US4] Write `tests/opname-queue.test.ts` against `queue.ts` with an in-memory storage stub: enqueue twice for one item keeps the last; failed send keeps the entry; successful send removes it; `stokSeen` kept only for entries enqueued while offline (SC-005)

### Implementation for User Story 4

- [X] T022 [US4] Create `src/app/(app)/opname/[lokasi]/queue.ts`: pure functions over a `Storage`-like object — `enqueue(storage, sessionId, { itemId, fisik, stokSeen, offline })`, `pending(storage, sessionId)`, `flush(storage, sessionId, send)` sending entries one by one and removing successes (key `opname-queue:<sessionId>`); make T021 pass
- [X] T023 [US4] Wire the queue into `opname-form.tsx`: every valid change is enqueued with the shown stock and `offline = !navigator.onLine`, then flushed; flush on mount, `online`, `visibilitychange` and every 20 s; queued rows show "belum terkirim"; queued values overlay server counts on load; offline banner "Offline · hitungan disimpan di HP dan dikirim otomatis"; "Simpan opname" disabled with "Sambungkan internet untuk menyimpan" when offline or "Menunggu {q} hitungan terkirim" when the queue is not empty
- [X] T024 [P] [US4] Create `public/sw.js`: network-first for navigations whose path starts with `/opname/` (cache successful responses in `opname-pages`), cache-first for `/_next/static/` (`static`), ignore everything else; `self.skipWaiting()` / `clients.claim()`; add the `shortcut:` comment about stale server actions from research R7
- [X] T025 [P] [US4] Create `src/lib/sw-register.tsx` (client component registering `/sw.js` only when `process.env.NODE_ENV === "production"`) and render it in `src/app/(app)/layout.tsx`
- [X] T026 [P] [US4] Create `src/app/manifest.ts` (name "Log Stok Sana Sini", short_name "Sana Sini", start_url "/", display "standalone", background `#ececea`, theme `#005455`, icon `/brand-mark.svg`)

**Checkpoint**: offline fill, reload offline, auto-send, and save gating all work.

---

## Phase 6: User Story 3 - Opname terakhir terlihat di halaman Stok (Priority: P3)

**Goal**: everyone sees when and by whom the location was last counted.

**Independent Test**: quickstart step 7 (last line).

- [X] T027 [P] [US3] Add a `lastOpnameText(savedAt, nama)` helper to `src/lib/date.ts` ("Opname terakhir hari ini 10.15 · Rina", "kemarin", or "Sen, 30 Nov 10.15") and show it under the header of `src/app/(app)/stok/[lokasi]/page.tsx`, or "Belum pernah opname"
- [X] T028 [P] [US3] Show the same text as the bottom line of the staff Stok card in `src/app/(app)/page.tsx`

**Checkpoint**: all stories complete.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T029 [P] Update `README.md` (opname, offline behaviour, production-only service worker) and `specs/003-stock-recording/contracts/ui.md` navbar note (staf navbar now includes Opname)
- [X] T030 Run `npx supabase db reset && npm run lint && npm run typecheck && npm test && npm run build`, walk quickstart steps 1–7 at 390px on a production build, and record results in `specs/004-stock-opname/quickstart.md`

---

## Dependencies & Execution Order

- Setup (T001) → Foundational (T002–T007) → stories.
- US1 (T008–T014) needs Foundational. US2, US4, US3 each need US1's page and form (T011–T013)
  but not each other.
- Within the migration file, T003 → T004 → T005 → T009 → T016 are sequential (same file).
- Polish after the stories you ship.

## Parallel Opportunities

- Foundational: T006 and T007 alongside the migration work.
- US1: T014 alongside T010–T013.
- US2: T019 and T020 together after T016.
- US4: T021, T024, T025, T026 together; T022 then T023.
- US3: T027 and T028 together.

## Implementation Strategy

1. MVP = Phases 1–3 (US1): opname works online and proves SC-001/002/004/006.
2. Add US2 (drafts shared and discardable), then US4 (offline, Constitution IV), then US3.
3. Each checkpoint: `npm test` green before moving on; T030 closes the feature.
