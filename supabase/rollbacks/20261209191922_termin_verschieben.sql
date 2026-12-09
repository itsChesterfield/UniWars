-- Rückbau FEA-163 Paket 9: verschobene Termine entfallen (Zeilen nur mit Uhrzeit werden gelöscht).
delete from public.stundenplan_ausnahme where ort is null and besonderheit is null;
alter table public.stundenplan_ausnahme drop constraint stundenplan_ausnahme_etwas_gesetzt;
alter table public.stundenplan_ausnahme
  add constraint stundenplan_ausnahme_etwas_gesetzt check (ort is not null or besonderheit is not null);
alter table public.stundenplan_ausnahme
  drop constraint stundenplan_ausnahme_zeit_folge,
  drop constraint stundenplan_ausnahme_zeit_paar,
  drop column end_zeit,
  drop column start_zeit;
