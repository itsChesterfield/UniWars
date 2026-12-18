-- Entfernt die Push-Abos (FEA-163, Paket 3).
drop function if exists public.push_abo_speichern(text, text, text, text);
drop table if exists public.push_abo;
