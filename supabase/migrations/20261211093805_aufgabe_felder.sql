-- FEA-148 / FEA-112 Paket 1: Felder für den gemeinsamen Typ „Aufgabe“ (Variante A).
-- Art Aufgabe = todo, Art Abgabe = deadline (typ ABGABE), Art Prüfung = pruefung.
-- Alle neuen Spalten sind leer oder haben einen Standardwert, die laufende App merkt nichts davon.

-- Eigene Deadline (Puffer), Bearbeitungs- bzw. Lernzeitraum, Zeitschätzung
alter table public.todo
  add column selbst_bis timestamptz null,
  add column bearbeitung_von date null,
  add column bearbeitung_bis date null,
  add column zeitschaetzung_min integer null,
  add column wiederhol_regel text null,
  add column erledigt_am timestamptz null;

alter table public.deadline
  add column selbst_bis timestamptz null,
  add column bearbeitung_von date null,
  add column bearbeitung_bis date null,
  add column zeitschaetzung_min integer null,
  add column prioritaet public.prioritaet not null default 'MITTEL',
  add column erledigt_am timestamptz null,
  add column erstellt_am timestamptz not null default now();

alter table public.pruefung
  add column selbst_bis timestamptz null,
  add column bearbeitung_von date null,
  add column bearbeitung_bis date null,
  add column zeitschaetzung_min integer null,
  add column prioritaet public.prioritaet not null default 'MITTEL',
  add column erstellt_am timestamptz not null default now();

-- Regeln: Zeitraum in der richtigen Reihenfolge, Zeitschätzung höchstens 1000 Stunden
alter table public.todo
  add constraint todo_bearbeitung_reihenfolge check (bearbeitung_bis is null or bearbeitung_von is null or bearbeitung_bis >= bearbeitung_von),
  add constraint todo_zeitschaetzung_bereich check (zeitschaetzung_min is null or zeitschaetzung_min between 1 and 60000),
  add constraint todo_wiederhol_regel_laenge check (wiederhol_regel is null or char_length(wiederhol_regel) <= 200);

alter table public.deadline
  add constraint deadline_bearbeitung_reihenfolge check (bearbeitung_bis is null or bearbeitung_von is null or bearbeitung_bis >= bearbeitung_von),
  add constraint deadline_zeitschaetzung_bereich check (zeitschaetzung_min is null or zeitschaetzung_min between 1 and 60000);

alter table public.pruefung
  add constraint pruefung_bearbeitung_reihenfolge check (bearbeitung_bis is null or bearbeitung_von is null or bearbeitung_bis >= bearbeitung_von),
  add constraint pruefung_zeitschaetzung_bereich check (zeitschaetzung_min is null or zeitschaetzung_min between 1 and 60000);

-- erledigt_am folgt erledigt automatisch, egal welche Stelle (App, KI, Assistent) abhakt
create or replace function public.erledigt_am_setzen()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.erledigt and (tg_op = 'INSERT' or not old.erledigt) then
    new.erledigt_am := coalesce(new.erledigt_am, now());
  elsif not new.erledigt then
    new.erledigt_am := null;
  end if;
  return new;
end;
$$;

revoke execute on function public.erledigt_am_setzen() from anon, authenticated, public;

create trigger todo_erledigt_am
  before insert or update of erledigt on public.todo
  for each row execute function public.erledigt_am_setzen();

create trigger deadline_erledigt_am
  before insert or update of erledigt on public.deadline
  for each row execute function public.erledigt_am_setzen();

comment on column public.todo.selbst_bis is 'FEA-148: eigene Deadline, Abstand zur echten Deadline ist der Puffer';
comment on column public.todo.bearbeitung_von is 'FEA-148: Beginn des Bearbeitungszeitraums';
comment on column public.todo.bearbeitung_bis is 'FEA-148: Ende des Bearbeitungszeitraums';
comment on column public.todo.zeitschaetzung_min is 'FEA-148: Zeitschätzung in Minuten';
comment on column public.todo.wiederhol_regel is 'FEA-148: Wiederholung, Format legt Paket 4 fest';
comment on column public.todo.erledigt_am is 'FEA-148: Zeitpunkt des Abhakens, setzt der Trigger todo_erledigt_am';
comment on column public.deadline.selbst_bis is 'FEA-148: eigene Deadline, Abstand zur echten Deadline ist der Puffer';
comment on column public.deadline.bearbeitung_von is 'FEA-148: Beginn des Bearbeitungszeitraums';
comment on column public.deadline.bearbeitung_bis is 'FEA-148: Ende des Bearbeitungszeitraums';
comment on column public.deadline.zeitschaetzung_min is 'FEA-148: Zeitschätzung in Minuten';
comment on column public.deadline.prioritaet is 'FEA-148: Wichtigkeit wie todo.prioritaet';
comment on column public.deadline.erledigt_am is 'FEA-148: Zeitpunkt des Abhakens, setzt der Trigger deadline_erledigt_am';
comment on column public.deadline.erstellt_am is 'FEA-148: Anlegezeitpunkt, für Altdaten der Zeitpunkt dieser Migration';
comment on column public.pruefung.selbst_bis is 'FEA-148: eigene Deadline vor der Prüfung';
comment on column public.pruefung.bearbeitung_von is 'FEA-148: Beginn des Lernzeitraums';
comment on column public.pruefung.bearbeitung_bis is 'FEA-148: Ende des Lernzeitraums';
comment on column public.pruefung.zeitschaetzung_min is 'FEA-148: Zeitschätzung in Minuten';
comment on column public.pruefung.prioritaet is 'FEA-148: Wichtigkeit wie todo.prioritaet';
comment on column public.pruefung.erstellt_am is 'FEA-148: Anlegezeitpunkt, für Altdaten der Zeitpunkt dieser Migration';
