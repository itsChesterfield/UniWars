alter table public.quiz
  drop column if exists gestartet_am,
  drop column if exists fehler,
  drop column if exists status;
