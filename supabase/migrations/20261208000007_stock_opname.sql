-- Stock opname (feature 004): shared per-location drafts of physical counts. Saving writes one
-- stock_movements row of tipe 'opname' (fisik − pembanding) per counted item with a difference.
-- Draft counts are working data (last write wins); stock data is created only at save and is
-- then immutable. Writes go only through the functions below (no write policies).

create table public.opname_sessions (
  id uuid primary key default gen_random_uuid(),
  location_id text not null references public.locations (id),
  status text not null default 'draft' check (status in ('draft', 'saved', 'discarded')),
  started_by uuid not null references public.profiles (id),
  started_at timestamptz not null default now(),
  saved_by uuid references public.profiles (id),
  saved_at timestamptz,
  discarded_by uuid references public.profiles (id),
  discarded_at timestamptz,
  catatan text check (catatan is null or char_length(catatan) <= 200),
  check ((status = 'saved') = (saved_by is not null) and (saved_by is null) = (saved_at is null)),
  check ((status = 'discarded') = (discarded_by is not null) and (discarded_by is null) = (discarded_at is null))
);
create unique index opname_one_draft_per_location on public.opname_sessions (location_id) where status = 'draft';
create index opname_sessions_last_saved on public.opname_sessions (location_id, saved_at desc) where status = 'saved';

create table public.opname_counts (
  session_id uuid not null references public.opname_sessions (id),
  item_id uuid not null references public.items (id),
  fisik numeric(12, 2) check (fisik is null or (fisik >= 0 and fisik <= 9999999)),
  stok_pembanding numeric(12, 2),
  counted_by uuid not null references public.profiles (id),
  counted_at timestamptz not null default now(),
  selisih numeric(12, 2),
  primary key (session_id, item_id),
  check (fisik is null or stok_pembanding is not null)
);

alter table public.opname_sessions enable row level security;
alter table public.opname_counts enable row level security;
create policy "read sessions of accessible locations" on public.opname_sessions
  for select to authenticated using (app.can_access_location(location_id));
create policy "read counts of accessible sessions" on public.opname_counts
  for select to authenticated using (
    exists (select 1 from public.opname_sessions s where s.id = session_id and app.can_access_location(s.location_id))
  );
revoke all on public.opname_sessions, public.opname_counts from anon;

-- Opname as a movement tipe: signed either way, always tied to its session.
-- Drop feature 003's tipe and qty checks (auto-named) by what they reference.
do $$
declare c text;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.stock_movements'::regclass and contype = 'c'
             and pg_get_constraintdef(oid) ~ 'tipe'
  loop
    execute format('alter table public.stock_movements drop constraint %I', c);
  end loop;
end $$;
alter table public.stock_movements
  add column opname_session_id uuid references public.opname_sessions (id),
  add constraint stock_movements_tipe_check check (tipe in ('masuk', 'keluar', 'waste', 'opname')),
  add constraint stock_movements_qty_check check (
    (tipe = 'masuk' and qty > 0) or (tipe in ('keluar', 'waste') and qty < 0)
    or (tipe = 'opname' and qty <> 0 and opname_session_id is not null)
  ),
  add constraint stock_movements_opname_session_check check (opname_session_id is null or tipe = 'opname');

-- Same guard as feature 003, plus: opname rows are never edited or deleted, not even by admin.
create or replace function app.assert_can_edit(m public.stock_movements) returns void
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles := app.current_profile();
begin
  if m.tipe = 'opname' then raise exception 'opname_locked'; end if;
  if me.id is null then raise exception 'not_allowed'; end if;
  if me.role = 'admin' then return; end if;
  if m.user_id <> me.id then raise exception 'not_owner'; end if;
  if not app.can_access_location(m.location_id) then raise exception 'not_allowed'; end if;
  if app.wib_date(m.created_at) <> app.wib_date(now()) then raise exception 'past_day'; end if;
end $$;

-- Locked draft of an accessible location, or the matching error.
create function app.draft_for_update(p_session_id uuid, p_share boolean) returns public.opname_sessions
language plpgsql security definer set search_path = '' as $$
declare s public.opname_sessions;
begin
  if p_share then
    select * into s from public.opname_sessions where id = p_session_id for share;
  else
    select * into s from public.opname_sessions where id = p_session_id for update;
  end if;
  if not found then raise exception 'not_found'; end if;
  if not app.can_access_location(s.location_id) then raise exception 'not_allowed'; end if;
  if s.status <> 'draft' then raise exception 'not_draft'; end if;
  return s;
end $$;

create function public.opname_start(p_location_id text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not app.can_access_location(p_location_id) then raise exception 'not_allowed'; end if;
  insert into public.opname_sessions (location_id, started_by) values (p_location_id, auth.uid())
  on conflict (location_id) where status = 'draft' do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from public.opname_sessions where location_id = p_location_id and status = 'draft';
  end if;
  return v_id;
end $$;

-- p_stok_seen: the stock the phone showed when the count was entered offline; null = server stock now.
create function public.opname_set_count(
  p_session_id uuid, p_item_id uuid, p_fisik numeric, p_stok_seen numeric default null
) returns numeric
language plpgsql security definer set search_path = '' as $$
declare
  s public.opname_sessions := app.draft_for_update(p_session_id, true);
  v_base numeric(12, 2);
begin
  if p_fisik is not null and (p_fisik < 0 or p_fisik > 9999999 or p_fisik <> round(p_fisik, 2)) then
    raise exception 'invalid_qty';
  end if;
  if p_stok_seen is not null and (abs(p_stok_seen) > 9999999 or p_stok_seen <> round(p_stok_seen, 2)) then
    raise exception 'invalid_qty';
  end if;
  perform 1 from public.item_locations il join public.items i on i.id = il.item_id
  where il.item_id = p_item_id and il.location_id = s.location_id and il.active and i.active
  for share of il;
  if not found then raise exception 'item_unavailable'; end if;

  if p_fisik is not null then v_base := coalesce(p_stok_seen, app.stock_of(p_item_id, s.location_id)); end if;
  insert into public.opname_counts (session_id, item_id, fisik, stok_pembanding, counted_by)
  values (p_session_id, p_item_id, p_fisik, v_base, auth.uid())
  on conflict (session_id, item_id) do update
    set fisik = excluded.fisik, stok_pembanding = excluded.stok_pembanding,
        counted_by = excluded.counted_by, counted_at = now();
  return v_base;
end $$;

create function public.opname_save(p_session_id uuid, p_catatan text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  s public.opname_sessions := app.draft_for_update(p_session_id, false);
  v_catatan text := app.clean_catatan(p_catatan);
  r record;
  v_counted int := 0;
  v_changed int := 0;
  v_skipped int := 0;
  v_diff numeric(12, 2);
begin
  if not exists (select 1 from public.opname_counts where session_id = p_session_id and fisik is not null) then
    raise exception 'no_counts';
  end if;
  -- Same lock order as record_movement writers, by item, so stock cannot move under us.
  perform 1 from public.item_locations
  where location_id = s.location_id
    and item_id in (select item_id from public.opname_counts where session_id = p_session_id and fisik is not null)
  order by item_id for update;

  for r in
    select c.item_id, c.fisik, c.stok_pembanding,
           exists (select 1 from public.item_locations il join public.items i on i.id = il.item_id
                   where il.item_id = c.item_id and il.location_id = s.location_id and il.active and i.active) as usable
    from public.opname_counts c
    where c.session_id = p_session_id and c.fisik is not null
    order by c.item_id
  loop
    v_counted := v_counted + 1;
    if not r.usable then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    v_diff := r.fisik - r.stok_pembanding;
    update public.opname_counts set selisih = v_diff where session_id = p_session_id and item_id = r.item_id;
    if v_diff <> 0 then
      insert into public.stock_movements (item_id, location_id, tipe, qty, catatan, user_id, opname_session_id)
      values (r.item_id, s.location_id, 'opname', v_diff, v_catatan, auth.uid(), p_session_id);
      v_changed := v_changed + 1;
    end if;
  end loop;

  update public.opname_sessions
  set status = 'saved', saved_by = auth.uid(), saved_at = now(), catatan = v_catatan
  where id = p_session_id;
  return jsonb_build_object('counted', v_counted, 'changed', v_changed, 'skipped', v_skipped);
end $$;

create function public.opname_discard(p_session_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s public.opname_sessions := app.draft_for_update(p_session_id, false);
  me public.profiles := app.current_profile();
begin
  if me.role <> 'admin' and s.started_by <> me.id then raise exception 'not_allowed'; end if;
  update public.opname_sessions set status = 'discarded', discarded_by = me.id, discarded_at = now()
  where id = p_session_id;
end $$;

revoke execute on function app.draft_for_update(uuid, boolean) from public, anon;
revoke execute on function public.opname_start(text) from public, anon;
revoke execute on function public.opname_set_count(uuid, uuid, numeric, numeric) from public, anon;
revoke execute on function public.opname_save(uuid, text) from public, anon;
revoke execute on function public.opname_discard(uuid) from public, anon;
grant execute on function public.opname_start(text) to authenticated;
grant execute on function public.opname_set_count(uuid, uuid, numeric, numeric) to authenticated;
grant execute on function public.opname_save(uuid, text) to authenticated;
grant execute on function public.opname_discard(uuid) to authenticated;
