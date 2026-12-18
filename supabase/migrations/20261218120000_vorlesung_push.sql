-- FEA-163 (Paket 4): Erinnerung fünf Minuten vor einer Vorlesung.
-- Ablauf: pg_cron ruft jede Minute über pg_net die Edge Function vorlesung-push auf.
-- Adresse und Geheimnis liegen im Supabase Vault (vorher von Hand anlegen, nie in einer Migration):
--   select vault.create_secret('https://<projekt>.supabase.co/functions/v1/vorlesung-push', 'vorlesung_push_url');
--   select vault.create_secret('<zufälliger Text, gleich dem Secret PUSH_CRON_GEHEIMNIS>', 'vorlesung_push_geheimnis');
-- Fehlen die beiden Einträge, ruft der Job nichts auf.

create extension if not exists pg_net with schema extensions;

-- Welche Termine schon erinnert wurden. Der Primärschlüssel verhindert doppelte Nachrichten,
-- auch wenn zwei Läufe gleichzeitig arbeiten. Nur die Edge Function (Service-Rolle) schreibt hier.
create table public.push_gesendet (
  eintrag_id  uuid not null references public.stundenplan_eintrag (id) on delete cascade,
  datum       date not null,
  gesendet_am timestamptz not null default now(),
  primary key (eintrag_id, datum)
);

alter table public.push_gesendet enable row level security;
-- Bewusst keine Policy: Nutzer lesen und schreiben hier nichts.
revoke all on public.push_gesendet from anon, authenticated;

select cron.schedule(
  'vorlesung-push',
  '* * * * *',
  $$
  select net.http_post(
    url := u.decrypted_secret,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-geheimnis', g.decrypted_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  )
  from vault.decrypted_secrets u, vault.decrypted_secrets g
  where u.name = 'vorlesung_push_url' and g.name = 'vorlesung_push_geheimnis'
  $$
);
