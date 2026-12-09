-- Rollback zu 20261209193843_termin_anderer_tag
alter table public.stundenplan_ausnahme drop column datum_neu;
