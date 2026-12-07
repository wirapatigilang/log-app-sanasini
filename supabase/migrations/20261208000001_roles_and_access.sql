-- Roles, locations and access rules. See specs/001-role-location-access/data-model.md.

create table public.locations (
  id text primary key,
  nama text not null
);
insert into public.locations (id, nama) values ('bar', 'Bar'), ('kitchen', 'Kitchen');

create table public.profiles (
  id uuid primary key references auth.users (id),
  nama text not null check (nama = btrim(nama) and char_length(nama) between 1 and 80),
  email text not null unique check (email = lower(email)),
  role text not null check (role in ('admin', 'staf')),
  location_id text references public.locations (id),
  active boolean not null default true,
  sessions_revoked_at timestamptz not null default '-infinity',
  created_at timestamptz not null default now(),
  check ((role = 'staf') = (location_id is not null))
);

create table public.user_changes (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id),
  changed_by uuid not null references public.profiles (id),
  change text not null check (change in ('created', 'nama', 'role', 'location', 'active', 'password')),
  old_value text,
  new_value text,
  changed_at timestamptz not null default now()
);

-- Helpers used by every policy. A token issued before sessions_revoked_at counts as signed out.
create schema app;
grant usage on schema app to anon, authenticated;

create function app.current_profile() returns public.profiles
language sql stable security definer set search_path = '' as $$
  select p.* from public.profiles p
  where p.id = auth.uid()
    and p.active
    and coalesce((auth.jwt() ->> 'iat')::bigint, 0) >= extract(epoch from p.sessions_revoked_at)
$$;

create function app.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(p.role = 'admin', false) from app.current_profile() p
$$;

create function app.can_access_location(loc text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(p.role = 'admin' or p.location_id = loc, false) from app.current_profile() p
$$;

alter table public.locations enable row level security;
alter table public.profiles enable row level security;
alter table public.user_changes enable row level security; -- no policies: written only by admin functions

create policy "read accessible locations" on public.locations
  for select to authenticated using (app.can_access_location(id));

create policy "read own profile or all as admin" on public.profiles
  for select to authenticated
  using (id = (select (app.current_profile()).id) or (select app.is_admin()));

-- Names only: staff see their location's users plus admins; admins see everyone.
create view public.profile_names as
select p.id, p.nama
from public.profiles p, app.current_profile() me
where me.id is not null
  and (me.role = 'admin' or p.role = 'admin' or p.location_id = me.location_id);

revoke all on public.profile_names from anon, authenticated;
grant select on public.profile_names to authenticated;
