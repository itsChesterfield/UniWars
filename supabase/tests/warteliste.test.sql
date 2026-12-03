begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email) values
  ('94000000-0000-4000-8000-000000000001', 'frei@example.test'),
  ('94000000-0000-4000-8000-000000000002', 'fremd@example.test');
insert into public.zugang (email) values ('Frei@Example.test');

-- Gäste (Publishable Key ohne Sitzung)
set local role anon;
select throws_ok('select * from public.warteliste', '42501', null, 'Gäste lesen die Warteliste nicht');
select throws_ok('select * from public.zugang', '42501', null, 'Gäste lesen zugang nicht');
select throws_ok($$insert into public.warteliste (email, quelle, einwilligung_am) values ('x@example.test', 'landing', now())$$, '42501', null, 'Gäste schreiben nicht direkt in die Warteliste');
select throws_ok($$insert into public.zugang (email) values ('x@example.test')$$, '42501', null, 'Gäste schalten sich nicht selbst frei');
select throws_ok($$select public.warteliste_eintragen('x@example.test', 'landing', repeat('a', 64), true)$$, '42501', null, 'Gäste rufen die Eintragen-Funktion nicht direkt auf');
select throws_ok($$select public.zugang_access_token_hook('{}'::jsonb)$$, '42501', null, 'Gäste rufen den Hook nicht auf');

-- Angemeldetes Konto
set local role authenticated;
select set_config('request.jwt.claim.sub', '94000000-0000-4000-8000-000000000002', true);
select throws_ok('select * from public.zugang', '42501', null, 'Konten lesen zugang nicht');
select throws_ok($$insert into public.zugang (email) values ('fremd@example.test')$$, '42501', null, 'Konten schalten sich nicht selbst frei');
select throws_ok('select * from public.warteliste_versuch', '42501', null, 'Konten lesen die Spam-Bremse nicht');
select throws_ok($$select public.warteliste_eintragen('x@example.test', 'landing', repeat('a', 64), true)$$, '42501', null, 'Konten rufen die Eintragen-Funktion nicht direkt auf');

-- Server Action (Service-Key)
set local role service_role;
select lives_ok($$select public.warteliste_eintragen('  Neu@Example.TEST ', 'landing', repeat('b', 64), true)$$, 'Service-Key trägt ein');
select lives_ok($$select public.warteliste_eintragen('neu@example.test', 'warteliste-seite', repeat('b', 64), true)$$, 'Doppelter Eintrag wirft keinen Fehler');
select public.warteliste_eintragen('ohne@example.test', 'landing', repeat('b', 64), false);
select public.warteliste_eintragen('n' || g || '@example.test', 'landing', repeat('c', 64), true) from generate_series(1, 7) g;
reset role;
select is((select count(*) from public.warteliste where email::text = 'neu@example.test'), 1::bigint, 'Adresse steht genau einmal da, klein geschrieben');
select is((select count(*) from public.warteliste where email = 'ohne@example.test'), 0::bigint, 'Ohne Einwilligung kein Eintrag');
select is((select count(*) from public.warteliste where email like 'n_@example.test'), 5::bigint, 'Höchstens 5 Einträge pro IP und Stunde');

-- Hook
select is(
  public.zugang_access_token_hook(jsonb_build_object('user_id', '94000000-0000-4000-8000-000000000001', 'claims', '{}'::jsonb)) -> 'claims' -> 'zugang',
  'true'::jsonb, 'Freigeschaltetes Konto bekommt zugang = true (Groß-/Kleinschreibung egal)');
select is(
  public.zugang_access_token_hook(jsonb_build_object('user_id', '94000000-0000-4000-8000-000000000002', 'claims', '{}'::jsonb)) -> 'claims' -> 'zugang',
  'false'::jsonb, 'Konto ohne Freischaltung bekommt zugang = false');
select * from finish();
rollback;
