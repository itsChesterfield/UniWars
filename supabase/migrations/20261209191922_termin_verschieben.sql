-- FEA-163 Paket 9: Einzelnen Termin für einen Tag verschieben (andere Uhrzeit am selben Tag).
-- null heißt: Uhrzeit der Reihe. Beide Zeiten werden nur gemeinsam gesetzt.
alter table public.stundenplan_ausnahme
  add column start_zeit time null,
  add column end_zeit time null;

alter table public.stundenplan_ausnahme
  add constraint stundenplan_ausnahme_zeit_paar check ((start_zeit is null) = (end_zeit is null)),
  add constraint stundenplan_ausnahme_zeit_folge check (start_zeit is null or end_zeit > start_zeit);

-- Ein Einzeltag darf jetzt auch nur die Uhrzeit ändern.
alter table public.stundenplan_ausnahme drop constraint stundenplan_ausnahme_etwas_gesetzt;
alter table public.stundenplan_ausnahme
  add constraint stundenplan_ausnahme_etwas_gesetzt check (ort is not null or besonderheit is not null or start_zeit is not null);

comment on column public.stundenplan_ausnahme.start_zeit is 'FEA-163: verschobener Beginn an diesem Tag, null = Reihe';
comment on column public.stundenplan_ausnahme.end_zeit is 'FEA-163: verschobenes Ende an diesem Tag, null = Reihe';
