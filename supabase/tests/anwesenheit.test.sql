begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email) values
  ('96000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('96000000-0000-4000-8000-00000000000b', 'b@example.test');
insert into public.fach (id, user_id, name) values
  ('96000000-0000-4000-8000-0000000000fa', '96000000-0000-4000-8000-00000000000a', 'Mathe A'),
  ('96000000-0000-4000-8000-0000000000fb', '96000000-0000-4000-8000-00000000000b', 'Mathe B');
insert into public.stundenplan_eintrag (id, user_id, fach_id, tag, start_zeit, end_zeit) values
  ('96000000-0000-4000-8000-0000000000ea', '96000000-0000-4000-8000-00000000000a', '96000000-0000-4000-8000-0000000000fa', 'MO', '10:00', '11:30'),
  ('96000000-0000-4000-8000-0000000000eb', '96000000-0000-4000-8000-00000000000b', '96000000-0000-4000-8000-0000000000fb', 'MO', '10:00', '11:30');
insert into public.anwesenheit (id, user_id, eintrag_id, datum, da) values
  ('96000000-0000-4000-8000-0000000000aa', '96000000-0000-4000-8000-00000000000a', '96000000-0000-4000-8000-0000000000ea', '2026-12-07', false);

-- Neue Spalte am Fach
select is((select fehltage_korrektur from public.fach where id = '96000000-0000-4000-8000-0000000000fa'), 0, 'Neue Fächer haben keine Korrektur');
select throws_ok(
  $$insert into public.anwesenheit (user_id, eintrag_id, datum, da) values ('96000000-0000-4000-8000-00000000000a', '96000000-0000-4000-8000-0000000000ea', '2026-12-07', true)$$,
  '23505', null, 'Pro Termin und Tag gibt es nur eine Erfassung');

-- Gäste
set local role anon;
select is_empty('select id from public.anwesenheit', 'Gäste lesen keine Anwesenheit');

-- Nutzer B
set local role authenticated;
select set_config('request.jwt.claim.sub', '96000000-0000-4000-8000-00000000000b', true);
select is_empty('select id from public.anwesenheit', 'B liest die Anwesenheit von A nicht');
select is_empty(
  $$update public.anwesenheit set da = true where id = '96000000-0000-4000-8000-0000000000aa' returning id$$,
  'B ändert die Anwesenheit von A nicht');
select is_empty(
  $$delete from public.anwesenheit where id = '96000000-0000-4000-8000-0000000000aa' returning id$$,
  'B löscht die Anwesenheit von A nicht');
select throws_ok(
  $$insert into public.anwesenheit (user_id, eintrag_id, datum, da) values ('96000000-0000-4000-8000-00000000000b', '96000000-0000-4000-8000-0000000000ea', '2026-12-14', true)$$,
  '42501', null, 'B legt mit eigener user_id keine Anwesenheit für den Eintrag von A an');
select throws_ok(
  $$insert into public.anwesenheit (user_id, eintrag_id, datum, da) values ('96000000-0000-4000-8000-00000000000a', '96000000-0000-4000-8000-0000000000ea', '2026-12-14', true)$$,
  '42501', null, 'B legt mit der user_id von A keine Anwesenheit an');
select lives_ok(
  $$insert into public.anwesenheit (id, user_id, eintrag_id, datum, da) values ('96000000-0000-4000-8000-0000000000ab', '96000000-0000-4000-8000-00000000000b', '96000000-0000-4000-8000-0000000000eb', '2026-12-07', true)$$,
  'B erfasst die eigene Anwesenheit');
select throws_ok(
  $$update public.anwesenheit set eintrag_id = '96000000-0000-4000-8000-0000000000ea' where id = '96000000-0000-4000-8000-0000000000ab'$$,
  '42501', null, 'B hängt die eigene Erfassung nicht an den Eintrag von A');

-- Nutzer A sieht nur die eigene
select set_config('request.jwt.claim.sub', '96000000-0000-4000-8000-00000000000a', true);
select results_eq('select id from public.anwesenheit', $$values ('96000000-0000-4000-8000-0000000000aa'::uuid)$$, 'A liest nur die eigene Anwesenheit');

reset role;
select is((select da from public.anwesenheit where id = '96000000-0000-4000-8000-0000000000aa'), false, 'Die Erfassung von A ist unverändert');

-- Löscht man den Eintrag, fällt die Erfassung mit weg
delete from public.stundenplan_eintrag where id = '96000000-0000-4000-8000-0000000000ea';
select is((select count(*) from public.anwesenheit where eintrag_id = '96000000-0000-4000-8000-0000000000ea'), 0::bigint, 'Erfassungen verschwinden mit dem Eintrag');

select * from finish();
rollback;
