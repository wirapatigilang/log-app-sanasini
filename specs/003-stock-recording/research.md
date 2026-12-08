# Research: Pencatatan Stok Cepat dan Halaman Stok

## 1. Where stock is computed

- **Decision**: a view `public.current_stock` (`security_invoker = true`) over active
  `item_locations` of active `items`, left-joined to `sum(qty)` of non-deleted `stock_movements`.
  It exposes `stok`, `par_level` and `is_kritis` (`stok < par_level`).
- **Rationale**: Constitution I and the brief ("buat view `current_stock`"). `security_invoker`
  makes the view obey the RLS of its base tables, so staff see only their location without a
  second set of rules. One query per Stok page.
- **Alternatives**: a stored running total updated by trigger (rejected: Constitution I); summing
  in the app (rejected: two code paths for the same number).

## 2. How movements are written

- **Decision**: no insert/update/delete policies on `stock_movements`; three `security definer`
  functions `record_movement`, `update_movement`, `delete_movement`, same pattern as features
  001–002. Each checks the caller, validates, locks the `item_locations` row (`for update`),
  writes, writes the audit row, and returns the new stock.
- **Rationale**: the same-day/own-entry rule, the signed quantity, the active-item check and the
  audit row must hold for direct requests (SC-003, Constitution II). Functions keep that in one
  transaction; RLS alone cannot express "old value" audit rows. The row lock serialises two
  writers on the same item+location, so the returned stock and the negative check are exact.
- **Alternatives**: insert policy + triggers (rejected: the rules split across policy and
  trigger, harder to test and to return the new stock).

## 3. Signed quantity

- **Decision**: store `qty numeric(12,2)` with its sign (`masuk` > 0, `keluar`/`waste` < 0); the
  caller always sends a positive amount and the function applies the sign from `tipe`.
- **Rationale**: the brief's model (`qty numeric (bertanda +/−)`); `sum(qty)` is the stock; a
  check constraint ties sign to type so a bad row cannot exist. Opname (next feature) adds a type
  whose sign can be either.

## 4. Negative stock warning (clarification Q1)

- **Decision**: functions take `p_allow_negative boolean`. If the resulting stock would be < 0
  and it is false, they raise `negative_stock` with the resulting stock in the error `detail`.
  The Drawer shows "Stok {nama} jadi {x} {satuan}, cek lagi" with "Simpan tetap", which resends
  with `p_allow_negative = true`.
- **Rationale**: the server knows the exact stock under the row lock; the client's copy may be
  stale. The common case (stock stays ≥ 0) still saves in one request and 3 taps.

## 5. "Same day"

- **Decision**: `app.wib_date(ts)` = `(ts at time zone 'Asia/Jakarta')::date`; staff may change
  an entry when `app.wib_date(created_at) = app.wib_date(now())`, it is theirs, not deleted, and
  they can still access its location.
- **Rationale**: Constitution (WIB for all dates); a staff member moved to another location loses
  correction rights on the old one (spec edge case).

## 6. Audit of changes

- **Decision**: table `stock_movement_changes` (movement_id, changed_by, change, old_value,
  new_value, changed_at). `change` ∈ `tipe`, `qty`, `catatan`, `deleted`. Creation is not
  duplicated there: the movement row itself holds `user_id` and `created_at`. Soft delete also
  sets `deleted_at` / `deleted_by` on the movement.
- **Rationale**: FR-011/FR-012 and SC-005 with the smallest schema; mirrors `item_changes`.

## 7. Catat Drawer and navigation (clarification Q3)

- **Decision**: one client `CatatSheet` (shadcn Sheet, side bottom) mounted in the `(app)`
  layout and opened from the navbar's centre button. On open it loads the location's items with
  stock through a Server Action (`listCatatItems(location)`) reading `current_stock`. Item search
  is a plain filtered list (no combobox dependency). Staff get a bottom navbar (Stok · Catat);
  the admin navbar gains the same centre Catat button (Stok · Barang · Catat · User).
- **Rationale**: Catat is reachable in one tap from every page; no new npm dependency; the list
  is small (< 200 items per location) so client filtering is instant.
- **Alternatives**: a `/catat` route (rejected: spec asks for a Drawer and the 3-tap path);
  cmdk combobox (rejected: new dependency for a list this small).

## 8. "Catatan saya hari ini" (clarification Q2)

- **Decision**: the Stok page lists today's (WIB) non-deleted movements of that location: staff
  see their own, admin sees all with the recorder's name (from `profile_names`). Tapping one
  opens the same Sheet in edit mode with "Simpan perubahan" and "Hapus catatan".
- **Rationale**: correction where staff already are; full history stays a separate feature.

## 9. Offline (Constitution IV)

- **Decision**: deferred to a separate feature by the user. This feature keeps the form filled
  and shows "Gagal menyimpan. Periksa koneksi lalu coba lagi." when the request fails.
- **Rationale**: an offline queue needs a service worker store and retry design of its own;
  recorded under Complexity Tracking in plan.md.

## 10. Progress and number format

- **Decision**: progress = `clamp(stok / par_level, 0, 1)` (full when par is 0); numbers through
  `Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 })`; the amount input accepts `,` or
  `.` and is sent as a string matching `^\d+([.,]\d{1,2})?$`.
- **Rationale**: same rules as par level input in feature 002; Indonesian decimal comma.
