-- Nimmt „zuletzt geändert“ bei Podcasts und PDF-Ordnern wieder heraus.
drop trigger if exists podcast_geaendert_am on public.podcast;
drop trigger if exists pdf_ordner_geaendert_am on public.pdf_ordner;
alter table public.podcast drop column if exists geaendert_am;
alter table public.pdf_ordner drop column if exists geaendert_am;
