-- Rollback zu 20261209160757_vorlesungsmodus_fragen.sql
alter table public.fach drop column if exists vorlesungsmodus_fragen;
