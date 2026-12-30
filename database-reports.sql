-- Lets logged-in students report a problem with a question, and the admin read the reports.
-- Run this once in the Supabase SQL Editor, after database-analytics.sql.

begin;

create table public.reports (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  question_id text not null references public.questions (id) on delete cascade,
  message text not null check (length(message) between 5 and 1000),
  created_at timestamptz not null default now()
);

-- Nobody can use the table directly. The three functions below are the only way in.
alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;

-- ---------- For students ----------

create function public.send_report(for_question text, problem text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Log in first' using errcode = '42501';
  end if;

  -- This makes a person's reports wait for each other, so the limit can't be skipped
  -- by sending many at the same moment.
  perform 1 from public.profiles where id = auth.uid() for update;
  if (select count(*) from public.reports
      where user_id = auth.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'Too many reports today' using errcode = 'P0001';
  end if;

  insert into public.reports (user_id, question_id, message)
  values (auth.uid(), for_question, trim(problem));
end;
$$;

-- ---------- For the admin ----------

create function public.admin_get_reports()
returns table (id bigint, question_id text, message text, created_at timestamptz, username text, display_name text)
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
    select r.id, r.question_id, r.message, r.created_at, p.username, p.display_name
    from public.reports r
    join public.profiles p on p.id = r.user_id
    order by r.created_at desc, r.id desc
    limit 100;
end;
$$;

create function public.admin_delete_report(report_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the admin can do this' using errcode = '42501';
  end if;

  delete from public.reports where id = report_id;
end;
$$;

revoke execute on function public.send_report(text, text) from public, anon;
revoke execute on function public.admin_get_reports() from public, anon;
revoke execute on function public.admin_delete_report(bigint) from public, anon;
grant execute on function public.send_report(text, text) to authenticated;
grant execute on function public.admin_get_reports() to authenticated;
grant execute on function public.admin_delete_report(bigint) to authenticated;

commit;
