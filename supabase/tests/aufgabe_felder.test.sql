begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('98000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('98000000-0000-4000-8000-00000000000b', 'b@example.test');
insert into public.fach (id, user_id, name) values
  ('98000000-0000-4000-8000-0000000000fa', '98000000-0000-4000-8000-00000000000a', 'Mathe A');
insert into public.todo (id, user_id, titel, bearbeitung_von, bearbeitung_bis, zeitschaetzung_min) values
  ('98000000-0000-4000-8000-00000000001a', '98000000-0000-4000-8000-00000000000a', 'Übungsblatt', '2026-12-14', '2026-12-17', 180);
insert into public.deadline (id, user_id, fach_id, titel, faellig_am, typ, selbst_bis) values
  ('98000000-0000-4000-8000-0000000000da', '98000000-0000-4000-8000-00000000000a', '98000000-0000-4000-8000-0000000000fa', 'Hausarbeit', '2027-01-20 12:00+01', 'ABGABE', '2027-01-15 12:00+01');

-- Standardwerte
select is(
  (select prioritaet::text || '/' || (erstellt_am is not null)::text || '/' || (erledigt_am is null)::text from public.deadline where id = '98000000-0000-4000-8000-0000000000da'),
  'MITTEL/true/true', 'Neue Deadline: Wichtigkeit mittel, Anlegezeit gesetzt, nicht erledigt');

-- Regeln
select throws_ok(
  $$update public.todo set bearbeitung_bis = '2026-12-10' where id = '98000000-0000-4000-8000-00000000001a'$$,
  '23514', null, 'Zeitraum endet nicht vor seinem Beginn');
select throws_ok(
  $$update public.deadline set zeitschaetzung_min = 0 where id = '98000000-0000-4000-8000-0000000000da'$$,
  '23514', null, 'Zeitschätzung muss mindestens 1 Minute sein');
select throws_ok(
  $$update public.todo set wiederhol_regel = repeat('x', 201) where id = '98000000-0000-4000-8000-00000000001a'$$,
  '23514', null, 'Wiederholungsregel höchstens 200 Zeichen');

-- erledigt_am folgt erledigt
update public.todo set erledigt = true where id = '98000000-0000-4000-8000-00000000001a';
select isnt((select erledigt_am from public.todo where id = '98000000-0000-4000-8000-00000000001a'), null, 'Abhaken setzt erledigt_am');
update public.todo set erledigt_am = '2026-12-01 10:00+01' where id = '98000000-0000-4000-8000-00000000001a';
update public.todo set erledigt = true, titel = 'Übungsblatt 4' where id = '98000000-0000-4000-8000-00000000001a';
select is((select erledigt_am from public.todo where id = '98000000-0000-4000-8000-00000000001a'), '2026-12-01 10:00+01'::timestamptz, 'Erneutes Speichern ändert erledigt_am nicht');
update public.todo set erledigt = false where id = '98000000-0000-4000-8000-00000000001a';
select is((select erledigt_am from public.todo where id = '98000000-0000-4000-8000-00000000001a'), null, 'Wieder öffnen leert erledigt_am');
update public.deadline set erledigt = true where id = '98000000-0000-4000-8000-0000000000da';
select isnt((select erledigt_am from public.deadline where id = '98000000-0000-4000-8000-0000000000da'), null, 'Auch bei Deadlines setzt Abhaken erledigt_am');

-- Nutzer B sieht und ändert die neuen Felder von A nicht
set local role authenticated;
select set_config('request.jwt.claim.sub', '98000000-0000-4000-8000-00000000000b', true);
select is_empty('select selbst_bis from public.deadline', 'B liest die eigene Deadline von A nicht');
select is_empty(
  $$update public.todo set bearbeitung_von = '2026-12-01' where id = '98000000-0000-4000-8000-00000000001a' returning id$$,
  'B ändert den Bearbeitungszeitraum von A nicht');

reset role;
select is((select bearbeitung_von from public.todo where id = '98000000-0000-4000-8000-00000000001a'), '2026-12-14'::date, 'Der Zeitraum von A ist unverändert');

select * from finish();
rollback;
