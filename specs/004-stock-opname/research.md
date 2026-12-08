# Research: Stock Opname

## R1. Sessions and counts as tables

- **Decision**: `opname_sessions` (one row per opname, status `draft` → `saved` | `discarded`) and
  `opname_counts` (one row per session+item). A partial unique index on `location_id where status
  = 'draft'` enforces one draft per location.
- **Rationale**: the draft must be shared (spec Q1) and survive device changes, so it lives on the
  server; the unique index makes "start or resume" race-free.
- **Alternatives**: keep the draft only on the phone (not shareable); one JSON column per session
  (no per-item who/when, harder concurrent writes).

## R2. Opname as a movement tipe

- **Decision**: extend `stock_movements` with tipe `opname` and nullable `opname_session_id`;
  replace the qty check with: masuk > 0; keluar/waste < 0; opname ≠ 0 and has a session.
  `app.assert_can_edit` refuses opname rows (`opname_locked`), so `update_movement` and
  `delete_movement` cannot touch them, even for admin. `app.signed_qty` keeps refusing `opname`,
  so `record_movement` cannot create one.
- **Rationale**: `current_stock`, today's list and future history keep working unchanged
  (brief §3.2); immutability is enforced in the one shared guard.
- **Alternatives**: separate adjustments table summed into the view (two sources of truth).

## R3. Comparison stock (pembanding)

- **Decision**: `opname_set_count(p_session_id, p_item_id, p_fisik, p_stok_seen)`. When
  `p_stok_seen` is null (online), the server uses `app.stock_of` at arrival under the
  item_locations row lock; otherwise (count entered offline) it stores `p_stok_seen`. The
  function returns the stored pembanding and the client shows it. At save, selisih = fisik −
  pembanding; later movements remain on top (spec Q2, clarifications 2026-12-08).
- **Rationale**: matches all three clarifications without trusting the phone clock.
- **Trust note**: a staff member could send a false `p_stok_seen`; this grants nothing beyond
  what `record_movement` already allows them, and the value is stored with their name.
- **Alternatives**: server stock at device timestamp (clock skew); baseline at save (overwrites
  movements recorded after counting).

## R4. Idempotent resend and conflicts

- **Decision**: counts are an upsert on (session_id, item_id); the last arrival wins (spec Q
  "dua orang"), and `counted_by`, `counted_at` are updated. Clearing sends `p_fisik = null`, which
  keeps the row with `fisik = null` (not counted).
- **Rationale**: resending the same count can never create a duplicate, so no client request ids
  are needed.
- **Alternatives**: per-request UUID dedupe table (extra table for no benefit here).

## R5. Saving

- **Decision**: `opname_save(p_session_id, p_catatan)` locks the session row `for update`,
  requires `status = 'draft'` (`not_draft` otherwise, which also handles double taps), requires at
  least one counted row (`no_counts`), locks the counted items' item_locations rows ordered by
  item_id, inserts one opname movement per active counted item with selisih ≠ 0, writes `selisih`
  on every counted row (0 when equal, null for items no longer active, reported back), and sets
  `status = 'saved'`, `saved_by`, `saved_at`. One transaction.
- **Rationale**: atomic (FR-006), deadlock-safe ordering, and the summary the user saw (client
  computes fisik − pembanding from the same rows) equals what is recorded.

## R6. Offline queue on the phone

- **Decision**: `queue.ts` keeps `{ itemId, fisik, stokSeen }` per session in `localStorage`
  (`opname-queue:<sessionId>`), last write per item wins. Every input change is enqueued with the
  stock currently shown, then flushed: each entry is sent with `setCount`; success removes it;
  failure leaves it. Flush runs on mount, on the `online` event, on `visibilitychange` and every
  20 s. When an entry is sent while the browser was online the whole time since it was enqueued,
  `stokSeen` is dropped (server stock used, R3); entries enqueued while `navigator.onLine` was
  false keep it. Rows with a queued entry show "belum terkirim"; Simpan is disabled while the
  queue is non-empty or the browser is offline.
- **Rationale**: tiny, synchronous, survives reloads; data is small (≤ 200 numbers).
- **Alternatives**: IndexedDB (async API, needs a wrapper), Background Sync (not in iOS Safari),
  `experimental.useOffline` (in-memory retry, lost on reload).

## R7. Reopening the page offline

- **Decision**: hand-written `public/sw.js`: network-first for navigations under `/opname/`
  (successful responses cached), cache-first for `/_next/static/`, everything else untouched.
  Registered from the (app) layout in production only; `src/app/manifest.ts` makes the app
  installable. The cached page shows the last loaded items, stock and counts; the queue overlays
  local changes.
- **Rationale**: Next.js's offline guide notes a full reload offline needs a service worker; two
  rules cover the opname page without a dependency.
- **Known limit**: `shortcut: a cached opname page from an older deploy may reference server
  actions that no longer exist; flush then fails until the page is reloaded online — fine for a
  single cafe, add a versioned cache key if deploys become frequent.`
- **Alternatives**: Serwist/next-pwa (dependency, more config than needed).

## R8. Navigation and entry points

- **Decision**: staff navbar becomes Beranda · Stok · Catat · Opname (Stok icon `Warehouse`,
  Opname `ClipboardCheck`, as in Figma v3). Admin navbar stays (Beranda · Stok · Catat · Barang ·
  User); admin opens opname from the Stok page ("Mulai opname" / "Lanjutkan opname") and from a
  "Lanjutkan opname" card on Beranda when a draft exists. The Stok page and staff Beranda Stok card
  show "Opname terakhir {tanggal jam} · {nama}" or "Belum pernah opname".
- **Rationale**: FR-012, FR-015 without overcrowding the admin navbar (6 items do not fit 358px).
