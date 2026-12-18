-- FEA-163: Push-Abos sind privat; Übernahme eines Endpunkts nur für den angemeldeten Nutzer selbst.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email) values
  ('96000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('96000000-0000-4000-8000-00000000000b', 'b@example.test');
insert into public.push_abo (id, user_id, endpoint, p256dh, auth, geraet) values
  ('96000000-0000-4000-8000-0000000000aa', '96000000-0000-4000-8000-00000000000a', 'https://push.example.test/a', 'p256dh-schluessel-a', 'auth-a-123', 'Chrome auf Windows');

-- Gäste
set local role anon;
select is_empty('select id from public.push_abo', 'Gäste lesen keine Push-Abos');
select throws_ok($$select public.push_abo_speichern('https://push.example.test/x', 'p256dh-schluessel-x', 'auth-x-123', null)$$,
  '42501', null, 'Gäste dürfen kein Abo speichern');

-- Nutzer B
set local role authenticated;
select set_config('request.jwt.claim.sub', '96000000-0000-4000-8000-00000000000b', true);
select is_empty('select id from public.push_abo', 'B liest das Abo von A nicht');
select is_empty($$delete from public.push_abo where id = '96000000-0000-4000-8000-0000000000aa' returning id$$, 'B löscht das Abo von A nicht');
select is_empty($$update public.push_abo set geraet = 'x' where id = '96000000-0000-4000-8000-0000000000aa' returning id$$, 'B ändert das Abo von A nicht');
select throws_ok(
  $$insert into public.push_abo (user_id, endpoint, p256dh, auth) values ('96000000-0000-4000-8000-00000000000a', 'https://push.example.test/b', 'p256dh-schluessel-b', 'auth-b-123')$$,
  '42501', null, 'B legt kein Abo mit der user_id von A an');
select lives_ok(
  $$select public.push_abo_speichern('https://push.example.test/b', 'p256dh-schluessel-b', 'auth-b-123', 'Firefox auf Linux')$$,
  'B speichert ein eigenes Abo');
select results_eq('select endpoint from public.push_abo', $$values ('https://push.example.test/b')$$, 'B sieht nur das eigene Abo');

-- Derselbe Browser: B schaltet ein, wo vorher A angemeldet war
select lives_ok($$select public.push_abo_speichern('https://push.example.test/a', 'p256dh-schluessel-neu', 'auth-neu-123', null)$$, 'B übernimmt den Endpunkt dieses Geräts');
reset role;
select is((select user_id from public.push_abo where endpoint = 'https://push.example.test/a'), '96000000-0000-4000-8000-00000000000b'::uuid,
  'Der Endpunkt gehört danach nur noch B');

select * from finish();
rollback;
