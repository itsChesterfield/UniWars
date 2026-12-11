begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, email) values
  ('96000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('96000000-0000-4000-8000-00000000000b', 'b@example.test');
insert into public.aufgabe_vorlage (id, user_id, name, titel, art, zeitschaetzung_min, unteraufgaben) values
  ('96000000-0000-4000-8000-0000000000aa', '96000000-0000-4000-8000-00000000000a', 'Hausarbeit', 'Hausarbeit', 'ABGABE', 1200,
   '["Thema finden", "Literatur suchen", "Gliederung", "Schreiben", "Korrektur lesen"]');

-- Regeln der Tabelle
select is(
  (select art || '/' || jsonb_array_length(unteraufgaben)::text from public.aufgabe_vorlage where id = '96000000-0000-4000-8000-0000000000aa'),
  'ABGABE/5', 'Vorlage mit Art und fünf Unteraufgaben gespeichert');
select throws_ok(
  $$insert into public.aufgabe_vorlage (user_id, name, titel, art) values ('96000000-0000-4000-8000-00000000000a', 'Falsch', 'Falsch', 'FRIST')$$,
  '23514', null, 'Unbekannte Art wird abgelehnt');
select throws_ok(
  $$insert into public.aufgabe_vorlage (user_id, name, titel) values ('96000000-0000-4000-8000-00000000000a', repeat('x', 61), 'Titel')$$,
  '23514', null, 'Name über 60 Zeichen wird abgelehnt');
select throws_ok(
  $$insert into public.aufgabe_vorlage (user_id, name, titel, unteraufgaben) values ('96000000-0000-4000-8000-00000000000a', 'Zahl', 'Titel', '[1, 2]')$$,
  '23514', null, 'Unteraufgaben müssen Texte sein');
select throws_ok(
  $$insert into public.aufgabe_vorlage (user_id, name, titel) values ('96000000-0000-4000-8000-00000000000a', 'hausarbeit', 'Titel')$$,
  '23505', null, 'Name pro Nutzer nur einmal, ohne Rücksicht auf Groß und klein');

-- Gäste
set local role anon;
select is_empty('select id from public.aufgabe_vorlage', 'Gäste lesen keine Vorlagen');

-- Nutzer B
set local role authenticated;
select set_config('request.jwt.claim.sub', '96000000-0000-4000-8000-00000000000b', true);
select is_empty('select id from public.aufgabe_vorlage', 'B liest die Vorlage von A nicht');
select is_empty(
  $$update public.aufgabe_vorlage set titel = 'Geändert' where id = '96000000-0000-4000-8000-0000000000aa' returning id$$,
  'B ändert die Vorlage von A nicht');
select is_empty(
  $$delete from public.aufgabe_vorlage where id = '96000000-0000-4000-8000-0000000000aa' returning id$$,
  'B löscht die Vorlage von A nicht');
select throws_ok(
  $$insert into public.aufgabe_vorlage (user_id, name, titel) values ('96000000-0000-4000-8000-00000000000a', 'Fremd', 'Fremd')$$,
  '42501', null, 'B legt keine Vorlage mit der user_id von A an');
select lives_ok(
  $$insert into public.aufgabe_vorlage (id, user_id, name, titel) values ('96000000-0000-4000-8000-0000000000ab', '96000000-0000-4000-8000-00000000000b', 'Hausarbeit', 'Meine')$$,
  'B legt eine eigene Vorlage an, gleicher Name wie bei A ist erlaubt');
select throws_ok(
  $$update public.aufgabe_vorlage set user_id = '96000000-0000-4000-8000-00000000000a' where id = '96000000-0000-4000-8000-0000000000ab'$$,
  '42501', null, 'B schiebt die eigene Vorlage nicht zu A');

-- Nutzer A sieht nur die eigene
select set_config('request.jwt.claim.sub', '96000000-0000-4000-8000-00000000000a', true);
select results_eq('select id from public.aufgabe_vorlage', $$values ('96000000-0000-4000-8000-0000000000aa'::uuid)$$, 'A liest nur die eigene Vorlage');

reset role;
select is(
  (select titel from public.aufgabe_vorlage where id = '96000000-0000-4000-8000-0000000000aa'),
  'Hausarbeit', 'Die Vorlage von A ist unverändert');

-- Löscht man den Nutzer, fallen seine Vorlagen mit weg
delete from auth.users where id = '96000000-0000-4000-8000-00000000000b';
select is((select count(*) from public.aufgabe_vorlage where user_id = '96000000-0000-4000-8000-00000000000b'), 0::bigint, 'Vorlagen verschwinden mit dem Nutzer');

select * from finish();
rollback;
