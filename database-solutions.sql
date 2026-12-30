-- Model solutions that unlock after a student solves the question.
-- Run this once in the Supabase SQL Editor, after database-editor.sql.
-- The solutions themselves are not in this file, because everyone can read this repository.

begin;

create table public.solutions (
  question_id text primary key references public.questions (id),
  code text not null check (length(trim(code)) between 1 and 20000)
);

-- Take everything away first, then give back only what the site needs.
alter table public.solutions enable row level security;
revoke all on public.solutions from anon, authenticated;
grant select, insert, update on public.solutions to authenticated;

-- The lock: a student gets a solution only if they solved that question themselves,
-- and the answer has not failed a recheck.
create policy "People can read solutions of questions they solved"
  on public.solutions for select
  to authenticated
  using (
    exists (
      select 1 from public.submissions s
      where s.question_id = solutions.question_id
        and s.user_id = (select auth.uid())
        and s.check_result is distinct from 'failed'
    )
  );

create policy "The admin can read all solutions"
  on public.solutions for select
  to authenticated
  using ((select public.is_admin()));

create policy "The admin can add solutions"
  on public.solutions for insert
  to authenticated
  with check ((select public.is_admin()));

create policy "The admin can change solutions"
  on public.solutions for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

commit;
