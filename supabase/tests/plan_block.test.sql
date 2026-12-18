-- FEA-139: Plan-Blöcke sind privat; fremde Fächer lassen sich nicht verknüpfen.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email) values
  ('98000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('98000000-0000-4000-8000-00000000000b', 'b@example.test');
insert into public.fach (id, user_id, name) values
  ('98000000-0000-4000-8000-0000000000fa', '98000000-0000-4000-8000-00000000000a', 'Mathe A'),
  ('98000000-0000-4000-8000-0000000000fb', '98000000-0000-4000-8000-00000000000b', 'Mathe B');
insert into public.plan_block (id, user_id, datum, von, bis, titel, fach_id) values
  ('98000000-0000-4000-8000-0000000000aa', '98000000-0000-4000-8000-00000000000a', '2026-12-21', '10:00', '11:00', 'Übungsblatt', '98000000-0000-4000-8000-0000000000fa');

-- Regeln der Tabelle
select throws_ok($$insert into public.plan_block (user_id, datum, von, bis, titel) values ('98000000-0000-4000-8000-00000000000a', '2026-12-21', '11:00', '10:00', 'Rückwärts')$$,
  '23514', null, 'Ende vor Beginn wird abgelehnt');
select throws_ok($$insert into public.plan_block (user_id, datum, von, bis, titel) values ('98000000-0000-4000-8000-00000000000a', '2026-12-21', '10:00', '11:00', '   ')$$,
  '23514', null, 'Leerer Titel wird abgelehnt');
select throws_ok($$insert into public.plan_block (user_id, datum, von, bis, titel, aufgabe_typ) values ('98000000-0000-4000-8000-00000000000a', '2026-12-21', '10:00', '11:00', 'X', 'todo')$$,
  '23514', null, 'Aufgabentyp nur zusammen mit Aufgabe');

-- Gäste
set local role anon;
select is_empty('select id from public.plan_block', 'Gäste lesen keine Plan-Blöcke');

-- Nutzer B
set local role authenticated;
select set_config('request.jwt.claim.sub', '98000000-0000-4000-8000-00000000000b', true);
select is_empty('select id from public.plan_block', 'B liest die Blöcke von A nicht');
select is_empty($$update public.plan_block set titel = 'x' where id = '98000000-0000-4000-8000-0000000000aa' returning id$$, 'B ändert den Block von A nicht');
select is_empty($$delete from public.plan_block where id = '98000000-0000-4000-8000-0000000000aa' returning id$$, 'B löscht den Block von A nicht');
select throws_ok($$insert into public.plan_block (user_id, datum, von, bis, titel) values ('98000000-0000-4000-8000-00000000000a', '2026-12-21', '10:00', '11:00', 'Fremd')$$,
  '42501', null, 'B legt keinen Block mit der user_id von A an');
select throws_ok($$insert into public.plan_block (user_id, datum, von, bis, titel, fach_id) values ('98000000-0000-4000-8000-00000000000b', '2026-12-21', '10:00', '11:00', 'X', '98000000-0000-4000-8000-0000000000fa')$$,
  '42501', null, 'B verknüpft kein Fach von A');
select lives_ok($$insert into public.plan_block (id, user_id, datum, von, bis, titel, fach_id) values ('98000000-0000-4000-8000-0000000000ab', '98000000-0000-4000-8000-00000000000b', '2026-12-21', '14:00', '15:30', 'Lernen', '98000000-0000-4000-8000-0000000000fb')$$,
  'B legt einen eigenen Block an');
select throws_ok($$update public.plan_block set user_id = '98000000-0000-4000-8000-00000000000a' where id = '98000000-0000-4000-8000-0000000000ab'$$,
  '42501', null, 'B schiebt den eigenen Block nicht zu A');
select results_eq('select id from public.plan_block', $$values ('98000000-0000-4000-8000-0000000000ab'::uuid)$$, 'B sieht nur den eigenen Block');

-- Fach gelöscht: Block bleibt ohne Fach
reset role;
delete from public.fach where id = '98000000-0000-4000-8000-0000000000fa';
select is((select fach_id from public.plan_block where id = '98000000-0000-4000-8000-0000000000aa'), null::uuid, 'Fach gelöscht, Block bleibt ohne Fach');

select * from finish();
rollback;
