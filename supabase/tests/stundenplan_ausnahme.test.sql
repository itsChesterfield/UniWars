begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email) values
  ('95000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('95000000-0000-4000-8000-00000000000b', 'b@example.test');
insert into public.fach (id, user_id, name) values
  ('95000000-0000-4000-8000-0000000000fa', '95000000-0000-4000-8000-00000000000a', 'Mathe A'),
  ('95000000-0000-4000-8000-0000000000fb', '95000000-0000-4000-8000-00000000000b', 'Mathe B');
insert into public.stundenplan_eintrag (id, user_id, fach_id, tag, start_zeit, end_zeit) values
  ('95000000-0000-4000-8000-0000000000ea', '95000000-0000-4000-8000-00000000000a', '95000000-0000-4000-8000-0000000000fa', 'MO', '10:00', '11:30'),
  ('95000000-0000-4000-8000-0000000000eb', '95000000-0000-4000-8000-00000000000b', '95000000-0000-4000-8000-0000000000fb', 'MO', '10:00', '11:30');
insert into public.stundenplan_ausnahme (id, user_id, eintrag_id, datum, besonderheit) values
  ('95000000-0000-4000-8000-0000000000aa', '95000000-0000-4000-8000-00000000000a', '95000000-0000-4000-8000-0000000000ea', '2026-12-14', 'AUSFALL');

-- Standardwerte
select is(
  (select ort::text || '/' || besonderheit::text from public.stundenplan_eintrag where id = '95000000-0000-4000-8000-0000000000ea'),
  'PRAESENZ/KEINE', 'Einträge ohne Angabe sind Präsenz ohne Besonderheit');
select throws_ok(
  $$insert into public.stundenplan_ausnahme (user_id, eintrag_id, datum) values ('95000000-0000-4000-8000-00000000000a', '95000000-0000-4000-8000-0000000000ea', '2026-12-21')$$,
  '23514', null, 'Ein Einzeltag ohne Ort und ohne Besonderheit wird abgelehnt');

-- Gäste
set local role anon;
select is_empty('select id from public.stundenplan_ausnahme', 'Gäste lesen keine Einzeltage');

-- Nutzer B
set local role authenticated;
select set_config('request.jwt.claim.sub', '95000000-0000-4000-8000-00000000000b', true);
select is_empty('select id from public.stundenplan_ausnahme', 'B liest den Einzeltag von A nicht');
select is_empty(
  $$update public.stundenplan_ausnahme set besonderheit = 'GASTVORTRAG' where id = '95000000-0000-4000-8000-0000000000aa' returning id$$,
  'B ändert den Einzeltag von A nicht');
select is_empty(
  $$delete from public.stundenplan_ausnahme where id = '95000000-0000-4000-8000-0000000000aa' returning id$$,
  'B löscht den Einzeltag von A nicht');
select throws_ok(
  $$insert into public.stundenplan_ausnahme (user_id, eintrag_id, datum, ort) values ('95000000-0000-4000-8000-00000000000b', '95000000-0000-4000-8000-0000000000ea', '2026-12-21', 'ONLINE')$$,
  '42501', null, 'B legt mit eigener user_id keinen Einzeltag für den Eintrag von A an');
select throws_ok(
  $$insert into public.stundenplan_ausnahme (user_id, eintrag_id, datum, ort) values ('95000000-0000-4000-8000-00000000000a', '95000000-0000-4000-8000-0000000000ea', '2026-12-21', 'ONLINE')$$,
  '42501', null, 'B legt mit der user_id von A keinen Einzeltag an');
select lives_ok(
  $$insert into public.stundenplan_ausnahme (id, user_id, eintrag_id, datum, ort) values ('95000000-0000-4000-8000-0000000000ab', '95000000-0000-4000-8000-00000000000b', '95000000-0000-4000-8000-0000000000eb', '2026-12-14', 'ONLINE')$$,
  'B legt einen Einzeltag für den eigenen Eintrag an');
select throws_ok(
  $$update public.stundenplan_ausnahme set eintrag_id = '95000000-0000-4000-8000-0000000000ea' where id = '95000000-0000-4000-8000-0000000000ab'$$,
  '42501', null, 'B hängt den eigenen Einzeltag nicht an den Eintrag von A');
select throws_ok(
  $$update public.stundenplan_ausnahme set user_id = '95000000-0000-4000-8000-00000000000a' where id = '95000000-0000-4000-8000-0000000000ab'$$,
  '42501', null, 'B schiebt den eigenen Einzeltag nicht zu A');

-- Nutzer A sieht nur den eigenen
select set_config('request.jwt.claim.sub', '95000000-0000-4000-8000-00000000000a', true);
select results_eq('select id from public.stundenplan_ausnahme', $$values ('95000000-0000-4000-8000-0000000000aa'::uuid)$$, 'A liest nur den eigenen Einzeltag');

reset role;
select is(
  (select besonderheit::text from public.stundenplan_ausnahme where id = '95000000-0000-4000-8000-0000000000aa'),
  'AUSFALL', 'Der Einzeltag von A ist unverändert');

-- Löscht man den Eintrag, fallen seine Einzeltage mit weg
delete from public.stundenplan_eintrag where id = '95000000-0000-4000-8000-0000000000ea';
select is((select count(*) from public.stundenplan_ausnahme where eintrag_id = '95000000-0000-4000-8000-0000000000ea'), 0::bigint, 'Einzeltage verschwinden mit dem Eintrag');

select * from finish();
rollback;
