-- Admins und Warteliste in der App: Wer in public.admins steht, sieht unter Einstellungen die Warteliste
-- und kann Einträge freischalten. Die Tabelle selbst ist von außen weder lesbar noch schreibbar;
-- Admins werden im Supabase-Dashboard eingetragen. Zugriff läuft nur über die drei Funktionen unten,
-- die jede für sich prüfen, ob der Aufrufer Admin ist.

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  erstellt_am timestamptz not null default now()
);

alter table public.admins enable row level security;
revoke all on table public.admins from anon, authenticated;

-- Ist der angemeldete Nutzer Admin? Für die Navigation und als Prüfung in den Funktionen unten.
create function public.ist_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;

revoke all on function public.ist_admin() from public, anon;
grant execute on function public.ist_admin() to authenticated;

-- Warteliste für Admins, neueste zuerst. „freigeschaltet“ heißt: Adresse steht in public.zugang.
create function public.warteliste_uebersicht()
returns table (
  id uuid,
  email text,
  quelle text,
  erstellt_am timestamptz,
  freigeschaltet boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.ist_admin() then
    raise exception 'Keine Berechtigung' using errcode = '42501';
  end if;

  return query
    select w.id, w.email::text, w.quelle, w.erstellt_am,
           exists (select 1 from public.zugang z where z.email = w.email)
    from public.warteliste w
    order by w.erstellt_am desc
    limit 2000;
end;
$$;

revoke all on function public.warteliste_uebersicht() from public, anon;
grant execute on function public.warteliste_uebersicht() to authenticated;

-- Einen Eintrag freischalten: Adresse kommt in public.zugang. Das Konto selbst entsteht erst über die Einladung.
create function public.warteliste_freischalten(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.ist_admin() then
    raise exception 'Keine Berechtigung' using errcode = '42501';
  end if;

  insert into public.zugang (email)
    select w.email from public.warteliste w where w.id = p_id
    on conflict (email) do nothing;
end;
$$;

revoke all on function public.warteliste_freischalten(uuid) from public, anon;
grant execute on function public.warteliste_freischalten(uuid) to authenticated;
