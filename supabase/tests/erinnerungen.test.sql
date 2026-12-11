-- FEA-148 Paket 6: Erinnerungen. Dieselben Fälle wie src/lib/erinnerungen.test.ts.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

-- Nur die Zeilen dieses Tests zählen (alles wird am Ende zurückgerollt)
delete from public.benachrichtigung; delete from public.todo; delete from public.deadline; delete from public.pruefung;

insert into auth.users (id, email) values
  ('98000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('98000000-0000-4000-8000-00000000000b', 'b@example.test');
insert into public.fach (id, user_id, name) values
  ('98000000-0000-4000-8000-0000000000fa', '98000000-0000-4000-8000-00000000000a', 'Mathe'),
  ('98000000-0000-4000-8000-0000000000fb', '98000000-0000-4000-8000-00000000000b', 'Bio');
-- A: Abgabe Mo 4.1.2027 23:59 Berlin, mit Zeitraum (nicht in der Inbox), eigene Deadline 30.12.
insert into public.deadline (id, user_id, fach_id, titel, faellig_am, typ, bearbeitung_von, bearbeitung_bis, selbst_bis) values
  ('98000000-0000-4000-8000-0000000000d1', '98000000-0000-4000-8000-00000000000a', '98000000-0000-4000-8000-0000000000fa', 'Hausarbeit',
   '2027-01-04 22:59+00', 'ABGABE', '2026-12-01', '2027-01-04', '2026-12-30 17:00+01'),
-- Unteraufgabe der Abgabe (zählt nie) und eine Frist (bleibt bei der alten Erinnerung)
  ('98000000-0000-4000-8000-0000000000d2', '98000000-0000-4000-8000-00000000000a', '98000000-0000-4000-8000-0000000000fa', 'Gliederung',
   '2026-12-28 12:00+01', 'ABGABE', '2026-12-01', '2026-12-28', null),
  ('98000000-0000-4000-8000-0000000000d3', '98000000-0000-4000-8000-00000000000a', '98000000-0000-4000-8000-0000000000fa', 'Rückmeldung',
   '2026-12-28 12:00+01', 'FRIST', '2026-12-01', '2026-12-28', null);
update public.deadline set parent_deadline_id = '98000000-0000-4000-8000-0000000000d1' where id = '98000000-0000-4000-8000-0000000000d2';
-- A: Prüfung Mo 29.3.2027 09:00 Berlin (Tag nach der Zeitumstellung), mit leerer Note
insert into public.pruefung (id, user_id, fach_id, titel, datum, bearbeitung_von, bearbeitung_bis) values
  ('98000000-0000-4000-8000-0000000000e1', '98000000-0000-4000-8000-00000000000a', '98000000-0000-4000-8000-0000000000fa', 'Klausur',
   '2027-03-29 07:00+00', '2027-03-01', '2027-03-28');
insert into public.note (user_id, fach_id, titel, gewicht, pruefung_id) values
  ('98000000-0000-4000-8000-00000000000a', '98000000-0000-4000-8000-0000000000fa', 'Klausur', 60, '98000000-0000-4000-8000-0000000000e1');
-- B: zwei Aufgaben in der Inbox
insert into public.todo (user_id, titel) values ('98000000-0000-4000-8000-00000000000b', 'Bücher'), ('98000000-0000-4000-8000-00000000000b', 'Mail');

create function pg_temp.anlaesse(u text) returns text language sql as $$
  select coalesce(string_agg(anlass, ',' order by anlass), '') from public.benachrichtigung where user_id = u::uuid and anlass is not null $$;

select is(public.erinnerungen_erzeugen('2026-12-21 07:00+00'), 2, '21.12.: Abgabe in 14 Tagen für A, Inbox für B');
select is(pg_temp.anlaesse('98000000-0000-4000-8000-00000000000a'), 'frist-14-2027-01-04', 'Nur die Hauptabgabe, keine Unteraufgabe, keine Frist');
select is((select text from public.benachrichtigung where anlass = 'frist-14-2027-01-04'), 'Hausarbeit: Abgabe in 14 Tagen', 'Text wie in der App');
select is((select ref_typ from public.benachrichtigung where anlass = 'frist-14-2027-01-04'), 'deadline', 'Bezug mit Typ');
select is((select text from public.benachrichtigung where anlass like 'inbox-%'), '2 Aufgaben warten in der Inbox', 'Inbox-Text');
select is(public.erinnerungen_erzeugen('2026-12-21 08:00+00'), 0, 'Zweiter Lauf am selben Tag legt nichts doppelt an');
select is(public.erinnerungen_erzeugen('2026-12-22 08:00+00'), 0, '22.12.: Inbox erst wieder nach 2 Tagen');
select is(public.erinnerungen_erzeugen('2026-12-23 08:00+00'), 1, '23.12.: Inbox wieder');
select is(public.erinnerungen_erzeugen('2026-12-28 22:30+00'), 2, '23:30 Berlin am 28.12.: Abgabe in 7 Tagen, Inbox von B (letzte am 23.)');
select is(public.erinnerungen_erzeugen('2026-12-30 06:00+00'), 2, '30.12.: eigene Deadline, Inbox von B (letzte am 28.)');
select is((select text from public.benachrichtigung where anlass = 'selbst-2026-12-30'), 'Hausarbeit: heute ist deine eigene Deadline', 'Text eigene Deadline');
select is(public.erinnerungen_erzeugen('2027-01-03 11:00+00'), 2, '3.1.: Abgabe morgen, Inbox von B');
select is((select text from public.benachrichtigung where anlass = 'frist-1-2027-01-04'), 'Hausarbeit: Abgabe morgen', 'Text morgen');
select is(public.erinnerungen_erzeugen('2027-03-28 21:59+00'), 2, '23:59 Berlin am 28.3. nach der Zeitumstellung: Prüfung morgen, Inbox von B');
-- Note fehlt: 14 Tage nach der Prüfung, dann wöchentlich
select is(public.erinnerungen_erzeugen('2027-04-12 09:00+00'), 2, '12.4.: Note für Klausur eintragen?, Inbox von B');
select is((select text from public.benachrichtigung where anlass = 'note-14-2027-03-29'), 'Note für Klausur eintragen?', 'Text Note');

select * from finish();
rollback;
