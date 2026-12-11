begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

-- A besitzt die Prüfung, B ist mit A im Chat, C ist mit A im Chat und zur Prüfung eingeladen
insert into auth.users (id, email) values
  ('97000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('97000000-0000-4000-8000-00000000000b', 'b@example.test'),
  ('97000000-0000-4000-8000-00000000000c', 'c@example.test');
insert into public.fach (id, user_id, name) values ('97000000-0000-4000-8000-0000000000f1', '97000000-0000-4000-8000-00000000000a', 'Analysis');
insert into public.pruefung (id, user_id, fach_id, titel, datum) values
  ('97000000-0000-4000-8000-0000000000a1', '97000000-0000-4000-8000-00000000000a', '97000000-0000-4000-8000-0000000000f1', 'Klausur Analysis', '2027-02-10 08:00+00');
insert into public.einladung (ziel_id, von_user_id, an_user_id, status, ziel_titel, ziel_typ) values
  ('97000000-0000-4000-8000-0000000000a1', '97000000-0000-4000-8000-00000000000a', '97000000-0000-4000-8000-00000000000c', 'ANGENOMMEN', 'Klausur Analysis', 'pruefung');
insert into public.chat (id, typ) values ('97000000-0000-4000-8000-0000000000c1', 'GRUPPE');
insert into public.chat_mitglied (chat_id, user_id) values
  ('97000000-0000-4000-8000-0000000000c1', '97000000-0000-4000-8000-00000000000a'),
  ('97000000-0000-4000-8000-0000000000c1', '97000000-0000-4000-8000-00000000000b'),
  ('97000000-0000-4000-8000-0000000000c1', '97000000-0000-4000-8000-00000000000c');

set local role authenticated;

-- A hängt die eigene Prüfung an
select set_config('request.jwt.claim.sub', '97000000-0000-4000-8000-00000000000a', true);
select is(
  (select anhang ->> 'typ' from public.nachricht_senden('97000000-0000-4000-8000-0000000000c1', 'Hier', 'pruefung', '97000000-0000-4000-8000-0000000000a1')),
  'pruefung', 'Besitzerin hängt die Prüfung an');
select is(
  (select anhang ->> 'titel' from public.chat_nachricht where text = 'Hier'),
  'Klausur Analysis', 'Anhang trägt den Titel aus der Datenbank');
select is(
  (select (anhang ->> 'faellig_am')::timestamptz from public.chat_nachricht where text = 'Hier'),
  '2027-02-10 08:00+00'::timestamptz, 'Anhang trägt den Prüfungstermin');

-- C ist eingeladen
select set_config('request.jwt.claim.sub', '97000000-0000-4000-8000-00000000000c', true);
select lives_ok(
  $$select public.nachricht_senden('97000000-0000-4000-8000-0000000000c1', 'Auch', 'pruefung', '97000000-0000-4000-8000-0000000000a1')$$,
  'Eingeladene hängt die Prüfung an');

-- B ist nur im Chat, nicht an der Prüfung beteiligt
select set_config('request.jwt.claim.sub', '97000000-0000-4000-8000-00000000000b', true);
select throws_ok(
  $$select public.nachricht_senden('97000000-0000-4000-8000-0000000000c1', 'Fremd', 'pruefung', '97000000-0000-4000-8000-0000000000a1')$$,
  'P0001', 'ANHANG_NICHT_GEFUNDEN', 'Fremde Prüfung lässt sich nicht anhängen');
select throws_ok(
  $$select public.nachricht_senden('97000000-0000-4000-8000-0000000000c1', 'X', 'note', '97000000-0000-4000-8000-0000000000a1')$$,
  'P0001', 'ANHANG_UNGUELTIG', 'Unbekannte Anhang-Art bleibt abgelehnt');
select lives_ok(
  $$select public.nachricht_senden('97000000-0000-4000-8000-0000000000c1', 'Nur Text')$$,
  'Nachricht ohne Anhang geht weiter');

select * from finish();
rollback;
