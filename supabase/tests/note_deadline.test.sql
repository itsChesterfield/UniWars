begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values
  ('97000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('97000000-0000-4000-8000-00000000000b', 'b@example.test'),
  ('97000000-0000-4000-8000-00000000000c', 'c@example.test');
insert into public.fach (id, user_id, name) values
  ('97000000-0000-4000-8000-0000000000fa', '97000000-0000-4000-8000-00000000000a', 'Mathe A'),
  ('97000000-0000-4000-8000-0000000000fb', '97000000-0000-4000-8000-00000000000b', 'Mathe B'),
  ('97000000-0000-4000-8000-0000000000fc', '97000000-0000-4000-8000-00000000000c', 'Mathe C');
insert into public.deadline (id, user_id, fach_id, titel, faellig_am, typ) values
  ('97000000-0000-4000-8000-0000000000da', '97000000-0000-4000-8000-00000000000a', '97000000-0000-4000-8000-0000000000fa', 'Hausarbeit A', '2027-01-20 12:00+01', 'ABGABE'),
  ('97000000-0000-4000-8000-0000000000db', '97000000-0000-4000-8000-00000000000b', '97000000-0000-4000-8000-0000000000fb', 'Hausarbeit B', '2027-01-20 12:00+01', 'ABGABE');
insert into public.note (id, user_id, fach_id, titel, gewicht, deadline_id) values
  ('97000000-0000-4000-8000-00000000002a', '97000000-0000-4000-8000-00000000000a', '97000000-0000-4000-8000-0000000000fa', 'Hausarbeit A', 40, '97000000-0000-4000-8000-0000000000da');
-- C ist zur Abgabe von A eingeladen und hat angenommen
insert into public.einladung (ziel_typ, ziel_id, von_user_id, an_user_id, status, ziel_titel) values
  ('deadline', '97000000-0000-4000-8000-0000000000da', '97000000-0000-4000-8000-00000000000a', '97000000-0000-4000-8000-00000000000c', 'ANGENOMMEN', 'Hausarbeit A');

select throws_ok(
  $$insert into public.note (user_id, fach_id, titel, deadline_id) values ('97000000-0000-4000-8000-00000000000a', '97000000-0000-4000-8000-0000000000fa', 'Doppelt', '97000000-0000-4000-8000-0000000000da')$$,
  '23505', null, 'Pro Abgabe gibt es höchstens eine Note');

-- Nutzer B
set local role authenticated;
select set_config('request.jwt.claim.sub', '97000000-0000-4000-8000-00000000000b', true);
select is_empty('select id from public.note where deadline_id is not null', 'B liest die Abgabe-Note von A nicht');
select is_empty(
  $$update public.note set wert = 1.0 where id = '97000000-0000-4000-8000-00000000002a' returning id$$,
  'B ändert die Abgabe-Note von A nicht');
select is_empty(
  $$delete from public.note where id = '97000000-0000-4000-8000-00000000002a' returning id$$,
  'B löscht die Abgabe-Note von A nicht');
select throws_ok(
  $$insert into public.note (user_id, fach_id, titel, deadline_id) values ('97000000-0000-4000-8000-00000000000b', '97000000-0000-4000-8000-0000000000fb', 'Fremd', '97000000-0000-4000-8000-0000000000da')$$,
  '42501', null, 'B hängt keine eigene Note an die Abgabe von A');
select throws_ok(
  $$insert into public.note (user_id, fach_id, titel, deadline_id) values ('97000000-0000-4000-8000-00000000000a', '97000000-0000-4000-8000-0000000000fa', 'Fremd', '97000000-0000-4000-8000-0000000000db')$$,
  '42501', null, 'B legt keine Note mit der user_id von A an');
select lives_ok(
  $$insert into public.note (id, user_id, fach_id, titel, deadline_id) values ('97000000-0000-4000-8000-00000000002b', '97000000-0000-4000-8000-00000000000b', '97000000-0000-4000-8000-0000000000fb', 'Hausarbeit B', '97000000-0000-4000-8000-0000000000db')$$,
  'B legt eine Note an der eigenen Abgabe an');
select throws_ok(
  $$update public.note set deadline_id = '97000000-0000-4000-8000-0000000000da' where id = '97000000-0000-4000-8000-00000000002b'$$,
  '42501', null, 'B hängt die eigene Note nicht an die Abgabe von A um');

-- Eingeladene Person C sieht die Abgabe, hängt aber keine Note daran
select set_config('request.jwt.claim.sub', '97000000-0000-4000-8000-00000000000c', true);
select is_empty('select id from public.note', 'C liest die Note von A nicht');
select throws_ok(
  $$insert into public.note (user_id, fach_id, titel, deadline_id) values ('97000000-0000-4000-8000-00000000000c', '97000000-0000-4000-8000-0000000000fc', 'Eingeladen', '97000000-0000-4000-8000-0000000000da')$$,
  '42501', null, 'C hängt als Eingeladene keine Note an die Abgabe von A');

reset role;
select is(
  (select deadline_id from public.note where id = '97000000-0000-4000-8000-00000000002a'),
  '97000000-0000-4000-8000-0000000000da'::uuid, 'Die Note von A hängt weiter an ihrer Abgabe');

-- Löscht man die Abgabe, bleibt die Note ohne Verknüpfung stehen
delete from public.deadline where id = '97000000-0000-4000-8000-0000000000da';
select is(
  (select deadline_id::text from public.note where id = '97000000-0000-4000-8000-00000000002a'),
  null, 'Note bleibt, Verknüpfung wird geleert');

select * from finish();
rollback;
