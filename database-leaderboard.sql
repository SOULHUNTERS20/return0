-- Phase 3: display names and the leaderboard.
-- Run this once in the Supabase SQL Editor, after database.sql.

begin;

-- ---------- Display names ----------

-- 3 to 20 characters: English letters, numbers, _ and single spaces.
-- This also stops people from using an email address as their name.
alter table public.profiles add constraint display_name_is_ok check (
  length(display_name) between 3 and 20
  and display_name ~ '^[A-Za-z0-9_]+( [A-Za-z0-9_]+)*$'
);

-- Two people can't have the same name, even with different capital letters.
create unique index display_name_is_unique on public.profiles (lower(display_name));

-- People can change only the name, and only their own.
-- An empty name (null) means "not on the leaderboard".
grant update (display_name) on public.profiles to authenticated;

create policy "People can change their own profile"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------- The leaderboard ----------

-- Students can't read each other's submissions, so they can't count them.
-- This function counts for them. "security definer" lets it see every row,
-- so it must only give back names and numbers: never emails, ids or code.
--
-- A week starts on Monday, in Indian time.
create function public.get_leaderboard()
returns table (display_name text, this_week int, last_week int, total int, streak int, is_me boolean)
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
  -- People without a display name are left out.
  solved as (
    select s.user_id, date_trunc('week', s.solved_at at time zone 'Asia/Kolkata')::date as monday
    from public.submissions s
    join public.profiles p on p.id = s.user_id
    where p.display_name is not null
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
    p.id = (select auth.uid())
  from solved
  join public.profiles p on p.id = solved.user_id
  cross join this_monday t
  left join streaks on streaks.user_id = solved.user_id
  group by p.id, p.display_name;
$$;

-- Only people who are logged in can see the leaderboard.
revoke execute on function public.get_leaderboard() from public, anon;
grant execute on function public.get_leaderboard() to authenticated;

commit;
