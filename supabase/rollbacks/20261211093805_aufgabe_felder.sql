-- Rollback zu 20261211093805_aufgabe_felder
drop trigger if exists todo_erledigt_am on public.todo;
drop trigger if exists deadline_erledigt_am on public.deadline;
drop function if exists public.erledigt_am_setzen();

alter table public.todo
  drop column selbst_bis,
  drop column bearbeitung_von,
  drop column bearbeitung_bis,
  drop column zeitschaetzung_min,
  drop column wiederhol_regel,
  drop column erledigt_am;

alter table public.deadline
  drop column selbst_bis,
  drop column bearbeitung_von,
  drop column bearbeitung_bis,
  drop column zeitschaetzung_min,
  drop column prioritaet,
  drop column erledigt_am,
  drop column erstellt_am;

alter table public.pruefung
  drop column selbst_bis,
  drop column bearbeitung_von,
  drop column bearbeitung_bis,
  drop column zeitschaetzung_min,
  drop column prioritaet,
  drop column erstellt_am;
