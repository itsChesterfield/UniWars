-- Quiz im Hintergrund erstellen: Status, Fehlermeldung und Startzeit.
-- Bestehende Zeilen bleiben 'fertig'. Die Live-Version kommt damit klar: sie fügt Zeilen ohne
-- diese Spalten ein (Standardwerte greifen) und liest sie nicht.
alter table public.quiz
  add column if not exists status text not null default 'fertig' check (status in ('in_bearbeitung', 'fertig', 'fehler')),
  add column if not exists fehler text,
  add column if not exists gestartet_am timestamptz;
