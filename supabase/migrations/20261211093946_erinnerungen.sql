-- FEA-148 Paket 6: Erinnerungen in der App und „Nach dem Termin“.
-- Regeln wie src/lib/erinnerungen.ts (Anlass und Text gleich), Kalendertage in Europe/Berlin:
--   Abgabe und Prüfung 14, 7, 3, 1 Tag vorher und am Tag der eigenen Deadline;
--   Inbox alle 2 Tage, solange etwas drinliegt; Note fehlt 14 Tage nach dem Termin, dann wöchentlich.
-- Läuft die Live-Version mit? Ja: nur neue, leere Spalten; die alte Glocke liest text und ref_id wie bisher.

alter table public.benachrichtigung
  add column anlass text check (anlass is null or char_length(anlass) between 1 and 60),
  add column ref_typ text check (ref_typ is null or ref_typ in ('deadline', 'pruefung', 'todo'));

-- Doppelte verhindern: ein Anlass je Nutzer und Bezug (Inbox ohne Bezug)
create unique index benachrichtigung_anlass_eindeutig on public.benachrichtigung
  (user_id, coalesce(ref_id, '00000000-0000-0000-0000-000000000000'::uuid), anlass)
  where anlass is not null;

-- „Nach dem Termin“ fragt einmal pro Termin: hier steht der Termin, zu dem gefragt wurde
alter table public.deadline add column nachgefragt_fuer timestamptz;
alter table public.pruefung add column nachgefragt_fuer timestamptz;

create function public.erinnerungen_erzeugen(jetzt timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  heute date := (jetzt at time zone 'Europe/Berlin')::date;
  neu integer := 0;
  anzahl integer;
begin
  with gross as (
    select d.user_id, d.id, 'deadline'::text as ref_typ, d.titel, 'Abgabe'::text as art, d.faellig_am as termin,
           d.selbst_bis, d.erledigt,
           exists (select 1 from public.note n where n.deadline_id = d.id and n.wert is null) as note_leer
    from public.deadline d
    where d.typ = 'ABGABE' and d.todo_id is null and d.pruefung_id is null and d.parent_deadline_id is null
    union all
    select p.user_id, p.id, 'pruefung', p.titel, 'Prüfung', p.datum, p.selbst_bis, p.status <> 'ANSTEHEND',
           exists (select 1 from public.note n where n.pruefung_id = p.id and n.wert is null)
    from public.pruefung p
  ),
  mit_tagen as (
    select g.*, (g.termin at time zone 'Europe/Berlin')::date as tag,
           (g.termin at time zone 'Europe/Berlin')::date - heute as bis
    from gross g
  ),
  faellig as (
    select user_id, id, ref_typ, 'frist-' || bis || '-' || to_char(tag, 'YYYY-MM-DD') as anlass,
           case when bis = 1 then titel || ': ' || art || ' morgen' else titel || ': ' || art || ' in ' || bis || ' Tagen' end as text
    from mit_tagen
    where not erledigt and bis in (14, 7, 3, 1)
    union all
    select user_id, id, ref_typ, 'selbst-' || to_char(heute, 'YYYY-MM-DD'), titel || ': heute ist deine eigene Deadline'
    from mit_tagen
    where not erledigt and selbst_bis is not null and (selbst_bis at time zone 'Europe/Berlin')::date = heute
    union all
    select user_id, id, ref_typ, 'note-' || (-bis) || '-' || to_char(tag, 'YYYY-MM-DD'), 'Note für ' || titel || ' eintragen?'
    from mit_tagen
    where note_leer and -bis >= 14 and (-bis - 14) % 7 = 0
  )
  insert into public.benachrichtigung (user_id, text, ref_id, ref_typ, anlass, erstellt_am)
  select user_id, text, id, ref_typ, anlass, jetzt from faellig
  on conflict (user_id, coalesce(ref_id, '00000000-0000-0000-0000-000000000000'::uuid), anlass) where anlass is not null
  do nothing;
  get diagnostics anzahl = row_count;
  neu := neu + anzahl;

  -- Inbox: offene Hauptaufgaben ohne Fach oder ohne Bearbeitungszeitraum (wie istInInbox)
  with inbox as (
    select user_id, count(*) as zahl from (
      select t.user_id from public.todo t
      where not t.erledigt and t.parent_id is null
        and (t.fach_id is null or t.bearbeitung_von is null or t.bearbeitung_bis is null)
      union all
      select d.user_id from public.deadline d
      where not d.erledigt and d.todo_id is null and d.pruefung_id is null and d.parent_deadline_id is null
        and (d.fach_id is null or d.bearbeitung_von is null or d.bearbeitung_bis is null)
      union all
      select p.user_id from public.pruefung p
      where p.status = 'ANSTEHEND' and (p.bearbeitung_von is null or p.bearbeitung_bis is null)
    ) x
    group by user_id
  )
  insert into public.benachrichtigung (user_id, text, ref_id, ref_typ, anlass, erstellt_am)
  select i.user_id,
         case when i.zahl = 1 then '1 Aufgabe wartet in der Inbox' else i.zahl || ' Aufgaben warten in der Inbox' end,
         null, null, 'inbox-' || to_char(heute, 'YYYY-MM-DD'), jetzt
  from inbox i
  where not exists (
    select 1 from public.benachrichtigung b
    where b.user_id = i.user_id and b.anlass like 'inbox-%'
      and (b.erstellt_am at time zone 'Europe/Berlin')::date > heute - 2
  )
  on conflict (user_id, coalesce(ref_id, '00000000-0000-0000-0000-000000000000'::uuid), anlass) where anlass is not null
  do nothing;
  get diagnostics anzahl = row_count;
  return neu + anzahl;
end;
$$;

revoke execute on function public.erinnerungen_erzeugen(timestamptz) from public, anon, authenticated;

-- Die alte 24-h-Erinnerung bleibt für Fristen, Termine und To-dos mit Datum; Abgaben bekommen jetzt die neuen
-- Erinnerungen und fallen dort heraus, damit nichts doppelt kommt. Dazu search_path = '' wie alle neuen Funktionen.
create or replace function public.benachrichtigungen_fuer_faellige_deadlines()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.benachrichtigung (user_id, text, ref_id, ref_typ)
  select d.user_id, 'Deadline "' || d.titel || '" ist bald fällig', d.id, 'deadline'
  from public.deadline d
  where d.erledigt = false
    and d.faellig_am between now() and now() + interval '24 hours'
    and not (d.typ = 'ABGABE' and d.todo_id is null and d.pruefung_id is null and d.parent_deadline_id is null)
    and not exists (select 1 from public.benachrichtigung b where b.ref_id = d.id);
end;
$$;

revoke execute on function public.benachrichtigungen_fuer_faellige_deadlines() from public, anon, authenticated;

-- Stündlich zur Minute 7 (nicht zur vollen Stunde, da läuft schon die alte Erinnerung)
select cron.schedule('aufgaben-erinnerungen', '7 * * * *', $$select public.erinnerungen_erzeugen()$$);
