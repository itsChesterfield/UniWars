-- Transkription (Aufgabe 14): beim Aufnehmen markierte Stellen („Wichtig“), Sekunden seit Beginn der Aufnahme.
-- NUR ALS DATEI, noch nicht eingespielt (Max). Optional, die Live-Version schreibt die Spalte nicht.
-- Bis dahin liegen die Marken im Browser (lib/transkription/marken.ts, Schlüssel universe-tra-marken-<id>).
alter table transkript
  add column if not exists marken integer[] not null default '{}'
  check (cardinality(marken) <= 200);
