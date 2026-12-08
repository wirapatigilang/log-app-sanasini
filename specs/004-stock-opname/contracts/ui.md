# Contract: UI (stock opname)

All text Indonesian; numbers with comma decimals (`num()`); 390px first.

## Navigation

- Staf navbar: Beranda · Stok (`Warehouse`) · Catat (+) · Opname (`ClipboardCheck`) →
  `/opname/<lokasi>`.
- Admin navbar unchanged. Admin opens opname from the Stok page and from Beranda.

## /opname/[lokasi]

- Staf on another location → redirect to own. Opening starts or resumes the draft (`opname_start`).
- Header: "Opname" + "{Lokasi} · mulai {jam} oleh {nama}". Admin: Bar/Kitchen tabs.
- Progress line: "{n} dari {total} barang dihitung"; filter chips "Semua" / "Belum dihitung";
  search "Cari barang…".
- Row: nama, "Sistem {stok} {satuan}", input jumlah fisik (48px tall, `inputMode="decimal"`,
  `enterKeyHint="next"`, Enter focuses the next row), placeholder "—". Under a counted row:
  "diisi {nama} · {jam}" and the selisih (+x / −x / "sesuai"); a queued row shows "belum terkirim".
  A × button clears the count.
- Invalid input ("-1", "1,234", text): inline "Jumlah harus 0 atau lebih, maksimal 2 desimal",
  not queued.
- Sticky bottom bar above the navbar: "Ringkasan" (disabled with "Belum ada barang yang dihitung"
  when 0 counted).
- Offline banner: "Offline · hitungan disimpan di HP dan dikirim otomatis".

## Ringkasan (same page, step 2)

- Counts: "{n} dihitung · {m} selisih · {k} tidak dihitung".
- List of items with selisih: nama, sistem → fisik, selisih with sign and satuan.
- Catatan (opsional, ≤ 200).
- Buttons: "Kembali" (keeps everything) and "Simpan opname". Simpan disabled with "Sambungkan
  internet untuk menyimpan" when offline, or "Menunggu {q} hitungan terkirim" when the queue is not
  empty.
- After save the server redirects to `/stok/<lokasi>?opname={m}`, which shows "Opname tersimpan ·
  {m} barang disesuaikan" (redirecting instead of refreshing avoids starting a new draft).
- "Buang draf" (only starter or admin) → confirm "Buang draf opname? Hitungan akan hilang." →
  back to Stok.

## Error text

| Key | Text |
|-----|------|
| not_allowed | Anda tidak bisa opname untuk lokasi ini |
| not_draft | Opname ini sudah disimpan atau dibuang |
| no_counts | Belum ada barang yang dihitung |
| item_unavailable | Barang tidak tersedia di lokasi ini |
| invalid_qty | Jumlah harus 0 atau lebih, maksimal 2 desimal |
| opname_locked | Catatan opname tidak bisa diubah. Buat opname baru untuk koreksi |
| other | Gagal menyimpan. Coba lagi. |

## Stok page and Beranda

- Stok page under the header: "Opname terakhir {hari ini|kemarin|tanggal} {jam} · {nama}" or
  "Belum pernah opname", plus link "Mulai opname" / "Lanjutkan opname ({n} dihitung)" (an empty
  draft counts as "Mulai opname"; opening the page resumes it).
- Today's list shows opname rows as badge "Opname" with signed selisih; tapping them does nothing
  (no edit).
- Staff Beranda: the Stok card's bottom line is the same "Opname terakhir …" text; when a draft
  exists a card "Lanjutkan opname · {n} dari {total} dihitung" links to it. Admin Beranda shows that
  card per location with a draft.
