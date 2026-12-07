-- Passwords change only through admin_set_password (FR-006, Constitution II). GoTrue lets any
-- signed-in user change their own password, so a trigger refuses every password update that
-- does not carry the flag admin_set_password sets for its own transaction.

create function app.guard_password_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.encrypted_password is distinct from old.encrypted_password
     and coalesce(current_setting('app.password_change', true), '') <> 'admin' then
    raise exception 'password_change_not_allowed';
  end if;
  return new;
end $$;

create trigger guard_password_change before update of encrypted_password on auth.users
for each row execute function app.guard_password_change();

-- Replaces admin_record_password_change: change, revocation and audit in one transaction.
-- shortcut: the plaintext password reaches Postgres as an RPC argument (PostgREST does not log
-- it by default); move to a GoTrue admin call with an allow-flag if statement logging is enabled.
create function public.admin_set_password(p_id uuid, p_password text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_admin() then raise exception 'not_admin'; end if;
  if length(p_password) < 8 then raise exception 'weak_password'; end if;
  perform set_config('app.password_change', 'admin', true);
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
    updated_at = now()
  where id = p_id;
  if not found then raise exception 'not_found'; end if;
  update public.profiles set sessions_revoked_at = now() where id = p_id;
  delete from auth.sessions where user_id = p_id;
  insert into public.user_changes (user_id, changed_by, change) values (p_id, auth.uid(), 'password');
end $$;

revoke execute on function public.admin_set_password(uuid, text) from public, anon;
grant execute on function public.admin_set_password(uuid, text) to authenticated;
drop function public.admin_record_password_change(uuid);

-- Same as 20261208000002 plus the self_deactivate check (spec Edge Cases).
create or replace function public.admin_update_profile(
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
  if p_id = auth.uid() and old.active and not p_active then raise exception 'self_deactivate'; end if;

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
