-- Stock movements, current stock and the functions that write them.
-- See specs/003-stock-recording/data-model.md and contracts/database.md.

create function app.wib_date(ts timestamptz) returns date
language sql immutable set search_path = '' as $$
  select (ts at time zone 'Asia/Jakarta')::date
$$;

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id), -- for embedding item names
  location_id text not null,
  tipe text not null check (tipe in ('masuk', 'keluar', 'waste')),
  qty numeric(12, 2) not null check ((tipe = 'masuk') = (qty > 0) and qty <> 0),
  catatan text check (catatan is null or char_length(catatan) <= 200),
  user_id uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles (id),
  foreign key (item_id, location_id) references public.item_locations (item_id, location_id),
  check ((deleted_at is null) = (deleted_by is null))
);
create index stock_movements_stock_idx on public.stock_movements (location_id, item_id) where deleted_at is null;
create index stock_movements_day_idx on public.stock_movements (location_id, created_at);

create table public.stock_movement_changes (
  id bigint generated always as identity primary key,
  movement_id uuid not null references public.stock_movements (id),
  changed_by uuid not null references public.profiles (id),
  change text not null check (change in ('tipe', 'qty', 'catatan', 'deleted')),
  old_value text,
  new_value text,
  changed_at timestamptz not null default now()
);

alter table public.stock_movements enable row level security;
alter table public.stock_movement_changes enable row level security; -- no policies: functions only
revoke all on public.stock_movements, public.stock_movement_changes from anon;

create policy "read accessible movements" on public.stock_movements
  for select to authenticated using (app.can_access_location(location_id));

-- Stock is never stored: it is the sum of non-deleted movements (Constitution I).
-- security_invoker: the base tables' RLS keeps staf to their own location.
create view public.current_stock with (security_invoker = true) as
select il.item_id, il.location_id, i.nama, i.kategori, i.satuan, il.par_level,
  coalesce(s.stok, 0)::numeric(12, 2) as stok,
  coalesce(s.stok, 0) < il.par_level as is_kritis
from public.item_locations il
join public.items i on i.id = il.item_id and i.active
left join (
  select item_id, location_id, sum(qty) as stok
  from public.stock_movements
  where deleted_at is null
  group by item_id, location_id
) s on s.item_id = il.item_id and s.location_id = il.location_id
where il.active;

revoke all on public.current_stock from anon, authenticated;
grant select on public.current_stock to authenticated;

-- Helpers for the functions below.
create function app.stock_of(p_item uuid, p_loc text) returns numeric
language sql stable set search_path = '' as $$
  select coalesce(sum(qty), 0) from public.stock_movements
  where item_id = p_item and location_id = p_loc and deleted_at is null
$$;

create function app.signed_qty(p_tipe text, p_qty numeric) returns numeric
language plpgsql immutable set search_path = '' as $$
begin
  if p_tipe is null or p_tipe not in ('masuk', 'keluar', 'waste') then raise exception 'invalid_tipe'; end if;
  if p_qty is null or p_qty <= 0 or p_qty > 9999999 or p_qty <> round(p_qty, 2) then
    raise exception 'invalid_qty';
  end if;
  return case when p_tipe = 'masuk' then p_qty else -p_qty end;
end $$;

create function app.clean_catatan(p_catatan text) returns text
language plpgsql immutable set search_path = '' as $$
declare v text := nullif(btrim(p_catatan), '');
begin
  if char_length(v) > 200 then raise exception 'catatan_too_long'; end if;
  return v;
end $$;

-- Admin: any movement. Staf: own, same WIB day, in a location they can still access.
create function app.assert_can_edit(m public.stock_movements) returns void
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles := app.current_profile();
begin
  if me.id is null then raise exception 'not_allowed'; end if;
  if me.role = 'admin' then return; end if;
  if m.user_id <> me.id then raise exception 'not_owner'; end if;
  if not app.can_access_location(m.location_id) then raise exception 'not_allowed'; end if;
  if app.wib_date(m.created_at) <> app.wib_date(now()) then raise exception 'past_day'; end if;
end $$;

create function public.record_movement(
  p_item_id uuid, p_location_id text, p_tipe text, p_qty numeric, p_catatan text,
  p_allow_negative boolean default false
) returns numeric
language plpgsql security definer set search_path = '' as $$
declare
  v_qty numeric(12, 2);
  v_catatan text;
  v_new numeric;
begin
  if not app.can_access_location(p_location_id) then raise exception 'not_allowed'; end if;
  v_qty := app.signed_qty(p_tipe, p_qty);
  v_catatan := app.clean_catatan(p_catatan);

  -- The lock serialises writers on this item+location, so the stock below is exact.
  perform 1 from public.item_locations il join public.items i on i.id = il.item_id
  where il.item_id = p_item_id and il.location_id = p_location_id and il.active and i.active
  for update of il;
  if not found then raise exception 'item_unavailable'; end if;

  v_new := app.stock_of(p_item_id, p_location_id) + v_qty;
  if v_new < 0 and not coalesce(p_allow_negative, false) then
    raise exception 'negative_stock' using detail = v_new::text;
  end if;

  insert into public.stock_movements (item_id, location_id, tipe, qty, catatan, user_id)
  values (p_item_id, p_location_id, p_tipe, v_qty, v_catatan, auth.uid());
  return v_new;
end $$;

create function public.update_movement(
  p_id uuid, p_tipe text, p_qty numeric, p_catatan text, p_allow_negative boolean default false
) returns numeric
language plpgsql security definer set search_path = '' as $$
declare
  v_old public.stock_movements;
  v_qty numeric(12, 2);
  v_catatan text;
  v_new numeric;
begin
  select * into v_old from public.stock_movements where id = p_id and deleted_at is null;
  if not found then raise exception 'not_found'; end if;
  perform app.assert_can_edit(v_old);
  v_qty := app.signed_qty(p_tipe, p_qty);
  v_catatan := app.clean_catatan(p_catatan);

  perform 1 from public.item_locations
  where item_id = v_old.item_id and location_id = v_old.location_id for update;
  v_new := app.stock_of(v_old.item_id, v_old.location_id) - v_old.qty + v_qty;
  if v_new < 0 and v_qty < v_old.qty and not coalesce(p_allow_negative, false) then
    raise exception 'negative_stock' using detail = v_new::text;
  end if;

  update public.stock_movements set tipe = p_tipe, qty = v_qty, catatan = v_catatan where id = p_id;
  insert into public.stock_movement_changes (movement_id, changed_by, change, old_value, new_value)
  select p_id, auth.uid(), c.change, c.old_value, c.new_value
  from (values
    (1, 'tipe', v_old.tipe, p_tipe),
    (2, 'qty', v_old.qty::text, v_qty::text),
    (3, 'catatan', v_old.catatan, v_catatan)
  ) as c (ord, change, old_value, new_value)
  where c.old_value is distinct from c.new_value
  order by c.ord;
  return v_new;
end $$;

create function public.delete_movement(p_id uuid) returns numeric
language plpgsql security definer set search_path = '' as $$
declare v_old public.stock_movements;
begin
  select * into v_old from public.stock_movements where id = p_id and deleted_at is null;
  if not found then raise exception 'not_found'; end if;
  perform app.assert_can_edit(v_old);

  perform 1 from public.item_locations
  where item_id = v_old.item_id and location_id = v_old.location_id for update;
  update public.stock_movements set deleted_at = now(), deleted_by = auth.uid() where id = p_id;
  insert into public.stock_movement_changes (movement_id, changed_by, change, old_value)
  values (p_id, auth.uid(), 'deleted', v_old.qty::text);
  return app.stock_of(v_old.item_id, v_old.location_id);
end $$;

revoke execute on function public.record_movement(uuid, text, text, numeric, text, boolean) from public, anon;
revoke execute on function public.update_movement(uuid, text, numeric, text, boolean) from public, anon;
revoke execute on function public.delete_movement(uuid) from public, anon;
grant execute on function public.record_movement(uuid, text, text, numeric, text, boolean) to authenticated;
grant execute on function public.update_movement(uuid, text, numeric, text, boolean) to authenticated;
grant execute on function public.delete_movement(uuid) to authenticated;
