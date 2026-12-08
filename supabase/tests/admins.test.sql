begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values
  ('93000000-0000-4000-8000-000000000001', 'admin@example.test'),
  ('93000000-0000-4000-8000-000000000002', 'kunde@example.test');
insert into public.admins (user_id) values ('93000000-0000-4000-8000-000000000001');
insert into public.warteliste (id, email, quelle, einwilligung_am) values
  ('93000000-0000-4000-8000-0000000000a1', 'wartet@example.test', 'landing', now());

-- Gäste (Publishable Key ohne Sitzung)
set local role anon;
select throws_ok('select * from public.admins', '42501', null, 'Gäste lesen admins nicht');
select throws_ok('select public.ist_admin()', '42501', null, 'Gäste rufen ist_admin nicht auf');
select throws_ok('select * from public.warteliste_uebersicht()', '42501', null, 'Gäste sehen die Warteliste nicht');
select throws_ok($$select public.warteliste_freischalten('93000000-0000-4000-8000-0000000000a1')$$, '42501', null, 'Gäste schalten nicht frei');

-- Normales Konto
set local role authenticated;
select set_config('request.jwt.claim.sub', '93000000-0000-4000-8000-000000000002', true);
select throws_ok('select * from public.admins', '42501', null, 'Konten lesen admins nicht');
select throws_ok($$insert into public.admins (user_id) values ('93000000-0000-4000-8000-000000000002')$$, '42501', null, 'Konten machen sich nicht selbst zum Admin');
select is(public.ist_admin(), false, 'Normales Konto ist kein Admin');
select throws_ok('select * from public.warteliste_uebersicht()', '42501', null, 'Normales Konto sieht die Warteliste nicht');
select throws_ok($$select public.warteliste_freischalten('93000000-0000-4000-8000-0000000000a1')$$, '42501', null, 'Normales Konto schaltet nicht frei');

-- Admin
select set_config('request.jwt.claim.sub', '93000000-0000-4000-8000-000000000001', true);
select is(public.ist_admin(), true, 'Admin wird erkannt');
select lives_ok($$select public.warteliste_freischalten('93000000-0000-4000-8000-0000000000a1')$$, 'Admin schaltet frei');
select is(
  (select freigeschaltet from public.warteliste_uebersicht() where email = 'wartet@example.test'),
  true,
  'Freigeschalteter Eintrag steht in der Übersicht als freigeschaltet'
);

select * from finish();
rollback;
