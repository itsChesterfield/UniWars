-- Stoppt die Vorlesungs-Erinnerung (FEA-163, Paket 4). pg_net bleibt installiert, falls es anderswo genutzt wird;
-- bei Bedarf von Hand: drop extension pg_net;
select cron.unschedule('vorlesung-push') where exists (select 1 from cron.job where jobname = 'vorlesung-push');
drop table if exists public.push_gesendet;
