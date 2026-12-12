---

description: "Task list for Daftar Belanja Otomatis"
---

# Tasks: Daftar Belanja Otomatis

**Input**: Design documents from `specs/005-shopping-list/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/database.md,
contracts/ui.md, quickstart.md

**Tests**: Required. SC-001, SC-002 and SC-003 must be proven by tests, and Constitution V asks for
saran-beli tests written with the logic. Test tasks come before their implementation in each story.

**Organization**: Tasks are grouped by user story. Order follows priority: US1 (P1), US2 (P1),
US3 (P2), US4 (P2), US5 (P3).

**Roles (2026-12-12)**: "admin" in the write tasks below means *list manager* =
`app.can_manage_purchase()` (admin or supervisor, see contracts/database.md). `purchase_list_set_time`
stays admin only. Supervisor tests are added with feature 006, which creates the role.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US5)

## Path Conventions

Single Next.js project: `src/`, `supabase/`, `tests/`, `public/` at the repository root (plan.md).

---

## Phase 1: Setup

- [X] T001 Create `tests/purchase.test.ts` (Vitest, session reuse `as(email)` and service client like `tests/opname.test.ts`, helpers `makeItem(pars)`, `stockIn(item, qty, loc)`, `run(at: string)` calling `purchase_list_run` via the service client, `todayList()`), with a `beforeEach` that deletes today's `purchase_list_items` and `purchase_lists` row through the service client (`shortcut:` comment: tests own today's list on the local database)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: tables, read rules, settings, suggestion math and list creation every story uses.

- [X] T002 Write failing tests in `tests/purchase.test.ts` for read access: anon reads nothing from `app_settings`, `purchase_lists`, `purchase_list_items`; staf Bar sees only rows with `location_id = 'bar'`; admin sees all; direct insert/update/delete on all three tables as staf and admin returns no rows changed
- [X] T003 Create `supabase/migrations/20261208000008_purchase_lists.sql`: `create extension if not exists pg_cron`; table `app_settings` (`id boolean primary key default true check (id)`, `purchase_list_time time not null default '07:00'`, `updated_by uuid references profiles`, `updated_at timestamptz not null default now()`) with one inserted row; table `purchase_lists` (`id uuid pk default gen_random_uuid()`, `tanggal date not null unique`, `status text not null default 'draft' check (status in ('draft','selesai'))`, `created_by uuid null references profiles` (null = schedule/on open), `created_at timestamptz default now()`, `rebuilt_by`/`rebuilt_at` set together, `done_by`/`done_at` set together iff `status = 'selesai'`); table `purchase_list_items` (`id uuid pk`, `list_id` fk not null, `item_id` fk items not null, `location_id` fk locations not null, `unique (list_id, item_id, location_id)`, `source text check in ('auto','manual')`, `stok numeric(12,2) not null`, `par_level numeric(10,2) not null`, `qty_saran numeric(12,2)` null iff `source = 'manual'` and `> 0` otherwise, `qty_final numeric(12,2) not null check (qty_final > 0 and qty_final <= 9999999)`, `edited_at timestamptz`, `bought_by`/`bought_at` set together, `removed_by`/`removed_at` set together, `updated_by uuid`, `updated_at timestamptz`); RLS: select for authenticated on `app_settings` and `purchase_lists`, select on `purchase_list_items` when `app.is_admin() or app.can_access_location(location_id)`; no write policies; `revoke all … from anon`; make T002 pass after `npx supabase db reset`
- [X] T004 Write failing tests for selection and formula (SC-001): with test items at known stock/par in Bar and Kitchen, `run('<today> 07:05+07')` creates one list whose auto rows equal exactly the `current_stock` rows with `stok < par_level` (compare full sets, seed included); item at par excluded; inactive item and inactive item_location excluded; item below par in both locations → two rows; par 0 excluded; negative stock → saran `par*2 − stok`; rounding: btl 1,5 of par 3 → 5; kg 1,25 of par 4 → 6,75; `qty_final = qty_saran`, `stok`/`par_level` snapshots stored; `run` before 07:00 returns null and creates nothing; no qualifying items → list exists with zero rows
- [X] T005 Write failing tests for uniqueness (SC-002 part 1): `run` twice and five concurrent `run` + `purchase_list_ensure` calls → one list, same id; after admin changes a row, `run` again leaves it unchanged; changing `purchase_list_set_time` does not change today's list
- [X] T006 In the migration add `app.suggest_qty(par numeric, stok numeric, satuan text) returns numeric` (`par*2 − stok`; `ceil` for `pcs`,`btl`,`pak`; `ceil(x*100)/100` for `kg`,`g`,`L`,`ml`), `app.build_purchase_list(p_tanggal date, p_by uuid) returns uuid` (insert … `on conflict (tanggal) do nothing`, fill auto rows only when inserted, return id either way), `app.purchase_list_tick(p_now timestamptz) returns uuid` (WIB time of `p_now` ≥ `purchase_list_time` → build for `app.wib_date(p_now)`, else return existing or null), `public.purchase_list_run(p_now timestamptz)` granted to `service_role` only, `public.purchase_list_ensure()` and `public.purchase_list_create_now()` (admin, `not_allowed`) granted to authenticated, `public.purchase_list_set_time(p_time time)` (admin); `cron.schedule('purchase-list-tick', '*/5 * * * *', 'select app.purchase_list_tick(now())')`; all `security definer set search_path = ''`, revoke from public/anon; make T004–T005 pass
- [X] T007 [P] Extend `tests/teardown.ts`: delete `purchase_list_items` of test items or test users, then lists created by tests (today's list and lists with no remaining rows created during the run) before deleting items/profiles

**Checkpoint**: the list builds itself correctly and only once per date.

---

## Phase 3: User Story 1 - Daftar belanja siap setiap pagi (Priority: P1) 🎯 MVP

**Goal**: admin opens `/belanja` and sees today's list grouped Bar/Kitchen.

**Independent Test**: after `run`, `/belanja` as admin shows each qualifying item with stok, par,
saran and final; before the time it shows "Daftar hari ini dibuat otomatis pukul 07.00" and
"Buat sekarang".

- [X] T008 [US1] Create `src/app/(app)/belanja/actions.ts` (`"use server"`) with a shared `call(fn, args)` like `catat/actions.ts`, the error texts of contracts/ui.md, `revalidatePath("/", "layout")` on success, and `createNow()`
- [X] T009 [US1] Create `src/app/(app)/belanja/purchase-list.tsx` (client, read-only first): header "Daftar belanja" + "{tanggal} · Draf|Selesai", progress "{x} dari {y} sudah dibeli" over non-removed rows, groups "Bar" then "Kitchen" (empty group hidden), rows with nama, "Stok {stok} · par {par} {satuan}", "Saran {saran}" or "ditambah manual", final amount; empty list text "Semua stok aman, tidak ada yang perlu dibeli"
- [X] T010 [US1] Create `src/app/(app)/belanja/page.tsx` (server): call `purchase_list_ensure`; load list, non-removed rows joined with item nama/satuan, settings time; no list → "Daftar hari ini dibuat otomatis pukul {jam}" plus admin "Buat sekarang" button calling `createNow`; else render `PurchaseList`

**Checkpoint**: MVP — the morning list is visible.

---

## Phase 4: User Story 2 - Admin meninjau dan menyesuaikan daftar (Priority: P1)

**Goal**: admin edits final amounts, adds and removes items, and rebuilds without losing work.

**Independent Test**: change a final amount, add an item, remove one, rebuild, reload: all
changes persist and the removed item stays gone.

- [X] T011 [US2] Write failing tests: `purchase_list_set_final` (`invalid_qty` for 0, -1, 1,234, > 9999999; sets `edited_at`); `purchase_list_add` (manual row, `qty_saran` null, snapshot stok/par; `already_listed` for a listed item–location; `item_unavailable` for inactive or other-location item; re-adding a removed row restores it); `purchase_list_remove` (sets `removed_at`, row kept); `purchase_list_rebuild` (SC-002 part 2): untouched auto row updated to new stock/saran, untouched row now at par deleted, new qualifying item added, edited/bought/manual/removed rows unchanged, removed item not re-added, returns `{added, updated, dropped, kept}`; edits on yesterday's list → `past_list`
- [X] T012 [US2] In the migration add `app.list_for_update(p_list_id uuid)` (`not_found`, `not_allowed` unless admin, `past_list` unless `tanggal = app.wib_date(now())`, `list_done` unless draft, lock `for update`) and `public.purchase_list_set_final`, `purchase_list_add`, `purchase_list_remove`, `purchase_list_rebuild` per contracts/database.md (each sets `updated_by = auth.uid()`, `updated_at = now()`; rebuild sets `rebuilt_by/at`); grants as T006; make T011 pass
- [X] T013 [US2] Add `setFinal`, `addItem`, `removeItem`, `rebuild` to `src/app/(app)/belanja/actions.ts` (amount string with the `^\d+([.,]\d{1,2})?$` rule)
- [X] T014 [US2] In `purchase-list.tsx` (admin, draft only): 48px final input (`inputMode="decimal"`, saves on blur/Enter, inline error), × remove, "Buat ulang daftar" with confirm "Barang yang sudah diubah, dicentang, ditambah, atau dihapus tidak berubah." and a result line
- [X] T015 [P] [US2] Create `src/app/(app)/belanja/add-item.tsx`: "Tambah barang" sheet (existing `Sheet`), location tabs Bar/Kitchen, search over `current_stock` items of that location not already listed (non-removed), amount input, submit `addItem`

**Checkpoint**: the list can be adjusted and rebuilt safely.

---

## Phase 5: User Story 3 - Mencentang barang saat belanja (Priority: P2)

**Goal**: check rows bought (also offline), see progress, mark done, reopen today's list.

**Independent Test**: check 2 of 5 → "2 dari 5 sudah dibeli", stock unchanged; offline check
shows "belum terkirim" and sends when online; done makes the list read-only; "Buka lagi" restores
draft.

- [X] T016 [US3] Write failing tests: `purchase_list_set_bought` sets/clears `bought_by/at` and leaves `current_stock` unchanged; on a removed row → `not_found`; `purchase_list_done` sets `selesai` and `done_by/at`, then every edit → `list_done`; `purchase_list_reopen` on today's done list → draft with `done_*` null, rows unchanged; reopen on a draft → `not_done`; reopen or done on yesterday's list → `past_list`
- [X] T017 [US3] In the migration add `public.purchase_list_set_bought`, `purchase_list_done`, `purchase_list_reopen` per contracts/database.md; grants as T006; make T016 pass
- [X] T018 [US3] Move `src/app/(app)/opname/[lokasi]/queue.ts` to `src/lib/queue.ts` and make it generic: `enqueue(store, key, id, value)`, `pending(store, key)`, `flush(store, key, send)` (keep "unchanged while sending" check); update `opname-form.tsx` to compute `stokSeen = navigator.onLine ? null : row.stok` before enqueueing with key `opname-queue:<sessionId>`; rename `tests/opname-queue.test.ts` → `tests/queue.test.ts` and adapt it
- [X] T019 [US3] Add `setBought`, `markDone`, `reopen` to `actions.ts`; in `purchase-list.tsx`: 44px checkbox per row (existing `Checkbox`), bought rows struck through, sticky "Tandai selesai" above the navbar with confirm "{n} barang belum dicentang. Tandai selesai?" when n > 0, done list read-only with "Buka lagi" (today only)
- [X] T020 [US3] Wire the queue into `purchase-list.tsx`: checkbox and final-amount changes go through `enqueue(localStorage, "belanja-queue:<listId>", rowId, { bought?, final? })` then `flush` (on mount, `online`, `visibilitychange`, every 20 s, like opname); queued rows show "belum terkirim"; offline banner "Offline · centang dan jumlah disimpan di HP dan dikirim otomatis"; add, remove, rebuild, done, reopen disabled offline with "Sambungkan internet untuk mengubah daftar"
- [X] T021 [P] [US3] Extend `public/sw.js` network-first rule to navigations starting with `/belanja`

**Checkpoint**: usable at the market, including weak signal.

---

## Phase 6: User Story 4 - Staf melihat daftar lokasinya (Priority: P2)

**Goal**: staff read their location's rows only.

**Independent Test**: staf Bar sees Bar rows read-only; every write function refuses.

- [X] T022 [US4] Write failing tests (SC-003): staf Bar calling each write function (`set_final`, `set_bought`, `add`, `remove`, `rebuild`, `done`, `reopen`, `create_now`, `set_time`) → `not_allowed` and nothing changes; staf Bar `purchase_list_ensure` after the time returns today's id; staf Kitchen sees no Bar rows
- [X] T023 [US4] Make T022 pass (fix any function missing the admin check) and render `purchase-list.tsx` read-only for staf: checkbox state shown disabled, no input, ×, add, rebuild, done or reopen; only their location's group

**Checkpoint**: staff access proven by tests.

---

## Phase 7: User Story 5 - Pintasan di Stok, Beranda, riwayat dan jam (Priority: P3)

**Goal**: quick access, history and the time setting.

**Independent Test**: Stok page link shows "Daftar belanja hari ini · {n} barang kritis"; Beranda
card shows progress; yesterday opens read-only; changing the time shows the new hour.

- [X] T024 [P] [US5] Create `src/lib/purchase.ts`: `todayPurchase(supabase)` returning `{ listId, done, bought, total, time }` (RLS limits staf to their rows)
- [X] T025 [P] [US5] Add the link "Daftar belanja hari ini · {n} barang kritis" ({n} = kritis rows of the shown location) to `src/app/(app)/stok/[lokasi]/page.tsx`
- [X] T026 [US5] Add the "Daftar belanja hari ini" card to `src/app/(app)/page.tsx` for staf and admin: "{x} dari {y} sudah dibeli" (or "Selesai") or "Dibuat otomatis pukul {jam}", linking to `/belanja`
- [X] T027 [US5] Create `src/app/(app)/belanja/[tanggal]/page.tsx`: validate `YYYY-MM-DD`, today → redirect `/belanja`, no list → "Tidak ada daftar belanja untuk tanggal ini", else `PurchaseList` read-only; add "Riwayat" (30 latest earlier dates, "{tanggal} · {status} · {x}/{y}") to `belanja/page.tsx`
- [X] T028 [US5] Add the admin time setting to `belanja/page.tsx`: "Dibuat otomatis pukul {jam} · Ubah" → time input + "Simpan" calling `setTime` (new action in `actions.ts`)

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T029 [P] Update `README.md`: Daftar belanja section (automatic list at the set time via the `purchase-list-tick` pg_cron job every 5 minutes, admin time setting, rebuild rules, centang offline, staf read-only)
- [X] T030 Run `npx supabase db reset && npm run lint && npm run typecheck && npm test && npm run build`, check `select jobname, schedule from cron.job`, walk quickstart steps 1–8 at 390px on a production build, and record results in `specs/005-shopping-list/quickstart.md`

---

## Dependencies & Execution Order

- Setup (T001) → Foundational (T002–T007) → stories.
- US1 (T008–T010) needs Foundational. US2, US3, US4 need US1's page and list component; US5 needs
  US1 and, for the history view, US3's read-only rendering.
- Migration tasks are sequential (same file): T003 → T006 → T012 → T017 → T023.
- `purchase-list.tsx` tasks are sequential: T009 → T014 → T019 → T020 → T023.

## Parallel Opportunities

- Foundational: T007 alongside the migration work.
- US2: T015 alongside T013–T014.
- US3: T018 and T021 alongside T016–T017.
- US5: T024 and T025 together.

## Implementation Strategy

1. MVP = Phases 1–3: the morning list exists, is correct and unique (SC-001, SC-002 part 1).
2. Add US2 (adjust and rebuild), then US3 (checking, offline, done/reopen), then US4 (staff
   proof), then US5.
3. Each checkpoint: `npm test` green before moving on; T030 closes the feature.
