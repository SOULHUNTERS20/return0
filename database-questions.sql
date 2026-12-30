-- Questions added after the first 10. The tests are in questions.js.
-- Run this in the Supabase SQL Editor before new questions go on the live site.
-- It is safe to run again: questions that are already there are skipped.

insert into public.questions (id, title) values
  ('lift-ride', 'Lift ride'),
  ('trip-money', 'Trip money'),
  ('finish-novel', 'Finish the novel'),
  ('lucky-digit', 'Lucky digit'),
  ('seat-chart', 'Seat chart')
on conflict (id) do nothing;
