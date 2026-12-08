-- Rollback zu 20261208160208_admins_warteliste.sql
-- Vorher den Code mit der Seite /einstellungen/warteliste zurücknehmen, sonst zeigt die App dort einen Fehler.
drop function if exists public.warteliste_freischalten(uuid);
drop function if exists public.warteliste_uebersicht();
drop function if exists public.ist_admin();
drop table if exists public.admins;
