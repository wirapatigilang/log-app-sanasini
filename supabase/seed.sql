-- Local development users only. Password for all: password123
with users (id, email, nama, role, location_id) as (
  values
    ('00000000-0000-0000-0000-00000000a001'::uuid, 'admin@sanasini.test', 'Owner', 'admin', null),
    ('00000000-0000-0000-0000-00000000b001'::uuid, 'bar@sanasini.test', 'Staf Bar', 'staf', 'bar'),
    ('00000000-0000-0000-0000-00000000c001'::uuid, 'kitchen@sanasini.test', 'Staf Kitchen', 'staf', 'kitchen')
),
auth_users as (
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  )
  select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email,
    extensions.crypt('password123', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
  from users
  returning id
),
identities as (
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select gen_random_uuid(), u.id, u.id::text,
    jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
    'email', now(), now(), now()
  from users u join auth_users a on a.id = u.id
  returning user_id
)
insert into public.profiles (id, nama, email, role, location_id)
select u.id, u.nama, u.email, u.role, u.location_id
from users u join identities i on i.user_id = u.id;

-- Sample items for local development (feature 002). Admin is the creator of all of them.
insert into public.items (id, nama, kategori, satuan, active, created_by) values
  ('00000000-0000-0000-0000-0000000e0001'::uuid, 'Gula pasir', 'Bahan kering', 'kg', true, '00000000-0000-0000-0000-00000000a001'),
  ('00000000-0000-0000-0000-0000000e0002'::uuid, 'Susu UHT', 'Dairy', 'L', true, '00000000-0000-0000-0000-00000000a001'),
  ('00000000-0000-0000-0000-0000000e0003'::uuid, 'Biji kopi arabika', 'Kopi', 'g', true, '00000000-0000-0000-0000-00000000a001'),
  ('00000000-0000-0000-0000-0000000e0004'::uuid, 'Ayam fillet', 'Protein', 'kg', true, '00000000-0000-0000-0000-00000000a001'),
  ('00000000-0000-0000-0000-0000000e0005'::uuid, 'Bawang merah', 'Sayur', 'kg', true, '00000000-0000-0000-0000-00000000a001'),
  ('00000000-0000-0000-0000-0000000e0006'::uuid, 'Sirup vanilla', 'Sirup', 'btl', true, '00000000-0000-0000-0000-00000000a001'),
  ('00000000-0000-0000-0000-0000000e0007'::uuid, 'Santan instan', 'Bahan kering', 'pak', false, '00000000-0000-0000-0000-00000000a001');

-- One row per item per location it is used in, with a par level per location (e0001 is in both
-- with different par levels; e0002/e0003/e0006 bar-only; e0004/e0005/e0007 kitchen-only).
insert into public.item_locations (item_id, location_id, par_level, active) values
  ('00000000-0000-0000-0000-0000000e0001', 'bar', 2, true),
  ('00000000-0000-0000-0000-0000000e0001', 'kitchen', 5, true),
  ('00000000-0000-0000-0000-0000000e0002', 'bar', 6, true),
  ('00000000-0000-0000-0000-0000000e0003', 'bar', 500, true),
  ('00000000-0000-0000-0000-0000000e0004', 'kitchen', 4, true),
  ('00000000-0000-0000-0000-0000000e0005', 'kitchen', 3, true),
  ('00000000-0000-0000-0000-0000000e0006', 'bar', 2, true),
  ('00000000-0000-0000-0000-0000000e0007', 'kitchen', 2, true);

-- Sample stock movements (feature 003): some items end below par (Kritis), some above (Aman).
-- Bar: Gula pasir 1,5/2, Susu UHT 2/6, Biji kopi 800/500, Sirup vanilla 3/2.
-- Kitchen: Gula pasir 6/5, Ayam fillet 3/4, Bawang merah 1,5/3.
insert into public.stock_movements (item_id, location_id, tipe, qty, user_id, created_at) values
  ('00000000-0000-0000-0000-0000000e0001', 'bar', 'masuk', 3, '00000000-0000-0000-0000-00000000b001', now() - interval '1 day'),
  ('00000000-0000-0000-0000-0000000e0001', 'bar', 'keluar', -1.5, '00000000-0000-0000-0000-00000000b001', now()),
  ('00000000-0000-0000-0000-0000000e0002', 'bar', 'masuk', 6, '00000000-0000-0000-0000-00000000b001', now() - interval '1 day'),
  ('00000000-0000-0000-0000-0000000e0002', 'bar', 'keluar', -4, '00000000-0000-0000-0000-00000000b001', now()),
  ('00000000-0000-0000-0000-0000000e0003', 'bar', 'masuk', 1000, '00000000-0000-0000-0000-00000000b001', now() - interval '1 day'),
  ('00000000-0000-0000-0000-0000000e0003', 'bar', 'keluar', -200, '00000000-0000-0000-0000-00000000b001', now()),
  ('00000000-0000-0000-0000-0000000e0006', 'bar', 'masuk', 3, '00000000-0000-0000-0000-00000000b001', now() - interval '1 day'),
  ('00000000-0000-0000-0000-0000000e0001', 'kitchen', 'masuk', 6, '00000000-0000-0000-0000-00000000c001', now() - interval '1 day'),
  ('00000000-0000-0000-0000-0000000e0004', 'kitchen', 'masuk', 5, '00000000-0000-0000-0000-00000000c001', now() - interval '1 day'),
  ('00000000-0000-0000-0000-0000000e0004', 'kitchen', 'keluar', -2, '00000000-0000-0000-0000-00000000c001', now()),
  ('00000000-0000-0000-0000-0000000e0005', 'kitchen', 'masuk', 2, '00000000-0000-0000-0000-00000000c001', now() - interval '1 day'),
  ('00000000-0000-0000-0000-0000000e0005', 'kitchen', 'waste', -0.5, '00000000-0000-0000-0000-00000000c001', now());
