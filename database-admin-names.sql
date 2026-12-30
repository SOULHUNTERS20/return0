-- Lets the admin change anyone's username and display name.
-- Run this once in the Supabase SQL Editor, after database-name-changes.sql.

begin;

-- ---------- The list of people ----------

-- Gives back names and a count, never emails or code.
create function public.admin_get_people()
returns table (user_id uuid, username text, display_name text, solved int)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the admin can do this' using errcode = '42501';
  end if;

  return query
    select p.id, p.username, p.display_name,
      (select count(*)::int from public.submissions s
       where s.user_id = p.id and s.check_result is distinct from 'failed')
    from public.profiles p;
end;
$$;

-- ---------- Changing the names ----------

-- An empty (null) username keeps the old one.
-- An empty (null) display name takes the person off the leaderboard.
create function public.admin_change_names(for_user uuid, new_username text, new_display_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the admin can do this' using errcode = '42501';
  end if;

  update public.profiles p
  set username = coalesce(new_username, p.username),
      display_name = new_display_name
  where p.id = for_user;

  if not found then
    raise exception 'This person does not exist';
  end if;
end;
$$;

revoke execute on function public.admin_get_people() from public, anon;
revoke execute on function public.admin_change_names(uuid, text, text) from public, anon;
grant execute on function public.admin_get_people() to authenticated;
grant execute on function public.admin_change_names(uuid, text, text) to authenticated;

-- ---------- The once-a-month limit ----------

-- The same function as in database-name-changes.sql, with a new first part for the admin.
create or replace function public.limit_name_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- A student's own change runs as "authenticated". Anything else is admin_change_names
  -- above, or the Supabase dashboard. Those have no limit, but they lock the name for
  -- a month, so the student can't change it straight back.
  if current_user <> 'authenticated' then
    if new.display_name is distinct from old.display_name then
      new.last_display_name := new.display_name;
      new.name_locked_until := now() + interval '1 month';
    end if;
    return new;
  end if;

  -- Leaving the leaderboard, or coming back with the same name, is always allowed.
  if new.display_name is null or new.display_name = old.last_display_name then
    return new;
  end if;

  if old.name_locked_until > now() then
    raise exception 'The display name can be changed only once a month';
  end if;

  -- The very first name is not a change, so it doesn't start the month.
  if old.last_display_name is not null then
    new.name_locked_until := now() + interval '1 month';
  end if;

  new.last_display_name := new.display_name;
  return new;
end;
$$;

commit;
