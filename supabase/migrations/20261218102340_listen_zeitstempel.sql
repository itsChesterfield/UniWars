-- FEA-115 (ALL-06): Podcasts und PDF-Ordner bekommen „zuletzt geändert“ wie die übrigen Hub-Listen.
-- Bestehende Zeilen starten mit ihrem Anlagedatum; danach hält der Trigger setze_geaendert_am() die Spalte aktuell.
alter table public.podcast add column geaendert_am timestamptz not null default now();
alter table public.pdf_ordner add column geaendert_am timestamptz not null default now();

update public.podcast set geaendert_am = erstellt_am;
update public.pdf_ordner set geaendert_am = erstellt_am;

create trigger podcast_geaendert_am before update on public.podcast for each row execute function public.setze_geaendert_am();
create trigger pdf_ordner_geaendert_am before update on public.pdf_ordner for each row execute function public.setze_geaendert_am();
