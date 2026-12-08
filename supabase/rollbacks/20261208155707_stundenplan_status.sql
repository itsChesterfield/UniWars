drop table if exists public.stundenplan_ausnahme;

alter table public.stundenplan_eintrag
  drop column if exists ort,
  drop column if exists besonderheit;

alter table public.settings
  drop column if exists standard_ort;

drop type if exists public.termin_besonderheit;
drop type if exists public.veranstaltung_ort;
