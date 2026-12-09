-- Fehltage bleiben in fach.fehltage_genutzt erhalten (Summe aus Erfassung und Korrektur).
drop table if exists public.anwesenheit;

alter table public.fach
  drop column if exists fehltage_korrektur;
