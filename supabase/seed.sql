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
