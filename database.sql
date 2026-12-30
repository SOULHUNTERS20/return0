-- The database for return0. Run this once in the Supabase SQL Editor.
--
-- Two locks protect every table:
--   grant  = which actions a kind of visitor may try at all
--   policy = which rows they may do it to (this is Row Level Security, RLS)
-- "anon" means not logged in. "authenticated" means logged in.

begin;

-- ---------- Tables ----------

-- One row for each person who has logged in. We do not copy their email or
-- Google name here. They will choose a display name in Phase 3.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

-- The id must be the same as in questions.js. The tests stay in questions.js.
create table public.questions (
  id text primary key,
  title text not null
);

-- One row for each question a person has solved, with the code that solved it.
create table public.submissions (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  question_id text not null references public.questions (id),
  code text not null check (length(code) <= 20000),
  solved_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

-- ---------- Make a profile when someone logs in for the first time ----------

create function public.make_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

-- Only the trigger below may use this function.
revoke execute on function public.make_profile() from public, anon, authenticated;

create trigger make_profile_after_signup
  after insert on auth.users
  for each row execute function public.make_profile();

-- ---------- Lock 1: grants ----------

-- Take everything away first, then give back only what the site needs.
revoke all on public.profiles, public.questions, public.submissions from anon, authenticated;

grant select on public.questions to anon, authenticated;
grant select on public.profiles to authenticated;
grant select on public.submissions to authenticated;

-- A student sends only the question and the code. The database fills in
-- who they are and the time, so those two cannot be faked.
grant insert (question_id, code) on public.submissions to authenticated;

-- ---------- Lock 2: Row Level Security ----------

alter table public.profiles enable row level security;
alter table public.questions enable row level security;
alter table public.submissions enable row level security;

create policy "Everyone can read questions"
  on public.questions for select
  to anon, authenticated
  using (true);

create policy "People can read their own profile"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

create policy "People can read their own submissions"
  on public.submissions for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "People can add their own submissions"
  on public.submissions for insert
  to authenticated
  with check (user_id = (select auth.uid()));

-- ---------- The questions ----------

insert into public.questions (id, title) values
  ('id-card', 'ID card'),
  ('swap-seats', 'Swap seats'),
  ('form-date', 'Date on a form'),
  ('canteen-bill', 'Canteen bill'),
  ('movie-time', 'Movie time'),
  ('quiz-average', 'Quiz average'),
  ('locker-code', 'Locker code'),
  ('exam-entry', 'Exam entry'),
  ('coldest-city', 'Coldest city'),
  ('electricity-bill', 'Electricity bill');

commit;
