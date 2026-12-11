-- Rollback zu 20261211093910_note_deadline
drop policy if exists "Note nur an eigener Abgabe anlegen" on public.note;
drop policy if exists "Note nur an eigene Abgabe haengen" on public.note;
drop index if exists public.note_deadline_eindeutig;
alter table public.note drop column deadline_id;
