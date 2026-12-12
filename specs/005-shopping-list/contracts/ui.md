# Contract: UI (daftar belanja)

Indonesian text, 360–430px first, touch targets ≥ 44px, inputs ≥ 16px text.

## Entry points (spec Q navigation A)

- Navbar unchanged.
- Beranda (admin and staf): card "Daftar belanja hari ini" with "{x} dari {y} sudah dibeli"
  (staf: own location's rows) or "Dibuat otomatis pukul {jam}" when no list yet; links to
  `/belanja`.
- Stok page (`/stok/<lokasi>`): link "Daftar belanja hari ini · {n} barang kritis" ({n} = kritis
  rows of the location shown).

## /belanja (today)

- Server calls `purchase_list_ensure`. No list (before the time): "Daftar hari ini dibuat otomatis
  pukul {jam}"; admin also sees "Buat sekarang".
- Header: "Daftar belanja" + "{tanggal} · Draf|Selesai"; progress "{x} dari {y} sudah dibeli".
- Groups "Bar" then "Kitchen" (staf: own only). Empty list: "Semua stok aman, tidak ada yang perlu
  dibeli". Empty group hidden.
- Row: checkbox (44px), nama, "Stok {stok} · par {par} {satuan}", "Saran {saran}" (or "ditambah
  manual"), final amount input (48px, `inputMode="decimal"`), × remove (admin). Bought rows show
  struck-through name. Queued rows show "belum terkirim".
- Staf: same rows, checkbox shown read-only, no input/remove/buttons.
- Admin actions: "Tambah barang" (sheet: pick location, search active items of that location not
  already listed, amount), "Buat ulang daftar" (confirm "Barang yang sudah diubah, dicentang,
  ditambah, atau dihapus tidak berubah."), sticky "Tandai selesai" (confirm "{n} barang belum
  dicentang. Tandai selesai?" when n > 0). Done list (today): read-only + "Buka lagi".
- Time setting (admin): "Dibuat otomatis pukul {jam} · Ubah" → time input + "Simpan".
- History: "Riwayat" list of earlier dates (latest first, 30 shown), each "{tanggal} · {status} ·
  {x}/{y}" linking to `/belanja/<YYYY-MM-DD>`.
- Offline: banner "Offline · centang dan jumlah disimpan di HP dan dikirim otomatis"; add,
  remove, rebuild, done, reopen and time are disabled with "Sambungkan internet untuk mengubah
  daftar".

## /belanja/[tanggal]

- Same view, read-only for everyone; today's date redirects to `/belanja`; unknown date →
  "Tidak ada daftar belanja untuk tanggal ini".

## Error texts

| Key | Text |
|-----|------|
| not_allowed | Hanya admin atau supervisor yang bisa mengubah daftar belanja |
| past_list | Daftar hari sebelumnya hanya bisa dilihat |
| list_done | Daftar sudah selesai. Buka lagi untuk mengubah |
| not_done | Daftar belum selesai |
| invalid_qty | Jumlah harus lebih dari 0, maksimal 2 desimal |
| item_unavailable | Barang tidak tersedia di lokasi ini |
| already_listed | Barang sudah ada di daftar |
| not_found | Daftar atau barang tidak ditemukan |
| (other) | Gagal menyimpan. Coba lagi. |
