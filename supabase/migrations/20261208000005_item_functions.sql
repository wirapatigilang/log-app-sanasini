-- Admin item management. Each function checks the caller, validates, applies the change and writes
-- the audit rows in one transaction. See specs/002-item-master-par/contracts/database.md.

create function public.admin_create_item(
  p_nama text, p_kategori text, p_satuan text, p_pars jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_nama text := btrim(p_nama);
  v_kategori text := btrim(p_kategori);
  v_id uuid := gen_random_uuid();
  v_loc text;
  v_par_text text;
  v_par numeric(10, 2);
begin
  if not app.is_admin() then raise exception 'not_admin'; end if;
  if v_nama is null or char_length(v_nama) not between 1 and 80 then
    raise exception 'nama_required';
  end if;
  if v_kategori is null or char_length(v_kategori) not between 1 and 40 then
    raise exception 'kategori_required';
  end if;
  if p_satuan is null or p_satuan not in ('L', 'ml', 'kg', 'g', 'pcs', 'btl', 'pak') then
    raise exception 'invalid_satuan';
  end if;
  if p_pars is null or jsonb_typeof(p_pars) <> 'object' or p_pars = '{}'::jsonb then
    raise exception 'location_required';
  end if;

  -- Validate everything before writing, so a bad value leaves nothing behind.
  for v_loc, v_par_text in select key, value from jsonb_each_text(p_pars) order by key loop
    if not exists (select 1 from public.locations l where l.id = v_loc) then
      raise exception 'invalid_location';
    end if;
    if btrim(v_par_text) !~ '^\d+(\.\d{1,2})?$' then
      raise exception 'invalid_par';
    end if;
  end loop;

  insert into public.items (id, nama, kategori, satuan, created_by)
  values (v_id, v_nama, v_kategori, p_satuan, auth.uid());
  insert into public.item_changes (item_id, changed_by, change, new_value)
  values (v_id, auth.uid(), 'created', v_nama || '/' || v_kategori || '/' || p_satuan);

  for v_loc, v_par_text in select key, value from jsonb_each_text(p_pars) order by key loop
    v_par := btrim(v_par_text)::numeric(10, 2);
    insert into public.item_locations (item_id, location_id, par_level)
    values (v_id, v_loc, v_par);
    insert into public.item_changes (item_id, changed_by, change, location_id, new_value)
    values (v_id, auth.uid(), 'location_added', v_loc, v_par::text);
  end loop;

  return v_id;
exception when unique_violation then
  raise exception 'nama_taken';
end $$;

revoke execute on function public.admin_create_item(text, text, text, jsonb) from public, anon;
grant execute on function public.admin_create_item(text, text, text, jsonb) to authenticated;

create function public.admin_update_item(
  p_id uuid, p_nama text, p_kategori text, p_satuan text, p_pars jsonb, p_active boolean
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_nama text := btrim(p_nama);
  v_kategori text := btrim(p_kategori);
  v_old public.items;
  v_row public.item_locations;
  v_loc text;
  v_par_text text;
  v_par numeric(10, 2);
begin
  if not app.is_admin() then raise exception 'not_admin'; end if;
  if v_nama is null or char_length(v_nama) not between 1 and 80 then
    raise exception 'nama_required';
  end if;
  if v_kategori is null or char_length(v_kategori) not between 1 and 40 then
    raise exception 'kategori_required';
  end if;
  if p_satuan is null or p_satuan not in ('L', 'ml', 'kg', 'g', 'pcs', 'btl', 'pak') then
    raise exception 'invalid_satuan';
  end if;
  if p_pars is null or jsonb_typeof(p_pars) <> 'object' or p_pars = '{}'::jsonb then
    raise exception 'location_required';
  end if;

  for v_loc, v_par_text in select key, value from jsonb_each_text(p_pars) order by key loop
    if not exists (select 1 from public.locations l where l.id = v_loc) then
      raise exception 'invalid_location';
    end if;
    if btrim(v_par_text) !~ '^\d+(\.\d{1,2})?$' then
      raise exception 'invalid_par';
    end if;
  end loop;

  select * into v_old from public.items where id = p_id for update;
  if not found then raise exception 'not_found'; end if;

  -- Locations no longer in p_pars: deactivate the row, keep the last par level (FR-009).
  for v_row in
    select * from public.item_locations
    where item_id = p_id and active
      and location_id not in (select jsonb_object_keys(p_pars))
    order by location_id
  loop
    update public.item_locations set active = false
    where item_id = p_id and location_id = v_row.location_id;
    insert into public.item_changes (item_id, changed_by, change, location_id, old_value)
    values (p_id, auth.uid(), 'location_removed', v_row.location_id, v_row.par_level::text);
  end loop;

  -- Locations in p_pars: insert, reactivate or update the par level.
  for v_loc, v_par_text in select key, value from jsonb_each_text(p_pars) order by key loop
    v_par := btrim(v_par_text)::numeric(10, 2);
    select * into v_row from public.item_locations
    where item_id = p_id and location_id = v_loc for update;
    if not found then
      insert into public.item_locations (item_id, location_id, par_level)
      values (p_id, v_loc, v_par);
      insert into public.item_changes (item_id, changed_by, change, location_id, new_value)
      values (p_id, auth.uid(), 'location_added', v_loc, v_par::text);
    elsif not v_row.active then
      update public.item_locations set active = true, par_level = v_par
      where item_id = p_id and location_id = v_loc;
      insert into public.item_changes (item_id, changed_by, change, location_id, new_value)
      values (p_id, auth.uid(), 'location_added', v_loc, v_par::text);
    elsif v_row.par_level is distinct from v_par then
      update public.item_locations set par_level = v_par
      where item_id = p_id and location_id = v_loc;
      insert into public.item_changes (item_id, changed_by, change, location_id, old_value, new_value)
      values (p_id, auth.uid(), 'par_level', v_loc, v_row.par_level::text, v_par::text);
    end if;
  end loop;

  update public.items
  set nama = v_nama, kategori = v_kategori, satuan = p_satuan, active = p_active
  where id = p_id;

  insert into public.item_changes (item_id, changed_by, change, old_value, new_value)
  select p_id, auth.uid(), c.change, c.old_value, c.new_value
  from (values
    (1, 'nama', v_old.nama, v_nama),
    (2, 'kategori', v_old.kategori, v_kategori),
    (3, 'satuan', v_old.satuan, p_satuan),
    (4, 'active', v_old.active::text, p_active::text)
  ) as c (ord, change, old_value, new_value)
  where c.old_value is distinct from c.new_value
  order by c.ord;
exception when unique_violation then
  raise exception 'nama_taken';
end $$;

revoke execute on function public.admin_update_item(uuid, text, text, text, jsonb, boolean) from public, anon;
grant execute on function public.admin_update_item(uuid, text, text, text, jsonb, boolean) to authenticated;
