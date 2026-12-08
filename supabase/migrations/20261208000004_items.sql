-- Master barang dan par level. See specs/002-item-master-par/data-model.md.
-- Items are never deleted: only deactivated. Writes only through the admin functions
-- (migration 20261208000005), so no insert/update/delete policies exist here.

create table public.items (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (nama = btrim(nama) and char_length(nama) between 1 and 80),
  kategori text not null check (kategori = btrim(kategori) and char_length(kategori) between 1 and 40),
  satuan text not null check (satuan in ('L', 'ml', 'kg', 'g', 'pcs', 'btl', 'pak')),
  active boolean not null default true,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);
-- Unique regardless of letter case (FR-002), across active and inactive items.
create unique index items_nama_lower_key on public.items (lower(nama));

create table public.item_locations (
  item_id uuid not null references public.items (id),
  location_id text not null references public.locations (id),
  par_level numeric(10, 2) not null check (par_level >= 0),
  active boolean not null default true,
  primary key (item_id, location_id)
);

create table public.item_changes (
  id bigint generated always as identity primary key,
  item_id uuid not null references public.items (id),
  changed_by uuid not null references public.profiles (id),
  change text not null check (change in (
    'created', 'nama', 'kategori', 'satuan', 'active', 'location_added', 'location_removed', 'par_level'
  )),
  location_id text references public.locations (id),
  old_value text,
  new_value text,
  changed_at timestamptz not null default now()
);

-- Read visibility helpers. They are security definer (owned by postgres, which bypasses RLS),
-- so a policy on items can consult item_locations without recursing through that table's policy.
create function app.item_visible(p_item_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.items i
    join public.item_locations il on il.item_id = i.id
    where i.id = p_item_id
      and i.active
      and il.active
      and app.can_access_location(il.location_id)
  )
$$;

create function app.item_location_visible(p_item_id uuid, p_location_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.can_access_location(p_location_id)
    and (
      (select app.is_admin())
      or exists (select 1 from public.items i where i.id = p_item_id and i.active)
    )
$$;

alter table public.items enable row level security;
alter table public.item_locations enable row level security;
alter table public.item_changes enable row level security; -- no policies: written only by admin functions

-- Admin reads everything (active and inactive). Staff read only active items that have an active
-- row in their own location (FR-012).
create policy "read accessible items" on public.items
  for select to authenticated
  using ((select app.is_admin()) or app.item_visible(id));

-- Admin reads every row. Staff read an active row of an active item in their own location.
create policy "read accessible item locations" on public.item_locations
  for select to authenticated
  using (
    (select app.is_admin())
    or (active and app.item_location_visible(item_id, location_id))
  );
