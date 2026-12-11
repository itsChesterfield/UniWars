-- FEA-148 Paket 1: Vorlagen für Aufgaben (z. B. „Hausarbeit“ mit Unteraufgaben).
-- Übernommen werden Titel, Art, Zeitschätzung und Unteraufgaben, nie ein Datum.
create table public.aufgabe_vorlage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  titel text not null check (char_length(btrim(titel)) between 1 and 200),
  art text not null default 'AUFGABE' check (art in ('AUFGABE', 'ABGABE', 'PRUEFUNG')),
  zeitschaetzung_min integer null check (zeitschaetzung_min is null or zeitschaetzung_min between 1 and 60000),
  unteraufgaben jsonb not null default '[]'::jsonb check (
    jsonb_typeof(unteraufgaben) = 'array'
    and jsonb_array_length(unteraufgaben) <= 50
    and not jsonb_path_exists(unteraufgaben, '$[*] ? (@.type() != "string")')
    and char_length(unteraufgaben::text) <= 12000
  ),
  erstellt_am timestamptz not null default now()
);

create index aufgabe_vorlage_user_idx on public.aufgabe_vorlage (user_id);
create unique index aufgabe_vorlage_name_eindeutig on public.aufgabe_vorlage (user_id, lower(name));

alter table public.aufgabe_vorlage enable row level security;

create policy "eigene Vorlagen lesen" on public.aufgabe_vorlage
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "eigene Vorlagen anlegen" on public.aufgabe_vorlage
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "eigene Vorlagen aendern" on public.aufgabe_vorlage
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "eigene Vorlagen loeschen" on public.aufgabe_vorlage
  for delete to authenticated using ((select auth.uid()) = user_id);

comment on table public.aufgabe_vorlage is 'FEA-148: Vorlagen für Aufgaben, unteraufgaben ist eine Liste von Titeln';
