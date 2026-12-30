-- Phase 4: checking saved answers again, to catch fake scores.
-- Run this once in the Supabase SQL Editor, after database-leaderboard.sql.
--
-- It does not make anyone an admin. That is a separate step, done by hand.

begin;

-- ---------- Who is an admin ----------

-- Nobody can read or change this table from the website, not even an admin.
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- Answers "am I an admin?" for the person asking, and nothing about anyone else.
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

-- ---------- The result of the recheck ----------

-- Empty (null) means not checked yet. Students can see their own result but not change it,
-- because they may only send question_id and code.
alter table public.submissions
  add column check_result text check (check_result in ('passed', 'failed')),
  add column checked_at timestamptz;

-- A student may remove their own failed answer, to submit a new one.
grant delete on public.submissions to authenticated;

create policy "People can remove their own failed submissions"
  on public.submissions for delete
  to authenticated
  using (user_id = (select auth.uid()) and check_result = 'failed');

-- ---------- What the admin page can do ----------

-- Both functions can see every row, so the first thing they do is check for an admin.

create function public.admin_get_submissions()
returns table (user_id uuid, display_name text, question_id text, code text, check_result text)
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
    select s.user_id, p.display_name, s.question_id, s.code, s.check_result
    from public.submissions s
    join public.profiles p on p.id = s.user_id;
end;
$$;

-- The code is sent back too. If the student submitted new code in the meantime,
-- it no longer matches, and the old result is not put on the new code.
create function public.admin_save_check(for_user uuid, for_question text, checked_code text, passed boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the admin can do this' using errcode = '42501';
  end if;

  update public.submissions s
  set check_result = case when passed then 'passed' else 'failed' end,
      checked_at = now()
  where s.user_id = for_user and s.question_id = for_question and s.code = checked_code;
end;
$$;

revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.admin_get_submissions() from public, anon;
revoke execute on function public.admin_save_check(uuid, text, text, boolean) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_get_submissions() to authenticated;
grant execute on function public.admin_save_check(uuid, text, text, boolean) to authenticated;

-- ---------- Failed answers don't count on the leaderboard ----------

-- The same function as in database-leaderboard.sql, with one more line: check_result.
create or replace function public.get_leaderboard()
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
    p.id = (select auth.uid())
  from solved
  join public.profiles p on p.id = solved.user_id
  cross join this_monday t
  left join streaks on streaks.user_id = solved.user_id
  group by p.id, p.display_name;
$$;

commit;
