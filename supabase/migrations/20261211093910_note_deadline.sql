-- FEA-148 / FEA-112 Paket 1: Noten von Abgaben, analog zu note.pruefung_id.
-- Pro Abgabe höchstens eine Note. Löscht man die Abgabe, bleibt die Note ohne Verknüpfung stehen.
alter table public.note add column deadline_id uuid null references public.deadline (id) on delete set null;
create unique index note_deadline_eindeutig on public.note (deadline_id) where deadline_id is not null;

-- Eine Note darf nur an einer eigenen Abgabe hängen. Eingeladene sehen die Abgabe zwar,
-- dürfen aber keine Note daran hängen, sonst wäre der eine Platz (eindeutiger Index) für die Besitzerin belegt.
-- Einschränkende Regeln, damit sie zusätzlich zu den bestehenden „eigene Zeilen …“-Regeln gelten.
create policy "Note nur an eigener Abgabe anlegen" on public.note
  as restrictive for insert to authenticated
  with check (deadline_id is null or exists (select 1 from public.deadline d where d.id = deadline_id and d.user_id = (select auth.uid())));

create policy "Note nur an eigene Abgabe haengen" on public.note
  as restrictive for update to authenticated
  with check (deadline_id is null or exists (select 1 from public.deadline d where d.id = deadline_id and d.user_id = (select auth.uid())));

comment on column public.note.deadline_id is 'FEA-148: Note gehört zu dieser Abgabe, leer bei normalen Noten und Prüfungsnoten';
