-- FEA-163 Paket 2: Anwesenheit pro Vorlesung und manuelle Korrektur der Fehltage.
create table public.anwesenheit (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  eintrag_id  uuid not null references public.stundenplan_eintrag (id) on delete cascade,
  datum       date not null,
  da          boolean not null,
  erstellt_am timestamptz not null default now(),
  constraint anwesenheit_einmal_pro_tag unique (eintrag_id, datum)
);

create index anwesenheit_user_idx on public.anwesenheit (user_id);

alter table public.anwesenheit enable row level security;

create policy "Eigene Anwesenheit lesen" on public.anwesenheit
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "Eigene Anwesenheit anlegen" on public.anwesenheit
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.stundenplan_eintrag e where e.id = eintrag_id and e.user_id = (select auth.uid()))
  );

create policy "Eigene Anwesenheit ändern" on public.anwesenheit
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.stundenplan_eintrag e where e.id = eintrag_id and e.user_id = (select auth.uid()))
  );

create policy "Eigene Anwesenheit löschen" on public.anwesenheit
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Manuelle Ergänzung zum erfassten Stand. Bisherige Zählerstände bleiben so erhalten.
alter table public.fach
  add column fehltage_korrektur integer not null default 0;

update public.fach set fehltage_korrektur = fehltage_genutzt;
