-- Usernames that can never be changed, shown next to the display name.
-- Run this once in the Supabase SQL Editor, after database-solutions.sql.

begin;

-- ---------- Usernames ----------

-- 3 to 20 characters: small English letters, numbers and _. Two people can't have the same one.
alter table public.profiles
  add column username text unique
  constraint username_is_ok check (username ~ '^[a-z0-9_]{3,20}$');

-- Students have no permission to change the username column themselves.
-- This function is the only way, and it works only while the username is still empty.
create function public.choose_username(new_username text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set username = new_username
  where id = (select auth.uid()) and username is null;

  if not found then
    raise exception 'The username cannot be changed' using errcode = '42501';
  end if;
end;
$$;

revoke execute on function public.choose_username(text) from public, anon;
grant execute on function public.choose_username(text) to authenticated;

-- ---------- The leaderboard also gives back the username ----------

-- The same function as in database-admin.sql, with one more column at the end.
-- Postgres can't add a column to a function, so we delete it and make it again.
drop function public.get_leaderboard();

create function public.get_leaderboard()
returns table (display_name text, this_week int, last_week int, total int, streak int, is_me boolean, username text)
language sql
stable
security definer
set search_path = ''
as $$
  with
  -- The Monday of the current week
  this_monday as (
    select date_trunc('week', now() at time zone 'Asia/Kolkata')::date as monday
  ),
  -- Every solved question, with the Monday of the week it was solved in.
  -- People without a display name, and answers that failed the recheck, are left out.
  solved as (
    select s.user_id, date_trunc('week', s.solved_at at time zone 'Asia/Kolkata')::date as monday
    from public.submissions s
    join public.profiles p on p.id = s.user_id
    where p.display_name is not null
      and s.check_result is distinct from 'failed'
  ),
  -- Going back in time, weeks in a row are 7 days apart. Adding 7 days for the 1st,
  -- 14 for the 2nd and so on gives them all the same date, so we can group by it.
  weeks as (
    select w.user_id, w.monday,
      w.monday + 7 * (row_number() over (partition by w.user_id order by w.monday desc))::int as same_run
    from (select distinct solved.user_id, solved.monday from solved) w
  ),
  -- Only a run that reached this week or last week is still alive.
  streaks as (
    select weeks.user_id, count(*)::int as streak
    from weeks
    group by weeks.user_id, weeks.same_run
    having max(weeks.monday) >= (select monday from this_monday) - 7
  )
  select
    p.display_name,
    (count(*) filter (where solved.monday = t.monday))::int,
    (count(*) filter (where solved.monday = t.monday - 7))::int,
    count(*)::int,
    coalesce(max(streaks.streak), 0),
    p.id = (select auth.uid()),
    p.username
  from solved
  join public.profiles p on p.id = solved.user_id
  cross join this_monday t
  left join streaks on streaks.user_id = solved.user_id
  group by p.id, p.display_name, p.username;
$$;

-- Only people who are logged in can see the leaderboard.
revoke execute on function public.get_leaderboard() from public, anon;
grant execute on function public.get_leaderboard() to authenticated;

commit;
