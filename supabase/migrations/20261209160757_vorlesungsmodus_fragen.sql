-- FEA-163 Paket 5: Pro Fach merken, ob 5 Minuten vor der Vorlesung der Vorlesungsmodus angeboten wird.
-- Neue Spalte mit Standardwert: die Live-Version liest und schreibt sie nicht und bleibt unberührt.
alter table public.fach
  add column vorlesungsmodus_fragen boolean not null default true;

comment on column public.fach.vorlesungsmodus_fragen is
  'Banner „Vorlesungsmodus starten?“ vor Vorlesungen dieses Fachs anzeigen (änderbar in den Fach-Einstellungen).';
