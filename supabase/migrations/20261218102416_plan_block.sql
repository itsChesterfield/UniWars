-- FEA-139 (Paket 5): Plan-Blöcke für „Dein Tag“. Eigene Tabelle (Entscheidung 3.3), weil kalender_eintrag
-- am Google-Abgleich hängt. Plan-Blöcke gehen nicht nach Google (Entscheidung 3.6).
create table public.plan_block (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  datum        date not null,
  von          time not null,
  bis          time not null,
  titel        text not null check (char_length(btrim(titel)) between 1 and 200),
  aufgabe_typ  text null check (aufgabe_typ in ('todo', 'deadline', 'pruefung')),
  aufgabe_id   uuid null,
  fach_id      uuid null references public.fach (id) on delete set null,
  erledigt     boolean not null default false,
  erstellt_am  timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  constraint plan_block_zeit check (bis > von),
  constraint plan_block_aufgabe check ((aufgabe_typ is null) = (aufgabe_id is null))
);
create index plan_block_user_datum_idx on public.plan_block (user_id, datum);
create trigger plan_block_geaendert_am before update on public.plan_block for each row execute function public.setze_geaendert_am();

alter table public.plan_block enable row level security;

create policy "Eigene Plan-Blöcke lesen" on public.plan_block
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Eigene Plan-Blöcke anlegen" on public.plan_block
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and (fach_id is null or exists (select 1 from public.fach f where f.id = fach_id and f.user_id = (select auth.uid())))
  );
create policy "Eigene Plan-Blöcke ändern" on public.plan_block
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    user_id = (select auth.uid())
    and (fach_id is null or exists (select 1 from public.fach f where f.id = fach_id and f.user_id = (select auth.uid())))
  );
create policy "Eigene Plan-Blöcke löschen" on public.plan_block
  for delete to authenticated using ((select auth.uid()) = user_id);
