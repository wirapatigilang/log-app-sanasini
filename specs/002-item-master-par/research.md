# Research: Master Barang dan Par Level

No open NEEDS CLARIFICATION after `/speckit-clarify`. Decisions below follow feature 001's
patterns (RLS helpers in schema `app`, `security definer` write functions with the audit row in
the same transaction, Server Actions that call them).

## R1. Item locations: one row per item per location, never deleted

- **Decision**: `item_locations (item_id, location_id, par_level, active)` with primary key
  `(item_id, location_id)`. "Melepas lokasi" sets `active = false`; adding it back sets
  `active = true` and the given par level. Rows are never deleted.
- **Rationale**: keeps the last par level (FR-009), satisfies "never deleted" (Constitution I),
  and stays generic if a third location ever appears. The brief already names "par level per
  item per lokasi".
- **Alternatives**: `par_bar` / `par_kitchen` columns on `items` (hardcodes two locations, and RLS
  cannot hide one column per location); deleting the row on removal (violates Constitution I).

## R2. Writes go through two `security definer` functions

- **Decision**: `admin_create_item(p_nama, p_kategori, p_satuan, p_pars jsonb)` and
  `admin_update_item(p_id, p_nama, p_kategori, p_satuan, p_pars jsonb, p_active)`, where
  `p_pars` is `{"bar": 2, "kitchen": 5}` with the locations the item is used in. Each writes one
  `item_changes` row per field that actually changed. No insert/update/delete RLS policies exist,
  so staff and direct table writes are refused (FR-013).
- **Rationale**: identical to `admin_create_profile` / `admin_update_profile`; audit and change are
  atomic; one round trip per save.
- **Alternatives**: direct table writes with RLS plus triggers for audit (two mechanisms to keep in
  sync); one function per field (many round trips, partial saves).

## R3. Read access in RLS

- **Decision**: `items` readable by admins; staff read an item only when it is active and has an
  active `item_locations` row in their location. `item_locations` readable when
  `app.can_access_location(location_id)` and, for staff, the row and its item are active.
  `item_changes` has no policies (stored only, FR-010).
- **Rationale**: FR-012 says staff see only active items of their location; enforcing it in the
  database also covers requests outside the app (Constitution II).
- **Note for later features**: movement history will need names of inactive items for staff. That
  feature adds a names-only view (like `profile_names`) instead of loosening these policies.

## R4. Drawer = shadcn Sheet from the bottom (no new dependency)

- **Decision**: add shadcn `sheet` (built on Radix Dialog, already installed via `radix-ui`) and
  use `side="bottom"` styled like the Figma "Drawer · Catat" (handle bar, rounded top, max height
  90dvh, scrollable body). On wider screens the same component stays a bottom sheet capped at
  `max-w-md`.
- **Rationale**: focus trap, Esc, and screen-reader semantics come from Radix; no `vaul`
  dependency (Constitution VI). The stock-entry feature reuses it.
- **Alternatives**: shadcn `drawer` (adds `vaul`, swipe-to-close only); native `<dialog>` (no
  house styling, more hand-written CSS).

## R5. Admin search and filters run in the browser

- **Decision**: `/admin/barang` loads all items (≤ 500, a few KB) once on the server and a client
  component filters by name substring (case-insensitive), kategori, lokasi, and status as the
  admin types.
- **Rationale**: instant results meet SC-005 without debounce or extra requests.
- **Alternatives**: URL search params with server queries (a round trip per keystroke on 4G).
- shortcut: client-side filtering assumes < ~2000 items; move to server-side queries beyond that.

## R6. Category suggestions with `<datalist>`

- **Decision**: a plain `Input` with a `<datalist>` of distinct existing categories (FR-003).
- **Rationale**: native, works on iOS and Android, no combobox dependency.

## R7. Par level input and storage

- **Decision**: `numeric(10,2)` with `check (par_level >= 0)`. The input uses
  `inputMode="decimal"`; the Server Action trims, replaces `,` with `.`, and rejects anything that
  is not a non-negative number with at most two decimals. Shown with Indonesian formatting
  (`0,5`).
- **Rationale**: exact decimals (no float drift) and Indonesian keyboards use a comma.

## R8. Admin bottom navbar

- **Decision**: `src/components/admin-nav.tsx`, a client component (needs `usePathname` for the
  active item) rendered by `(app)/layout.tsx` only for admins: Stok (`/`), Barang
  (`/admin/barang`), User (`/admin/users`), icons from `lucide-react` (house, package, users),
  floating card styled like the Figma Bottom Nav, `pb-[env(safe-area-inset-bottom)]`. The avatar
  menu shrinks to name + Keluar for everyone (FR-017).
- **Rationale**: matches the Figma Bottom Nav; staff get the full nav once Catat/Opname/Riwayat
  exist.

## R9. Item list on the Stok page

- **Decision**: `/stok/[lokasi]` lists active items of that location sorted by name: name, and
  "kategori · par N satuan" underneath (Figma Stock Row meta line), empty state "Belum ada barang".
  No search on this page yet; it arrives with the stock-entry feature together with quantities.
- **Rationale**: answers the clarify decision (staf see items on Stok) with the least UI.
