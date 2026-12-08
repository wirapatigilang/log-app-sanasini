---

description: "Task list for Pencatatan Stok Cepat dan Halaman Stok"
---

# Tasks: Pencatatan Stok Cepat dan Halaman Stok

**Input**: Design documents from `specs/003-stock-recording/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/database.md,
contracts/ui.md, quickstart.md

**Tests**: Required. SC-002, SC-003 and SC-005 must be proven by tests, and Constitution V asks
for stock-math tests written with the logic. Test tasks come before their implementation in each
story.

**Organization**: Tasks are grouped by user story so each story can be built and checked on its
own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US4)

## Path Conventions

Single Next.js project: `src/`, `supabase/`, `tests/` at the repository root (plan.md).

---

## Phase 1: Setup

- [X] T001 Add `src/components/ui/progress.tsx`: a div-based progress bar (`value` 0–1, clamped; track `bg-muted`, bar `bg-primary`, `role="progressbar"` with `aria-valuenow`), no new npm dependency

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: tables, view, read rules and the navbar shell every story depends on.

- [X] T002 Create migration `supabase/migrations/<timestamp>_stock_movements.sql` per data-model.md:
  - `app.wib_date(timestamptz) returns date` immutable: `(ts at time zone 'Asia/Jakarta')::date`
  - `stock_movements`: `id uuid primary key default gen_random_uuid()`; `item_id uuid not null`, `location_id text not null`, foreign key `(item_id, location_id)` → `item_locations`; `tipe text not null` check in `('masuk','keluar','waste')`; `qty numeric(12,2) not null` with check "`masuk` → qty > 0, `keluar`/`waste` → qty < 0"; `catatan text` check "null or char_length ≤ 200"; `user_id uuid not null references profiles(id)`; `created_at timestamptz not null default now()`; `deleted_at timestamptz`, `deleted_by uuid references profiles(id)`, check `(deleted_at is null) = (deleted_by is null)`; partial index `(location_id, item_id) where deleted_at is null`; index `(location_id, created_at)`
  - `stock_movement_changes`: `id bigint generated always as identity primary key`, `movement_id uuid not null references stock_movements(id)`, `changed_by uuid not null references profiles(id)`, `change text not null` check in `('tipe','qty','catatan','deleted')`, `old_value text`, `new_value text`, `changed_at timestamptz not null default now()`
  - RLS on both; one select policy on `stock_movements` using `app.can_access_location(location_id)`; no policy on `stock_movement_changes`; no insert/update/delete policies; revoke all from anon
  - view `public.current_stock with (security_invoker = true)`: active `item_locations` of active `items` left join non-deleted movement sums → `item_id, location_id, nama, kategori, satuan, par_level, stok (coalesce 0), is_kritis (stok < par_level)`; grant select to authenticated only
- [X] T003 Replace `src/components/admin-nav.tsx` with `src/components/bottom-nav.tsx` (client): props `role` and `stokHref`; staf items Stok · Catat, admin Stok · Barang · Catat · User; Catat is a round primary centre button (≥ 44px, `aria-label="Catat"`) that calls `open()` from a `CatatContext` (stub provider for now in `src/app/(app)/catat/catat-sheet.tsx`); update `src/app/(app)/layout.tsx` to render `BottomNav` for every user with `pb-28` padding
- [X] T004 Append sample movements to `supabase/seed.sql` (local only): a few Masuk/Keluar/Waste rows for seeded items in Bar and Kitchen by the seeded staf users, so some items are Kritis and some Aman; `npx supabase db reset` loads cleanly

**Checkpoint**: `npx supabase db reset` succeeds; staf sees navbar Stok · Catat; admin sees Stok · Barang · Catat · User.

---

## Phase 3: User Story 1 - Staf mencatat pemakaian atau barang masuk dalam 3 tap (Priority: P1) 🎯 MVP

**Goal**: staff (and admin for their chosen location) record Masuk/Keluar/Waste from the Drawer and see the new stock.

**Independent Test**: as staf Kitchen record Masuk 5 then Keluar 1 for one item; stock rises by 4; a Keluar beyond the stock warns and saves only after "Simpan tetap".

### Tests for User Story 1

- [X] T005 [P] [US1] Create `tests/stock.test.ts` (items named `Test item <uuid>` via `admin_create_item`, used in Bar and/or Kitchen) with `record_movement` tests: Masuk 5 then Keluar 1 → returns 5 then 4 and `current_stock.stok` = 4 (SC-002); stored qty sign follows tipe; Waste subtracts; `invalid_qty` for 0, -1, 1.234, null; `invalid_tipe` for `'opname'`; `catatan_too_long` for 201 chars; staf Bar for `kitchen` → `not_allowed`; staf Bar for a Kitchen-only item or an inactive item in `bar` → `item_unavailable`; Keluar beyond stock → `negative_stock` with `details` = resulting stock and nothing inserted, then same call with `p_allow_negative = true` → saved and stok negative, `is_kritis` true; anon → refused; staf direct insert into `stock_movements` → refused. Confirm they fail before T006

### Implementation for User Story 1

- [X] T006 [US1] Add `record_movement(p_item_id uuid, p_location_id text, p_tipe text, p_qty numeric, p_catatan text, p_allow_negative boolean) returns numeric` to the migration per contracts/database.md: active profile + `app.can_access_location`; lock the active `item_locations` row of an active item `for update` (else `item_unavailable`); validate tipe, qty (> 0, ≤ 2 decimals, ≤ 9 999 999), catatan (trim, empty → null, ≤ 200); sign from tipe; compute new stock and raise `negative_stock` using `detail` when < 0 and not allowed; insert; return new stock. `security definer`, `set search_path = ''`, revoke from public/anon, grant to authenticated. `npx supabase db reset`; T005 passes
- [X] T007 [US1] Create `src/app/(app)/catat/actions.ts` (`"use server"`): `listCatatItems(location)` reads `current_stock` (nama order) → `{ item_id, nama, satuan, stok }[]`; `recordMovement(prev, formData)` validates on the server (item required, amount regex `^\d+([.,]\d{1,2})?$`, comma → dot, > 0, catatan ≤ 200), calls the RPC, maps error keys to the Indonesian messages in contracts/ui.md, returns `{ ok, stok, nama, satuan }` or `{ negative: stok }` or `{ error }`, and `revalidatePath("/stok/[lokasi]", "page")`
- [X] T008 [US1] Build `src/app/(app)/catat/catat-sheet.tsx` (client) per contracts/ui.md: `CatatProvider` with `open(location?)` / `edit(movement)`; bottom Sheet with (admin) location Select, segmented tipe Masuk/Keluar/Waste (default Keluar), item search + list (nama, stok satuan) loaded via `listCatatItems` on open/location change, selected-item chip, amount − input + with quick picks 0,5·1·2·5, catatan, "Simpan" 52px; submit via `onSubmit` + `startTransition` (not `action=`, so fields survive errors); success line "Tersimpan · stok {nama} sekarang {stok} {satuan}" and reset item+amount; `negative` → warning with "Simpan tetap" / "Batal"; failed request → "Gagal menyimpan. Periksa koneksi lalu coba lagi." keeping values; mount `CatatProvider` + sheet in `src/app/(app)/layout.tsx` with the user's role and location
- [X] T009 [US1] Browser check at 390px (production build): staf Kitchen opens Catat, picks an item, quick pick 1, Simpan = 3 taps; time from open to success < 15 s (SC-001); negative warning path; amount "1,234" refused with fields kept

**Checkpoint**: recording works end to end; T005 green.

---

## Phase 4: User Story 2 - Staf melihat stok lokasinya dan barang yang kritis (Priority: P1)

**Goal**: the Stok page shows current stock vs par with progress, badges, alert and search.

**Independent Test**: with seeded movements, open Stok as staf Bar: each stock equals its movement sum, badges follow par, the alert counts Kritis items, search filters by name.

### Tests for User Story 2

- [X] T010 [P] [US2] Add `current_stock` tests to `tests/stock.test.ts`: item never recorded → stok 0 and `is_kritis` = (par > 0); stock equal to par → not kritis; staf Bar selecting `current_stock` sees only Bar rows of active items used in Bar; inactive item or removed location row disappears from the view while its movements stay in `stock_movements` (readable by admin); staf Bar selecting `stock_movements` sees only Bar rows; `stock_movement_changes` returns nothing for staf

### Implementation for User Story 2

- [X] T011 [US2] Update `src/app/(app)/stok/[lokasi]/page.tsx`: keep the access redirect and admin tabs; load `current_stock` for the location ordered by `nama`; pass rows to a new client `src/app/(app)/stok/[lokasi]/stock-list.tsx` that renders the alert "N barang di bawah minimum" (only when N > 0), search input "Cari barang…" (case-insensitive contains), rows with nama, "{stok} / {par} {satuan}" (`Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 })`), `Progress` (stok/par clamped; full when par 0), badge Kritis (`stok < par`) or Aman; empty "Belum ada barang", no match "Barang tidak ditemukan"; set `open(location)` default so admin's Catat preselects the open tab
- [X] T012 [US2] Browser check at 390px: staf Bar and admin both tabs; numbers match seed sums; search "sus"; page load timing noted for SC-004

**Checkpoint**: Stok page complete; T010 green.

---

## Phase 5: User Story 3 - Staf membetulkan catatan yang salah di hari yang sama (Priority: P2)

**Goal**: staff edit or soft-delete their own entries of today from "Catatan saya hari ini"; admin any entry.

**Independent Test**: as staf create, edit, then delete an entry; stock follows each step and audit rows exist; yesterday's entry is refused for staf and allowed for admin.

### Tests for User Story 3

- [X] T013 [P] [US3] Add `update_movement` / `delete_movement` tests to `tests/stock.test.ts`: own entry today → update qty 10 → 1 changes stock and writes one `stock_movement_changes` row per changed field (old/new, actor) (SC-005); delete → `deleted_at`/`deleted_by` set, stock no longer counts, `deleted` audit row with old qty; already deleted → `not_found`; another staf's entry → `not_owner`; own entry back-dated to yesterday WIB (insert with service client, `created_at = now() - interval '1 day'`) → `past_day`; staf moved to another location cannot edit old-location entries; admin updates and deletes yesterday's entry → succeeds; edit that makes stock negative → `negative_stock` unless allowed

### Implementation for User Story 3

- [X] T014 [US3] Add `update_movement(p_id, p_tipe, p_qty, p_catatan, p_allow_negative) returns numeric` and `delete_movement(p_id) returns numeric` to the migration per contracts/database.md (permission rule: admin any active row; staf own + `app.wib_date(created_at) = app.wib_date(now())` + `app.can_access_location`; lock item_locations row; audit rows via a values-table diff like `admin_update_profile`; grants as T006). `npx supabase db reset`; T013 passes
- [X] T015 [US3] Add `updateMovement` and `deleteMovement` to `src/app/(app)/catat/actions.ts` with the messages in contracts/ui.md ("Catatan hari sebelumnya hanya bisa dikoreksi admin", "Anda hanya bisa mengubah catatan sendiri", "Catatan tidak ditemukan") and the same revalidation
- [X] T016 [US3] Add today's list: in `src/app/(app)/stok/[lokasi]/page.tsx` load non-deleted `stock_movements` of the location with `created_at` ≥ start of today WIB (staf: `user_id = me`; admin: all, recorder name from `profile_names`) joined to item nama/satuan, newest first; render `src/app/(app)/stok/[lokasi]/today-list.tsx` titled "Catatan saya hari ini" (staf) / "Catatan hari ini" (admin): tipe badge, nama, "± jumlah satuan", jam HH.mm WIB, recorder (admin); empty "Belum ada catatan hari ini"; tap → `edit(movement)` opens the sheet in edit mode ("Ubah catatan", item and location fixed, "Simpan perubahan", "Hapus catatan" with one confirm)
- [X] T017 [US3] Browser check at 390px: edit amount and delete from today's list as staf; stock follows

**Checkpoint**: corrections work; T013 green.

---

## Phase 6: User Story 4 - Admin mencatat untuk lokasi mana pun (Priority: P3)

**Goal**: admin chooses Bar or Kitchen in the Drawer.

**Independent Test**: as admin record Masuk for Kitchen, then Bar; each tab's stock changes.

- [X] T018 [P] [US4] Add admin tests to `tests/stock.test.ts`: admin `record_movement` for `bar` and `kitchen` both succeed with `user_id` = admin
- [X] T019 [US4] Browser check at 390px: admin Catat location Select defaults to the open tab; switching location reloads the item list; recording updates the right tab

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T020 [P] Extend `tests/teardown.ts` to delete `stock_movement_changes` and `stock_movements` of `Test item …` rows (and of test users) before deleting the items and users
- [X] T021 [P] Update `README.md` (seed now includes movements) and `specs/001-role-location-access/contracts/ui.md` / `specs/002-item-master-par/contracts/ui.md` navigation notes (staf navbar Stok · Catat; admin Stok · Barang · Catat · User)
- [X] T022 Run `npx supabase db reset && npm run lint && npm run typecheck && npm test && npm run build`; walk through quickstart.md and record results under "Recorded results"

---

## Dependencies & Execution Order

- Setup (T001) → Foundational (T002–T004) → stories.
- US1 (T005–T009) is the MVP and must come first: US2's Catat preselect, US3's edit mode and US4
  reuse its sheet and actions.
- US2 (T010–T012) can start after T002 in parallel with US1 for the page (T011 only needs the
  view); its preselect hook needs T008.
- US3 (T013–T017) needs US1 (sheet, actions) and US2 (page).
- US4 (T018–T019) needs US1.
- Polish (T020–T022) last.

## Parallel Opportunities

- T001 with T002.
- Test tasks T005, T010, T013, T018 touch the same file but different `describe` blocks; write
  them sequentially, or in parallel only if merged carefully.
- T020 and T021 in parallel.

## Implementation Strategy

1. MVP: Phases 1–3 (record entries, see new stock in the Drawer).
2. Add US2 (Stok page) → demo to staff.
3. Add US3 (same-day correction), then US4 (admin location), then Polish.
4. After each phase: `npm test` and the phase's browser check.
