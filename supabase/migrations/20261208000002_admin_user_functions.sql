-- Admin user management. Each function checks the caller, applies the change and writes the
-- audit row in one transaction. See specs/001-role-location-access/contracts/database.md.

create function public.admin_create_profile(
  p_id uuid, p_nama text, p_email text, p_role text, p_location_id text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_admin() then raise exception 'not_admin'; end if;
  if p_role = 'staf' and p_location_id is null then raise exception 'location_required'; end if;
  if p_role = 'admin' and p_location_id is not null then raise exception 'location_not_allowed'; end if;

  insert into public.profiles (id, nama, email, role, location_id)
  values (p_id, btrim(p_nama), lower(p_email), p_role, p_location_id);
  insert into public.user_changes (user_id, changed_by, change, new_value)
  values (p_id, auth.uid(), 'created', p_role || '/' || coalesce(p_location_id, '-'));
exception when unique_violation then
  raise exception 'email_taken';
end $$;

-- Returns true when `active` changed, so the caller bans or unbans the auth user.
create function public.admin_update_profile(
  p_id uuid, p_nama text, p_role text, p_location_id text, p_active boolean
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  old public.profiles;
  new_location text := case when p_role = 'admin' then null else p_location_id end;
begin
  if not app.is_admin() then raise exception 'not_admin'; end if;
  if p_role = 'staf' and p_location_id is null then raise exception 'location_required'; end if;

  -- Lock active admins so two admins demoting each other cannot both pass the check.
  perform 1 from public.profiles where role = 'admin' and active for update;
  select * into old from public.profiles where id = p_id for update;
  if not found then raise exception 'not_found'; end if;

  if old.role = 'admin' and old.active and (p_role <> 'admin' or not p_active)
     and (select count(*) from public.profiles where role = 'admin' and active) = 1 then
    raise exception 'last_admin';
  end if;

  update public.profiles
  set nama = btrim(p_nama), role = p_role, location_id = new_location, active = p_active,
      sessions_revoked_at = case when old.active and not p_active then now() else sessions_revoked_at end
  where id = p_id;

  insert into public.user_changes (user_id, changed_by, change, old_value, new_value)
  select p_id, auth.uid(), c.change, c.old_value, c.new_value
  from (values
    (1, 'nama', old.nama, btrim(p_nama)),
    (2, 'role', old.role, p_role),
    (3, 'location', old.location_id, new_location),
    (4, 'active', old.active::text, p_active::text)
  ) as c (ord, change, old_value, new_value)
  where c.old_value is distinct from c.new_value
  order by c.ord;

  if old.active and not p_active then
    delete from auth.sessions where user_id = p_id;
  end if;
  return old.active is distinct from p_active;
end $$;

create function public.admin_record_password_change(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_admin() then raise exception 'not_admin'; end if;
  update public.profiles set sessions_revoked_at = now() where id = p_id;
  if not found then raise exception 'not_found'; end if;
  delete from auth.sessions where user_id = p_id;
  insert into public.user_changes (user_id, changed_by, change) values (p_id, auth.uid(), 'password');
end $$;

revoke execute on function public.admin_create_profile(uuid, text, text, text, text) from public, anon;
revoke execute on function public.admin_update_profile(uuid, text, text, text, boolean) from public, anon;
revoke execute on function public.admin_record_password_change(uuid) from public, anon;
grant execute on function public.admin_create_profile(uuid, text, text, text, text) to authenticated;
grant execute on function public.admin_update_profile(uuid, text, text, text, boolean) to authenticated;
grant execute on function public.admin_record_password_change(uuid) to authenticated;
