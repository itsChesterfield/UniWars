-- Fokus als Ritual (Aufgabe 14): Ziel der Runde und die Antwort darauf.
-- NUR ALS DATEI, noch nicht eingespielt (Max). Beide Spalten sind optional, die Live-Version schreibt sie nicht
-- und kommt ohne sie aus. Bis dahin hält die Work Station die Runden des Tages im Browser (lib/work-station/runden.ts).
alter table lern_session
  add column if not exists ziel text check (char_length(ziel) <= 200),
  add column if not exists ziel_ergebnis text check (ziel_ergebnis in ('ja', 'teilweise', 'nein'));
