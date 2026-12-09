-- FEA-163 Paket 9: Einzelnen Termin auf einen anderen Tag verschieben.
-- datum bleibt der ursprüngliche Termin (Anwesenheit, Status), datum_neu ist der Tag, an dem er stattfindet.
alter table public.stundenplan_ausnahme add column datum_neu date null;

alter table public.stundenplan_ausnahme
  add constraint stundenplan_ausnahme_datum_neu_mit_zeit check (datum_neu is null or start_zeit is not null),
  add constraint stundenplan_ausnahme_datum_neu_nah check (datum_neu is null or abs(datum_neu - datum) <= 28);

comment on column public.stundenplan_ausnahme.datum_neu is 'FEA-163: Termin findet an diesem Tag statt statt an datum, null = am ursprünglichen Tag';
