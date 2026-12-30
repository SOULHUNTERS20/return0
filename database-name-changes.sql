-- Display names can be changed only once a month.
-- Run this once in the Supabase SQL Editor, after database-usernames.sql.

begin;

-- Students can read these two columns in their own profile, but not change them.
alter table public.profiles
  add column last_display_name text,          -- kept after leaving the leaderboard, for coming back
  add column name_locked_until timestamptz;   -- empty (null) means the name can be changed now

-- People who already have a name keep it, and still have their change for this month.
update public.profiles set last_display_name = display_name;

-- Postgres runs this by itself before every change of a display name.
create function public.limit_name_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Leaving the leaderboard, or coming back with the same name, is always allowed.
  if new.display_name is null or new.display_name = old.last_display_name then
    return new;
  end if;

  -- The very first name is not a change, so it doesn't start the month.
  if old.last_display_name is not null then
    if old.name_locked_until > now() then
      raise exception 'The display name can be changed only once a month';
    end if;
    new.name_locked_until := now() + interval '1 month';
  end if;

  new.last_display_name := new.display_name;
  return new;
end;
$$;

-- Only the trigger below may use this function.
revoke execute on function public.limit_name_changes() from public, anon, authenticated;

create trigger limit_name_changes_before_update
  before update of display_name on public.profiles
  for each row execute function public.limit_name_changes();

commit;
