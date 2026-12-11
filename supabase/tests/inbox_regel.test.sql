-- Rückmeldung 11.12.: Inbox = Aufgabe ohne Fach oder ohne Endpunkt, Bearbeitungszeitraum egal, Abgaben und Prüfungen nie.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

delete from public.benachrichtigung; delete from public.todo; delete from public.deadline; delete from public.pruefung;

insert into auth.users (id, email) values
  ('99000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('99000000-0000-4000-8000-00000000000b', 'b@example.test');
insert into public.fach (id, user_id, name) values
  ('99000000-0000-4000-8000-0000000000fa', '99000000-0000-4000-8000-00000000000a', 'Mathe');

-- A: nichts davon gehört in die Inbox
insert into public.todo (user_id, fach_id, titel, faellig_am) values
  ('99000000-0000-4000-8000-00000000000a', '99000000-0000-4000-8000-0000000000fa', 'Mit Fach und Endpunkt, ohne Zeitraum', '2027-02-01 12:00+00');
insert into public.deadline (user_id, fach_id, titel, faellig_am, typ) values
  ('99000000-0000-4000-8000-00000000000a', '99000000-0000-4000-8000-0000000000fa', 'Abgabe ohne Zeitraum', '2027-02-01 12:00+00', 'ABGABE'),
  ('99000000-0000-4000-8000-00000000000a', '99000000-0000-4000-8000-0000000000fa', 'Frist mit Fach', '2027-02-01 12:00+00', 'FRIST');
insert into public.pruefung (user_id, fach_id, titel, datum) values
  ('99000000-0000-4000-8000-00000000000a', '99000000-0000-4000-8000-0000000000fa', 'Klausur ohne Lernzeitraum', '2027-02-01 08:00+00');

-- B: drei Einträge in der Inbox
insert into public.fach (id, user_id, name) values
  ('99000000-0000-4000-8000-0000000000fb', '99000000-0000-4000-8000-00000000000b', 'Bio');
insert into public.todo (user_id, fach_id, titel, faellig_am) values
  ('99000000-0000-4000-8000-00000000000b', null, 'Ohne Fach', '2027-02-01 12:00+00'),
  ('99000000-0000-4000-8000-00000000000b', '99000000-0000-4000-8000-0000000000fb', 'Ohne Endpunkt', null);
insert into public.deadline (user_id, fach_id, titel, faellig_am, typ) values
  ('99000000-0000-4000-8000-00000000000b', null, 'Frist ohne Fach', '2027-02-01 12:00+00', 'FRIST');

select is(public.erinnerungen_erzeugen('2026-12-11 09:00+00'), 1, 'Nur B bekommt eine Inbox-Erinnerung');
select is((select count(*)::int from public.benachrichtigung where user_id = '99000000-0000-4000-8000-00000000000a'), 0,
  'A: Fach und Endpunkt reichen, Abgaben und Prüfungen nie');
select is((select text from public.benachrichtigung where user_id = '99000000-0000-4000-8000-00000000000b'), '3 Aufgaben warten in der Inbox',
  'B: ohne Fach, ohne Endpunkt, Frist ohne Fach');
select is((select ref_id from public.benachrichtigung where user_id = '99000000-0000-4000-8000-00000000000b'), null::uuid, 'Inbox ohne Bezug');

select * from finish();
rollback;
