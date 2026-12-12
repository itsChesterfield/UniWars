begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

insert into auth.users (id, email) values
  ('97000000-0000-4000-8000-00000000000a', 'inbox-a@example.test'),
  ('97000000-0000-4000-8000-00000000000b', 'inbox-b@example.test');

insert into public.todo (user_id, titel, faellig_am, bearbeitung_bis) values
  ('97000000-0000-4000-8000-00000000000a', 'Frist drei Tage vorbei', '2026-12-09 22:59+00', null),
  ('97000000-0000-4000-8000-00000000000a', 'Arbeitszeitraum abgelaufen', null, '2026-12-09'),
  ('97000000-0000-4000-8000-00000000000b', 'Endpunkt hat Vorrang', '2026-12-09 23:00+00', '2026-12-08'),
  ('97000000-0000-4000-8000-00000000000b', 'Ohne Ende', null, null);
insert into public.deadline (user_id, typ, titel, faellig_am) values
  ('97000000-0000-4000-8000-00000000000a', 'FRIST', 'Alte Frist', '2026-12-09 22:59+00'),
  ('97000000-0000-4000-8000-00000000000b', 'FRIST', 'Frist an der Tagesgrenze', '2026-12-09 23:00+00');

select public.erinnerungen_erzeugen('2026-12-11 23:15+00');
select is((select count(*)::int from public.benachrichtigung
  where user_id = '97000000-0000-4000-8000-00000000000a' and anlass like 'inbox-%'), 0, 'Leere Inbox trotz überfälliger Aufgaben');
select is((select text from public.benachrichtigung
  where user_id = '97000000-0000-4000-8000-00000000000b' and anlass = 'inbox-2026-12-12'),
  '3 Aufgaben warten in der Inbox', 'Zwei Berliner Kalendertage zählen für Aufgaben und alte Fristen');
select public.erinnerungen_erzeugen('2026-12-11 23:16+00');
select is((select count(*)::int from public.benachrichtigung
  where user_id = '97000000-0000-4000-8000-00000000000b' and anlass like 'inbox-%'), 1, 'Wiederholung erzeugt keine zweite Nachricht');

select * from finish();
rollback;
