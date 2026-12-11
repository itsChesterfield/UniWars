-- Rückmeldung Max (11.12.): In die Inbox kommen nur Aufgaben ohne Fach oder ohne Endpunkt („Fertig bis“).
-- Der Bearbeitungszeitraum ist egal, Abgaben und Prüfungen zählen nie (wie istInInbox in src/lib/aufgabe-regeln.ts).
-- Läuft die Live-Version mit? Ja: gleiche Funktion, gleiche Signatur, nur die Zählung der Inbox ändert sich.

create or replace function public.erinnerungen_erzeugen(jetzt timestamptz default now())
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

  -- Inbox: offene Hauptaufgaben ohne Fach oder ohne Endpunkt (wie istInInbox); Bearbeitungszeitraum egal,
  -- Abgaben und Prüfungen nie
  with inbox as (
    select user_id, count(*) as zahl from (
      select t.user_id from public.todo t
      where not t.erledigt and t.parent_id is null
        and (t.fach_id is null or t.faellig_am is null)
      union all
      select d.user_id from public.deadline d
      where not d.erledigt and d.typ <> 'ABGABE' and d.todo_id is null and d.pruefung_id is null and d.parent_deadline_id is null
        and d.fach_id is null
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
