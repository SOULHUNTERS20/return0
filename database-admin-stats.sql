-- Numbers for the admin page: how many people use the site.
-- Run this once in the Supabase SQL Editor, after database-admin-names.sql.

begin;

-- Gives back one row of counts, never names, emails or code.
-- Answers that failed the recheck don't count as solved.
create function public.admin_get_stats()
returns table (people int, new_people int, solvers int, active_people int, solved int, solved_lately int)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  week_ago timestamptz := now() - interval '7 days';
begin
  if not public.is_admin() then
    raise exception 'Only the admin can do this' using errcode = '42501';
  end if;

  return query
    select
      (select count(*)::int from public.profiles),
      (select count(*)::int from public.profiles p where p.created_at > week_ago),
      count(distinct s.user_id)::int,
      (count(distinct s.user_id) filter (where s.solved_at > week_ago))::int,
      count(*)::int,
      (count(*) filter (where s.solved_at > week_ago))::int
    from public.submissions s
    where s.check_result is distinct from 'failed';
end;
$$;

revoke execute on function public.admin_get_stats() from public, anon;
grant execute on function public.admin_get_stats() to authenticated;

commit;
