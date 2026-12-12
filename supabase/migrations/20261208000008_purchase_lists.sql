-- Daftar belanja otomatis (feature 005). One list per WIB date, one row per item–location.
-- The list is a plan, not stock: nothing here writes stock_movements. Writes go only through the
-- functions below (no write policies). See specs/005-shopping-list/contracts/database.md.

create extension if not exists pg_cron with schema pg_catalog;

create table public.app_settings (
  id boolean primary key default true check (id),
  purchase_list_time time not null default '07:00',
  updated_by uuid references public.profiles (id),
  updated_at timestamptz not null default now()
);
insert into public.app_settings default values;

create table public.purchase_lists (
  id uuid primary key default gen_random_uuid(),
  tanggal date not null unique,
  status text not null default 'draft' check (status in ('draft', 'selesai')),
  created_by uuid references public.profiles (id), -- null = schedule or opened after the time
  created_at timestamptz not null default now(),
  rebuilt_by uuid references public.profiles (id),
  rebuilt_at timestamptz,
  done_by uuid references public.profiles (id),
  done_at timestamptz,
  check ((rebuilt_by is null) = (rebuilt_at is null)),
  check ((status = 'selesai') = (done_by is not null) and (done_by is null) = (done_at is null))
);

create table public.purchase_list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.purchase_lists (id),
  item_id uuid not null references public.items (id),
  location_id text not null references public.locations (id),
  source text not null check (source in ('auto', 'manual')),
  stok numeric(12, 2) not null,
  par_level numeric(10, 2) not null,
  qty_saran numeric(12, 2) check (qty_saran is null or qty_saran > 0),
  qty_final numeric(12, 2) not null check (qty_final > 0 and qty_final <= 9999999),
  edited_at timestamptz,
  bought_by uuid references public.profiles (id),
  bought_at timestamptz,
  removed_by uuid references public.profiles (id),
  removed_at timestamptz,
  updated_by uuid references public.profiles (id),
  updated_at timestamptz,
  unique (list_id, item_id, location_id),
  check ((source = 'manual') = (qty_saran is null)),
  check ((bought_by is null) = (bought_at is null)),
  check ((removed_by is null) = (removed_at is null))
);

alter table public.app_settings enable row level security;
alter table public.purchase_lists enable row level security;
alter table public.purchase_list_items enable row level security;
create policy "read settings" on public.app_settings for select to authenticated using (true);
create policy "read lists" on public.purchase_lists for select to authenticated using (true);
create policy "read rows of accessible locations" on public.purchase_list_items
  for select to authenticated using (app.can_access_location(location_id));
revoke all on public.app_settings, public.purchase_lists, public.purchase_list_items from anon;

-- List managers: admin and supervisor (PROJECT_BRIEF section 2). The supervisor role arrives with
-- feature 006; until then this is effectively admin only.
create function app.can_manage_purchase() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(p.role in ('admin', 'supervisor'), false) from app.current_profile() p
$$;

-- par × 2 − stok, rounded up: whole numbers for counted units, 2 decimals otherwise.
create function app.suggest_qty(p_par numeric, p_stok numeric, p_satuan text) returns numeric
language sql immutable set search_path = '' as $$
  select case when p_satuan in ('pcs', 'btl', 'pak') then ceil(p_par * 2 - p_stok)
              else ceil((p_par * 2 - p_stok) * 100) / 100 end
$$;

-- Today's list for a date, created with its auto rows only when it did not exist yet.
create function app.build_purchase_list(p_tanggal date, p_by uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  insert into public.purchase_lists (tanggal, created_by) values (p_tanggal, p_by)
  on conflict (tanggal) do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from public.purchase_lists where tanggal = p_tanggal;
    return v_id;
  end if;
  insert into public.purchase_list_items (list_id, item_id, location_id, source, stok, par_level, qty_saran, qty_final)
  select v_id, c.item_id, c.location_id, 'auto', c.stok, c.par_level, q.saran, q.saran
  from public.current_stock c
  cross join lateral (select app.suggest_qty(c.par_level, c.stok, c.satuan) as saran) q
  where c.par_level > 0 and c.stok < c.par_level;
  return v_id;
end $$;

-- Builds the list once the set time has passed; before it returns the existing list or null.
create function app.purchase_list_tick(p_now timestamptz) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_time time;
begin
  select purchase_list_time into v_time from public.app_settings;
  if (p_now at time zone 'Asia/Jakarta')::time >= v_time then
    return app.build_purchase_list(app.wib_date(p_now), null);
  end if;
  return (select id from public.purchase_lists where tanggal = app.wib_date(p_now));
end $$;

-- Locked list a manager may change today, or the matching error.
create function app.list_for_update(p_list_id uuid) returns public.purchase_lists
language plpgsql security definer set search_path = '' as $$
declare l public.purchase_lists;
begin
  select * into l from public.purchase_lists where id = p_list_id for update;
  if not found then raise exception 'not_found'; end if;
  if not app.can_manage_purchase() then raise exception 'not_allowed'; end if;
  if l.tanggal <> app.wib_date(now()) then raise exception 'past_list'; end if;
  if l.status <> 'draft' then raise exception 'list_done'; end if;
  return l;
end $$;

-- A non-removed row of a list the caller may change.
create function app.row_for_update(p_row_id uuid) returns public.purchase_list_items
language plpgsql security definer set search_path = '' as $$
declare r public.purchase_list_items;
begin
  select * into r from public.purchase_list_items where id = p_row_id;
  if not found then raise exception 'not_found'; end if;
  perform app.list_for_update(r.list_id);
  if r.removed_at is not null then raise exception 'not_found'; end if;
  return r;
end $$;

create function app.assert_qty(p_qty numeric) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_qty is null or p_qty <= 0 or p_qty > 9999999 or p_qty <> round(p_qty, 2) then
    raise exception 'invalid_qty';
  end if;
end $$;

create function public.purchase_list_run(p_now timestamptz) returns uuid
language sql security definer set search_path = '' as $$
  select app.purchase_list_tick(p_now)
$$;

create function public.purchase_list_ensure() returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  if (app.current_profile()).id is null then raise exception 'not_allowed'; end if;
  return app.purchase_list_tick(now());
end $$;

create function public.purchase_list_create_now() returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  if not app.can_manage_purchase() then raise exception 'not_allowed'; end if;
  return app.build_purchase_list(app.wib_date(now()), auth.uid());
end $$;

create function public.purchase_list_set_time(p_time time) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_admin() then raise exception 'not_allowed'; end if;
  if p_time is null then raise exception 'invalid_time'; end if;
  update public.app_settings set purchase_list_time = p_time, updated_by = auth.uid(), updated_at = now() where id;
end $$;

create function public.purchase_list_set_final(p_row_id uuid, p_qty numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.purchase_list_items := app.row_for_update(p_row_id);
begin
  perform app.assert_qty(p_qty);
  update public.purchase_list_items
  set qty_final = p_qty, edited_at = now(), updated_by = auth.uid(), updated_at = now()
  where id = r.id;
end $$;

-- Never touches stock: buying is recorded later as a Masuk entry.
create function public.purchase_list_set_bought(p_row_id uuid, p_bought boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.purchase_list_items := app.row_for_update(p_row_id);
begin
  update public.purchase_list_items
  set bought_by = case when p_bought then coalesce(bought_by, auth.uid()) end,
      bought_at = case when p_bought then coalesce(bought_at, now()) end,
      updated_by = auth.uid(), updated_at = now()
  where id = r.id;
end $$;

create function public.purchase_list_add(p_list_id uuid, p_item_id uuid, p_location_id text, p_qty numeric) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  l public.purchase_lists := app.list_for_update(p_list_id);
  r public.purchase_list_items;
  v_par numeric;
  v_id uuid;
begin
  perform app.assert_qty(p_qty);
  select il.par_level into v_par
  from public.item_locations il join public.items i on i.id = il.item_id
  where il.item_id = p_item_id and il.location_id = p_location_id and il.active and i.active;
  if not found then raise exception 'item_unavailable'; end if;

  select * into r from public.purchase_list_items
  where list_id = l.id and item_id = p_item_id and location_id = p_location_id;
  if found then
    if r.removed_at is null then raise exception 'already_listed'; end if;
    update public.purchase_list_items
    set removed_by = null, removed_at = null, qty_final = p_qty, edited_at = now(),
        updated_by = auth.uid(), updated_at = now()
    where id = r.id;
    return r.id;
  end if;

  insert into public.purchase_list_items
    (list_id, item_id, location_id, source, stok, par_level, qty_saran, qty_final, edited_at, updated_by, updated_at)
  values (l.id, p_item_id, p_location_id, 'manual', app.stock_of(p_item_id, p_location_id), v_par, null, p_qty,
          now(), auth.uid(), now())
  returning id into v_id;
  return v_id;
end $$;

-- Soft: the row stays with removed_at so a rebuild never adds it back.
create function public.purchase_list_remove(p_row_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.purchase_list_items;
begin
  select * into r from public.purchase_list_items where id = p_row_id;
  if not found then raise exception 'not_found'; end if;
  perform app.list_for_update(r.list_id);
  update public.purchase_list_items
  set removed_by = coalesce(removed_by, auth.uid()), removed_at = coalesce(removed_at, now()),
      updated_by = auth.uid(), updated_at = now()
  where id = r.id;
end $$;

-- Recomputes untouched auto rows from current stock; touched rows (manual, edited, bought, removed) stay.
create function public.purchase_list_rebuild(p_list_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  l public.purchase_lists := app.list_for_update(p_list_id);
  v_updated int;
  v_dropped int;
  v_added int;
  v_kept int;
begin
  create temp table pl_due on commit drop as -- pg_temp: per-call working set
  select c.item_id, c.location_id, c.stok, c.par_level, app.suggest_qty(c.par_level, c.stok, c.satuan) as saran
  from public.current_stock c
  where c.par_level > 0 and c.stok < c.par_level;

  update public.purchase_list_items r
  set stok = d.stok, par_level = d.par_level, qty_saran = d.saran, qty_final = d.saran
  from pg_temp.pl_due d
  where r.list_id = l.id and r.item_id = d.item_id and r.location_id = d.location_id
    and r.source = 'auto' and r.edited_at is null and r.bought_at is null and r.removed_at is null;
  get diagnostics v_updated = row_count;

  delete from public.purchase_list_items r
  where r.list_id = l.id and r.source = 'auto' and r.edited_at is null and r.bought_at is null and r.removed_at is null
    and not exists (select 1 from pg_temp.pl_due d where d.item_id = r.item_id and d.location_id = r.location_id);
  get diagnostics v_dropped = row_count;

  insert into public.purchase_list_items (list_id, item_id, location_id, source, stok, par_level, qty_saran, qty_final)
  select l.id, d.item_id, d.location_id, 'auto', d.stok, d.par_level, d.saran, d.saran
  from pg_temp.pl_due d
  where not exists (
    select 1 from public.purchase_list_items r
    where r.list_id = l.id and r.item_id = d.item_id and r.location_id = d.location_id
  );
  get diagnostics v_added = row_count;

  select count(*) into v_kept from public.purchase_list_items r
  where r.list_id = l.id
    and (r.source = 'manual' or r.edited_at is not null or r.bought_at is not null or r.removed_at is not null);

  update public.purchase_lists set rebuilt_by = auth.uid(), rebuilt_at = now() where id = l.id;
  return jsonb_build_object('added', v_added, 'updated', v_updated, 'dropped', v_dropped, 'kept', v_kept);
end $$;

create function public.purchase_list_done(p_list_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.purchase_lists := app.list_for_update(p_list_id);
begin
  update public.purchase_lists set status = 'selesai', done_by = auth.uid(), done_at = now() where id = l.id;
end $$;

create function public.purchase_list_reopen(p_list_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.purchase_lists;
begin
  select * into l from public.purchase_lists where id = p_list_id for update;
  if not found then raise exception 'not_found'; end if;
  if not app.can_manage_purchase() then raise exception 'not_allowed'; end if;
  if l.tanggal <> app.wib_date(now()) then raise exception 'past_list'; end if;
  if l.status <> 'selesai' then raise exception 'not_done'; end if;
  update public.purchase_lists set status = 'draft', done_by = null, done_at = null where id = l.id;
end $$;

revoke execute on function app.can_manage_purchase() from public, anon;
revoke execute on function app.build_purchase_list(date, uuid) from public, anon, authenticated;
revoke execute on function app.purchase_list_tick(timestamptz) from public, anon, authenticated;
revoke execute on function app.list_for_update(uuid) from public, anon, authenticated;
revoke execute on function app.row_for_update(uuid) from public, anon, authenticated;
revoke execute on function public.purchase_list_run(timestamptz) from public, anon, authenticated;
grant execute on function public.purchase_list_run(timestamptz) to service_role;
revoke execute on function public.purchase_list_ensure() from public, anon;
revoke execute on function public.purchase_list_create_now() from public, anon;
revoke execute on function public.purchase_list_set_time(time) from public, anon;
revoke execute on function public.purchase_list_set_final(uuid, numeric) from public, anon;
revoke execute on function public.purchase_list_set_bought(uuid, boolean) from public, anon;
revoke execute on function public.purchase_list_add(uuid, uuid, text, numeric) from public, anon;
revoke execute on function public.purchase_list_remove(uuid) from public, anon;
revoke execute on function public.purchase_list_rebuild(uuid) from public, anon;
revoke execute on function public.purchase_list_done(uuid) from public, anon;
revoke execute on function public.purchase_list_reopen(uuid) from public, anon;
grant execute on function public.purchase_list_ensure() to authenticated;
grant execute on function public.purchase_list_create_now() to authenticated;
grant execute on function public.purchase_list_set_time(time) to authenticated;
grant execute on function public.purchase_list_set_final(uuid, numeric) to authenticated;
grant execute on function public.purchase_list_set_bought(uuid, boolean) to authenticated;
grant execute on function public.purchase_list_add(uuid, uuid, text, numeric) to authenticated;
grant execute on function public.purchase_list_remove(uuid) to authenticated;
grant execute on function public.purchase_list_rebuild(uuid) to authenticated;
grant execute on function public.purchase_list_done(uuid) to authenticated;
grant execute on function public.purchase_list_reopen(uuid) to authenticated;

-- Every 5 minutes; the tick does nothing before the set time or once today's list exists.
select cron.schedule('purchase-list-tick', '*/5 * * * *', 'select app.purchase_list_tick(now())');
