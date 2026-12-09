begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

-- Der Trigger legt beim Anlegen des Nutzers die Zeile in settings an
insert into auth.users (id, email) values
  ('96000000-0000-4000-8000-00000000000a', 'stimme@example.test');

select is(
  (select vorlese_stimme from public.settings where user_id = '96000000-0000-4000-8000-00000000000a'),
  null, 'Ohne Wahl ist die Stimme leer (Standard in der App: männlich)');
select lives_ok(
  $$update public.settings set vorlese_stimme = 'WEIBLICH' where user_id = '96000000-0000-4000-8000-00000000000a'$$,
  'WEIBLICH ist erlaubt');
select lives_ok(
  $$update public.settings set vorlese_stimme = 'MAENNLICH' where user_id = '96000000-0000-4000-8000-00000000000a'$$,
  'MAENNLICH ist erlaubt');
select throws_ok(
  $$update public.settings set vorlese_stimme = 'robot' where user_id = '96000000-0000-4000-8000-00000000000a'$$,
  '23514', null, 'Andere Werte werden abgelehnt');

select * from finish();
rollback;
