-- What the analytics page needs. Only the admin can use any of it.
-- Run this once in the Supabase SQL Editor, after database-admin-stats.sql.

begin;

-- ---------- The GoatCounter key ----------

-- The key lets the analytics page read the visit numbers. It is secret, so it is saved here
-- from the analytics page. Never write it in this file or anywhere else in the repository.
create table public.admin_settings (
  name text primary key check (name = 'goatcounter_key'),
  value text not null check (length(value) between 10 and 200)
);

-- Take everything away first, then give back only what the page needs.
alter table public.admin_settings enable row level security;
revoke all on public.admin_settings from anon, authenticated;
grant select, insert, update on public.admin_settings to authenticated;

create policy "Only the admin can read settings"
  on public.admin_settings for select
  to authenticated
  using ((select public.is_admin()));

create policy "Only the admin can add settings"
  on public.admin_settings for insert
  to authenticated
  with check ((select public.is_admin()));

create policy "Only the admin can change settings"
  on public.admin_settings for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ---------- Numbers for each day ----------

-- One row for each of the last days, also for days when nothing happened.
-- A day starts at midnight in Indian time. Answers that failed the recheck don't count.
create function public.admin_get_days(days int)
returns table (day date, new_people int, solved int)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if not public.is_admin() then
    raise exception 'Only the admin can do this' using errcode = '42501';
  end if;

  return query
    select d.day,
      (select count(*)::int from public.profiles p
       where (p.created_at at time zone 'Asia/Kolkata')::date = d.day),
      (select count(*)::int from public.submissions s
       where (s.solved_at at time zone 'Asia/Kolkata')::date = d.day
         and s.check_result is distinct from 'failed')
    from (select today - n as day from generate_series(0, least(days, 366) - 1) n) d
    order by d.day;
end;
$$;

-- ---------- Numbers for each question ----------

create function public.admin_get_solved(days int)
returns table (question_id text, solved int)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if not public.is_admin() then
    raise exception 'Only the admin can do this' using errcode = '42501';
  end if;

  return query
    select s.question_id, count(*)::int
    from public.submissions s
    where (s.solved_at at time zone 'Asia/Kolkata')::date > today - days
      and s.check_result is distinct from 'failed'
    group by s.question_id;
end;
$$;

revoke execute on function public.admin_get_days(int) from public, anon;
revoke execute on function public.admin_get_solved(int) from public, anon;
grant execute on function public.admin_get_days(int) to authenticated;
grant execute on function public.admin_get_solved(int) to authenticated;

commit;
