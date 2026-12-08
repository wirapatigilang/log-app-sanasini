---

description: "Task list for Master Barang dan Par Level"
---

# Tasks: Master Barang dan Par Level

**Input**: Design documents from `specs/002-item-master-par/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/database.md,
contracts/ui.md, quickstart.md

**Tests**: Required. SC-002, SC-003 and SC-004 must be proven by tests, and Constitution V asks
for tests written with the logic. Test tasks come before their implementation in each story.

**Organization**: Tasks are grouped by user story so each story can be built and checked on its
own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)

## Path Conventions

Single Next.js project: `src/`, `supabase/`, `tests/` at the repository root (plan.md).

---

## Phase 1: Setup

- [X] T001 Run `npx shadcn@latest add sheet checkbox` into `src/components/ui/`; restyle `sheet.tsx` `side="bottom"` like the Figma "Drawer · Catat" (rounded top `rounded-t-2xl`, 40×5px handle bar, `max-h-[90dvh]` with scrollable body, content capped at `max-w-md` and centered); keep checkbox 20px but used inside a ≥ 44px label row (research R4). Confirm no new npm dependency was added to `package.json` beyond what `radix-ui` provides

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: tables and read rules every story depends on.

- [X] T002 Create migration `supabase/migrations/<timestamp>_items.sql` per data-model.md:
  - `items`: `id uuid primary key default gen_random_uuid()`; `nama text not null` with check "`btrim`, 1–80 chars" and unique index on `lower(nama)`; `kategori text not null` check "`btrim`, 1–40 chars"; `satuan text not null` check in `('L','ml','kg','g','pcs','btl','pak')`; `active boolean not null default true`; `created_by uuid not null references profiles(id)`; `created_at timestamptz not null default now()`
  - `item_locations`: `item_id uuid references items(id)`, `location_id text references locations(id)`, `par_level numeric(10,2) not null check (par_level >= 0)`, `active boolean not null default true`, primary key `(item_id, location_id)`
  - `item_changes`: `id bigint generated always as identity primary key`, `item_id uuid not null references items(id)`, `changed_by uuid not null references profiles(id)`, `change text` check in `('created','nama','kategori','satuan','active','location_added','location_removed','par_level')`, `location_id text references locations(id)`, `old_value text`, `new_value text`, `changed_at timestamptz not null default now()`
  - enable RLS on all three; select policies only (research R3): `items` → admin all, staf only `active` items with an active `item_locations` row where `app.can_access_location(location_id)`; `item_locations` → `app.can_access_location(location_id)` and (admin or (row active and item active)); no policy on `item_changes`; no insert/update/delete policies anywhere
- [X] T003 Append sample items to `supabase/seed.sql` (local only): about 6 items across kategori, at least one Bar-only, one Kitchen-only, one in both with different par levels (e.g. Gula pasir kg, Bar 2 / Kitchen 5), and one inactive; `created_by` = seeded admin `...a001`; run `npx supabase db reset` to confirm it loads

**Checkpoint**: `npx supabase db reset` succeeds; tables exist with RLS enabled.

---

## Phase 3: User Story 1 - Admin menambah barang dengan par level per lokasi (Priority: P1) 🎯 MVP

**Goal**: admin adds an item with par levels for one or both locations from a bottom Drawer, reached through the admin navbar.

**Independent Test**: log in as admin, add an item for Bar and Kitchen with different par levels, see it listed with both values; duplicate name (any case), no location and negative par are refused.

### Tests for User Story 1

- [X] T004 [P] [US1] Create `tests/items.test.ts` with `admin_create_item` tests (use unique names per run, e.g. `Test item <uuid>`): creates item + one `item_locations` row per key of `p_pars` + `item_changes` rows `created` (new_value `'<nama>/<kategori>/<satuan>'`) and one `location_added` per location with par as new_value, actor = admin; refuses `nama_taken` for the same name in other case and for a name equal to an inactive item; refuses `location_required` for `{}`; `invalid_par` for `-1` and for `1.234`; `invalid_satuan` for `'liter'`; `invalid_location` for `{"gudang": 1}`; staf call → `not_admin`. Confirm they fail before T005

### Implementation for User Story 1

- [X] T005 [US1] Create migration `supabase/migrations/<timestamp>_item_functions.sql` with `admin_create_item(p_nama text, p_kategori text, p_satuan text, p_pars jsonb) returns uuid` per contracts/database.md (`security definer`, `set search_path = ''`, `app.is_admin()` first, `btrim` nama/kategori, raise `nama_required`/`kategori_required`/`invalid_satuan`/`location_required`/`invalid_location`/`invalid_par` (negative, non-numeric, or `scale > 2`), map `unique_violation` → `nama_taken`); revoke execute from public, anon; grant to authenticated; run until T004 passes
- [X] T006 [P] [US1] Create `src/components/admin-nav.tsx` (client, `usePathname`): floating bottom navbar like the Figma Bottom Nav (card, `rounded-2xl`, floating shadow, `fixed inset-x-0 bottom-0` within `max-w-md`, `pb-[env(safe-area-inset-bottom)]`), items Stok `/` (lucide `House`), Barang `/admin/barang` (`Package`), User `/admin/users` (`Users`), each ≥ 44px, active item in foreground color and others muted (FR-017)
- [X] T007 [US1] In `src/app/(app)/layout.tsx` render `<AdminNav />` and extra bottom padding (`pb-28`) when `getCurrentUser()` returns an admin; in `src/components/page-header.tsx` reduce the avatar menu to the name + Keluar for everyone; update the Navigation section in `specs/001-role-location-access/contracts/ui.md` to point to `specs/002-item-master-par/contracts/ui.md`
- [X] T008 [US1] Create `src/app/(app)/admin/barang/actions.ts` with `createItem(prev, formData)`: `requireAdmin()` first; read nama, kategori, satuan, and for each location id in `('bar','kitchen')` a checkbox `use_<id>` and `par_<id>`; trim, replace `,` with `.`, validate "angka 0 atau lebih, maksimal 2 desimal" on the server; call `admin_create_item`; map keys to the messages in contracts/ui.md ("Nama barang wajib diisi", "Kategori wajib diisi", "Pilih satuan", "Pilih minimal satu lokasi", "Par level harus angka 0 atau lebih, maksimal 2 desimal", "Nama barang sudah dipakai"); `revalidatePath('/admin/barang')` and return `{ ok }` so the Drawer closes
- [X] T009 [US1] Create `src/app/(app)/admin/barang/item-form.tsx` (client): Sheet `side="bottom"` with title "Tambah barang", fields Nama (Input, maxLength 80), Kategori (Input + `<datalist>` of existing categories, maxLength 40), Satuan (Select: L, ml, kg, g, pcs, btl, pak), per location a Checkbox row "Dipakai di Bar"/"Dipakai di Kitchen" (≥ 44px) revealing a par Input `inputMode="decimal"` when checked, error text via `useActionState`, primary Button "Simpan" `size="lg"`; closes on `ok`
- [X] T010 [US1] Create `src/app/(app)/admin/barang/page.tsx` (server; `/admin/*` is already admin-only via `src/app/(app)/admin/layout.tsx`): load all items with their `item_locations` and the distinct categories; render `PageHeader` "Barang" with count, and `src/app/(app)/admin/barang/item-list.tsx` (client) showing rows (nama, "kategori · satuan", par per active location as "Bar 2 · Kitchen 5", badge "Nonaktif" when inactive), empty state "Belum ada barang", and a Button "Tambah barang" opening `item-form.tsx`

**Checkpoint**: admin can add items from the navbar's Barang page; T004 passes.

---

## Phase 4: User Story 2 - Admin mengubah dan menonaktifkan barang (Priority: P1)

**Goal**: admin edits fields, par levels and locations, deactivates/reactivates items, and finds items with search and filters; every change is audited.

**Independent Test**: change a par level and see exactly one audit row with old and new value; deactivate an item and see it hidden from staff but listed for admin under status Nonaktif; filters narrow the list.

### Tests for User Story 2

- [X] T011 [P] [US2] In `tests/items.test.ts` add `admin_update_item` tests: par change Kitchen 5 → 8 writes exactly one `par_level` row (location kitchen, old `5.00` or `5`, new `8`) (SC-004); unchanged save writes no rows; nama/kategori/satuan/active changes each write one row with old and new; dropping Bar sets that `item_locations` row `active = false` (row still exists, par kept) and writes `location_removed` with old par; re-adding Bar sets it active with the new par and writes `location_added`; removing the last location → `location_required`; renaming to an existing name in other case → `nama_taken`; unknown id → `not_found`; after deactivation the staf of that location sees neither the item nor its `item_locations` row, while the service role still reads the item and its `item_changes` (SC-003); reactivation shows it to staf again. Confirm they fail before T012

### Implementation for User Story 2

- [X] T012 [US2] Add `admin_update_item(p_id uuid, p_nama text, p_kategori text, p_satuan text, p_pars jsonb, p_active boolean) returns void` to `supabase/migrations/<timestamp>_item_functions.sql` per contracts/database.md (same validation as create plus `not_found`; `select ... for update` the item; one `item_changes` row per actual change; never delete rows); grant like T005; run until T011 passes
- [X] T013 [US2] Add `updateItem(prev, formData)` to `src/app/(app)/admin/barang/actions.ts` (id + same fields + `aktif` Switch), sharing the validation helper with `createItem`; same messages; `revalidatePath('/admin/barang')` and `revalidatePath('/stok/[lokasi]', 'page')`
- [X] T014 [US2] Extend `src/app/(app)/admin/barang/item-form.tsx` with edit mode: title "Ubah barang", fields prefilled from the tapped item (checked locations = active rows, par values shown with `,`), a Switch "Aktif" (≥ 44px row), submits to `updateItem`; in `item-list.tsx` tapping a row opens it
- [X] T015 [US2] Add search and filters to `src/app/(app)/admin/barang/item-list.tsx`: Input "Cari barang…" (case-insensitive substring on nama), Select kategori (Semua + existing), Select lokasi (Semua/Bar/Kitchen, matches active rows), Select status (Aktif default/Nonaktif/Semua); all filters apply together client-side (research R5, keep the `shortcut:` comment about ~2000 items); empty result "Barang tidak ditemukan"

**Checkpoint**: edits, deactivation and filters work; T011 passes.

---

## Phase 5: User Story 3 - Staf melihat barang lokasinya tanpa bisa mengubah (Priority: P2)

**Goal**: staff see active items of their own location with par levels on the Stok page; nothing else is readable or writable.

**Independent Test**: as staf Bar, Stok lists only active Bar items with Bar par levels and no edit controls; direct database reads of Kitchen data return nothing and every write is refused.

### Tests for User Story 3

- [X] T016 [P] [US3] In `tests/items.test.ts` add one test per row of the Read access table in `specs/002-item-master-par/contracts/database.md`, in both directions (Bar and Kitchen, using an item used in both locations plus one per location): staf `items` only active own-location items; staf `item_locations` only own active rows (a shared item shows only the own location's par); staf `item_changes` empty; staf insert/update/delete on all three tables changes 0 rows (verify with the service role); anon reads nothing; admin reads everything including inactive (SC-002)

### Implementation for User Story 3

- [X] T017 [US3] Fix any policy gap in `supabase/migrations/<timestamp>_items.sql` that T016 exposes until `npm test -- items` passes
- [X] T018 [US3] In `src/app/(app)/stok/[lokasi]/page.tsx` replace the empty-state card with the item list of the location: active `item_locations` rows of active items for `lokasi`, joined to `items`, sorted by nama; each row on a card list (`rounded-2xl bg-card`, divided rows) shows nama (semibold 16px) and "kategori · par {par in id-ID} {satuan}" (12px muted); empty state "Belum ada barang"; read only for everyone (FR-016)

**Checkpoint**: all three stories work independently; full test suite passes.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T019 Run `npm run lint && npm run typecheck && npm test && npm run build`; fix every failure
- [X] T020 Walk through `specs/002-item-master-par/quickstart.md` steps 1–7 at 390px in a production build (headless Chrome), including timing step 2 (SC-001 < 1 minute) and staf Bar on `/admin/barang` redirected to `/stok/bar`; record results in quickstart.md
- [X] T021 [P] Update `README.md` local users section to mention the seeded sample items

---

## Dependencies & Execution Order

- **Setup (Phase 1)**: T001 first (the form needs Sheet and Checkbox).
- **Foundational (Phase 2)**: T002 → T003. Blocks all stories.
- **US1 (Phase 3)**: after Foundational. T004 → T005; T006 ∥ T005; T007 after T006; T008 after T005; T009 after T001 and T008; T010 after T009.
- **US2 (Phase 4)**: after US1 (extends the same function file, actions, form and list). T011 → T012 → T013 → T014; T015 after T010.
- **US3 (Phase 5)**: database tests T016 need only Foundational; T018 needs only Foundational and can run in parallel with US1/US2 (different file).
- **Polish (Phase 6)**: after all stories.

### Within Each User Story

- Tests are written and seen failing before the matching function.
- Database function → Server Action → UI.

## Parallel Opportunities

- T004 ∥ T006 (test file vs. navbar component).
- T016 and T018 (US3) can run alongside US1/US2 work, since they touch `tests/items.test.ts` sections and the Stok page only; coordinate edits to `tests/items.test.ts` (same file) sequentially.
- T021 ∥ T020.

## Parallel Example: User Story 1

```bash
# After Phase 2:
Task: "Write admin_create_item tests in tests/items.test.ts (T004)"
Task: "Create src/components/admin-nav.tsx (T006)"
```

## Implementation Strategy

### MVP First (User Story 1)

1. Phase 1 + Phase 2.
2. Phase 3 (US1): admins can build the item list.
3. Stop and validate: T004 green, add two items on a phone-width browser.

### Incremental Delivery

1. US1 → admins fill the master list.
2. US2 → admins keep it correct (edit, deactivate, filters, audit).
3. US3 → staff see their location's items and par levels on Stok; access proven by tests.
4. Polish → definition of done and walkthrough.

## Notes

- `/admin/*` routes are already admin-only through `src/app/(app)/admin/layout.tsx` (feature 001), so FR-014 needs no new guard; T020 verifies it.
- Never delete rows in `items`, `item_locations`, `item_changes` (Constitution I).
- Commit after each task or logical group, only when the user asks.

## Implementation notes (2026-12-08)

- T002: `item_changes` has RLS enabled with no policies (written only by the functions), same as
  `user_changes` in feature 001.
- T002: a policy on `items` may not query `item_locations` directly (cross-table RLS would recurse),
  so read visibility goes through the `security definer` helpers `app.item_visible()` and
  `app.item_location_visible()`, which run as the table owner and bypass RLS internally.
- T004/T005: audit values are normalised through `numeric(10,2)::text`, so par levels are stored as
  `2.00`, `5.50`; the Server Action still accepts the Indonesian comma (`0,5`).
- T011/T012: one `item_changes` row per actual change; dropping a location sets its row `active =
  false` and keeps the last par level; re-adding it logs `location_added` with the new value.
- T016 passed on first run (no policy gap); T017 was a no-op, proven by the read-access tests.
- T020: 20 checks passed in headless Chrome at 390px against a production build, including SC-001
  (add item in ~0,5 s) and the staf redirect from `/admin/barang`; recorded in quickstart.md.
- Final gate: `npm run lint && npm run typecheck && npm test && npm run build` all pass; `npm test`
  = 47 tests.

## Review notes (2026-12-08)

- Stok page list was not sorted: `.order("nama", { referencedTable: "items" })` only orders the
  embedded resource. Fixed with `.order("items(nama)")` in `src/app/(app)/stok/[lokasi]/page.tsx`.
- The Drawer form lost all input when the server refused (React resets a form after
  `action={...}`). `item-form.tsx` now submits via `onSubmit` + `startTransition`.
- `tests/teardown.ts` now deletes all test data after `npm test` (`Test item …` rows and
  `test-…@sanasini.test` users with their audit rows), so the local app shows only seed data.
- Browser walkthrough at 390px (production build): admin navbar, duplicate name refused with input
  kept, add item for two locations in ~4 s, staf sees only Bar items with Bar par, no navbar,
  `/admin/barang` → `/stok/bar`.
