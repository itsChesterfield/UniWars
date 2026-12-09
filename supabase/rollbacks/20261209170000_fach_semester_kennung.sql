-- Rollback zu 20261209170000_fach_semester_kennung.sql
alter table public.fach drop column if exists semester_kennung;
