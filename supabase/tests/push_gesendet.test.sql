-- FEA-163: push_gesendet ist für Nutzer weder lesbar noch beschreibbar; jeder Termin wird pro Tag nur einmal erinnert.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values ('97000000-0000-4000-8000-00000000000a', 'a@example.test');
insert into public.fach (id, user_id, name) values ('97000000-0000-4000-8000-0000000000fa', '97000000-0000-4000-8000-00000000000a', 'Mathe');
insert into public.stundenplan_eintrag (id, user_id, fach_id, tag, start_zeit, end_zeit) values
  ('97000000-0000-4000-8000-0000000000ea', '97000000-0000-4000-8000-00000000000a', '97000000-0000-4000-8000-0000000000fa', 'MI', '10:00', '11:30');
insert into public.push_gesendet (eintrag_id, datum) values ('97000000-0000-4000-8000-0000000000ea', '2026-12-09');

select throws_ok($$insert into public.push_gesendet (eintrag_id, datum) values ('97000000-0000-4000-8000-0000000000ea', '2026-12-09')$$,
  '23505', null, 'Derselbe Termin am selben Tag nur einmal');
insert into public.push_gesendet (eintrag_id, datum) values ('97000000-0000-4000-8000-0000000000ea', '2026-12-09') on conflict do nothing;
select is((select count(*)::int from public.push_gesendet), 1, 'Zweiter Lauf in derselben Minute schreibt nichts');

set local role authenticated;
select set_config('request.jwt.claim.sub', '97000000-0000-4000-8000-00000000000a', true);
select throws_ok('select * from public.push_gesendet', '42501', null, 'Auch die Besitzerin des Termins liest nichts');
select throws_ok($$insert into public.push_gesendet (eintrag_id, datum) values ('97000000-0000-4000-8000-0000000000ea', '2026-12-16')$$,
  '42501', null, 'Nutzer schreiben nichts');

set local role anon;
select throws_ok('select * from public.push_gesendet', '42501', null, 'Gäste lesen nichts');

reset role;
select is((select count(*)::int from cron.job where jobname = 'vorlesung-push'), 1, 'Der Minuten-Job ist angelegt');

select * from finish();
rollback;
