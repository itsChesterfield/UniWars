-- FEA-130: Status für Unterrichtsblöcke (Ort und Besonderheit), Einzeltage und Standard-Ort.
create type public.veranstaltung_ort as enum ('PRAESENZ', 'ONLINE');
create type public.termin_besonderheit as enum ('KEINE', 'AUSFALL', 'GASTVORTRAG');

alter table public.stundenplan_eintrag
  add column ort public.veranstaltung_ort not null default 'PRAESENZ',
  add column besonderheit public.termin_besonderheit not null default 'KEINE';

alter table public.settings
  add column standard_ort public.veranstaltung_ort not null default 'PRAESENZ';

create table public.stundenplan_ausnahme (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  eintrag_id   uuid not null references public.stundenplan_eintrag (id) on delete cascade,
  datum        date not null,
  ort          public.veranstaltung_ort null,
  besonderheit public.termin_besonderheit null,
  erstellt_am  timestamptz not null default now(),
  constraint stundenplan_ausnahme_etwas_gesetzt check (ort is not null or besonderheit is not null),
  constraint stundenplan_ausnahme_einmal_pro_tag unique (eintrag_id, datum)
);

create index stundenplan_ausnahme_user_idx on public.stundenplan_ausnahme (user_id);

alter table public.stundenplan_ausnahme enable row level security;

create policy "Eigene Ausnahmen lesen" on public.stundenplan_ausnahme
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "Eigene Ausnahmen anlegen" on public.stundenplan_ausnahme
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.stundenplan_eintrag e where e.id = eintrag_id and e.user_id = (select auth.uid()))
  );

create policy "Eigene Ausnahmen ändern" on public.stundenplan_ausnahme
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.stundenplan_eintrag e where e.id = eintrag_id and e.user_id = (select auth.uid()))
  );

create policy "Eigene Ausnahmen löschen" on public.stundenplan_ausnahme
  for delete to authenticated using ((select auth.uid()) = user_id);
