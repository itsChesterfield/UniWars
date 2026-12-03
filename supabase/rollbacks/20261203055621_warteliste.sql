-- Rollback für 20261203055621_warteliste
-- VORHER im Dashboard den Hook ausschalten (Authentication › Hooks › Customize Access Token),
-- sonst schlägt jede Anmeldung fehl, weil die Hook-Funktion fehlt.
-- Und WARTELISTE_AKTIV auf false setzen, sonst kommt ohne Claim niemand mehr in die App.
drop function if exists public.zugang_access_token_hook(jsonb);
drop function if exists public.warteliste_eintragen(text, text, text, boolean);
drop table if exists public.warteliste_versuch;
drop table if exists public.zugang;
drop table if exists public.warteliste;
-- citext bleibt installiert (harmlos, evtl. später woanders genutzt).
