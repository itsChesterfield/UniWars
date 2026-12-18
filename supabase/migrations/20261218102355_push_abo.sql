-- FEA-163 (Paket 3): Push-Abos je Gerät für „Erinnerung vor Vorlesungen“.
-- Ein Abo gehört genau einem Konto. Meldet sich auf demselben Browser ein anderes Konto an und schaltet ein,
-- übernimmt es den Endpunkt (Funktion push_abo_speichern), damit nie zwei Konten dieselben Nachrichten bekommen.
create table public.push_abo (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  endpoint    text not null unique check (char_length(endpoint) between 10 and 1000 and endpoint like 'https://%'),
  p256dh      text not null check (char_length(p256dh) between 10 and 200),
  auth        text not null check (char_length(auth) between 8 and 100),
  geraet      text null check (char_length(geraet) <= 100),
  erstellt_am timestamptz not null default now()
);
create index push_abo_user_idx on public.push_abo (user_id);

alter table public.push_abo enable row level security;

create policy "Eigene Push-Abos lesen" on public.push_abo
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Eigene Push-Abos anlegen" on public.push_abo
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Eigene Push-Abos löschen" on public.push_abo
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Speichert das Abo dieses Geräts für den angemeldeten Nutzer (auch wenn der Endpunkt vorher einem anderen Konto gehörte).
create or replace function public.push_abo_speichern(p_endpoint text, p_p256dh text, p_auth text, p_geraet text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  ich uuid := auth.uid();
  neu uuid;
begin
  if ich is null then
    raise exception 'nicht angemeldet' using errcode = '42501';
  end if;
  insert into public.push_abo (user_id, endpoint, p256dh, auth, geraet)
  values (ich, p_endpoint, p_p256dh, p_auth, nullif(left(coalesce(p_geraet, ''), 100), ''))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, geraet = excluded.geraet, erstellt_am = now()
  returning id into neu;
  return neu;
end;
$$;

revoke all on function public.push_abo_speichern(text, text, text, text) from public, anon;
grant execute on function public.push_abo_speichern(text, text, text, text) to authenticated;
