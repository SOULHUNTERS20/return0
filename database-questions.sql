-- The 5 questions about loops. Run this once, before database-editor.sql.
-- After database-editor.sql, new questions are added on the "Edit questions" page instead.

insert into public.questions (id, title) values
  ('lift-ride', 'Lift ride'),
  ('trip-money', 'Trip money'),
  ('finish-novel', 'Finish the novel'),
  ('lucky-digit', 'Lucky digit'),
  ('seat-chart', 'Seat chart')
on conflict (id) do nothing;
