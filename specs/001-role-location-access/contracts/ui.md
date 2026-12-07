# Contract: Routes and Server Actions

All screens: Bahasa Indonesia, designed for 360–430px width, touch targets ≥ 44px (`h-11`),
input text ≥ 16px, no hover-only interactions (Constitution III).

## Routes

| Route | Who | Behavior |
|-------|-----|----------|
| `/login` | anyone | Email + password form. Signed-in users are redirected to `/`. |
| `/` | signed in | Redirect: staf → `/stok/<own location>`, admin → `/stok/bar`. |
| `/stok/[lokasi]` | signed in | Stock page shell. Staf with another location in the URL → redirect to own. Admin sees Tabs Bar / Kitchen. Unknown `lokasi` → 404. |
| `/admin/users` | admin | List: nama, email, peran, lokasi, status. Button "Tambah user". |
| `/admin/users/new` | admin | Create form. |
| `/admin/users/[id]` | admin | Edit nama, peran, lokasi, status; separate "Ganti password" form. |

Any signed-in request where the DAL finds no valid profile (inactive or revoked session) signs
out and redirects to `/login`. Staf on `/admin/*` → redirect to `/stok/<own location>`.

## Server Actions

| Action | Input | Success | Errors shown |
|--------|-------|---------|--------------|
| `signIn` | email, password | redirect `/` | "Email atau password salah"; "Akun Anda nonaktif. Hubungi admin." (`user_banned`); "Login butuh koneksi internet" (network) |
| `signOut` | – | redirect `/login` | – |
| `createUser` | nama, email, password (min 8), peran, lokasi | redirect `/admin/users` | "Lokasi wajib dipilih untuk staf"; "Email sudah dipakai"; "Password minimal 8 karakter" |
| `updateUser` | id, nama, peran, lokasi, aktif | stay, show "Tersimpan" | "Lokasi wajib dipilih untuk staf"; "Minimal harus ada satu admin aktif" |
| `setPassword` | id, password (min 8) | stay, show "Password diganti" | "Password minimal 8 karakter" |

Each admin action first calls `requireAdmin()` from the DAL, validates input on the server, then
calls the Auth admin API (service role) and/or the RPC in [database.md](database.md).
