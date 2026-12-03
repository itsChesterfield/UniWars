-- Warteliste statt offener Registrierung (Branch feature/warteliste)
--
-- Alle drei Tabellen haben RLS und KEINE Policy für anon oder authenticated: über den
-- öffentlichen Schlüssel liest und schreibt niemand. Eingetragen wird nur über
-- public.warteliste_eintragen (Ausführen nur mit dem Service-Key, aus der Server Action).
-- Den Claim „zugang“ setzt der Custom Access Token Hook public.zugang_access_token_hook;
-- er läuft als supabase_auth_admin und bekommt dafür genau ein Leserecht auf public.zugang.

create extension if not exists citext with schema extensions;

create table public.warteliste (
  id              uuid primary key default gen_random_uuid(),
  email           extensions.citext not null unique
                    check (char_length(email::text) between 3 and 254),
  quelle          text not null check (quelle in ('landing', 'warteliste-seite')),
  status          text not null default 'wartend'
                    check (status in ('wartend', 'bestaetigt', 'eingeladen')),
  einwilligung_am timestamptz not null,
  bestaetigt_am   timestamptz,
  erstellt_am     timestamptz not null default now()
);

create table public.zugang (
  email       extensions.citext primary key
                check (char_length(email::text) between 3 and 254),
  erstellt_am timestamptz not null default now()
);

-- Spam-Bremse: nur der gesalzene SHA-256 der IP (gerechnet in der App), nie die IP selbst.
-- Einträge älter als eine Stunde löscht die Funktion bei jedem Aufruf.
create table public.warteliste_versuch (
  id          bigint generated always as identity primary key,
  ip_hash     text not null check (ip_hash ~ '^[0-9a-f]{64}$'),
  erstellt_am timestamptz not null default now()
);
create index warteliste_versuch_ip_zeit on public.warteliste_versuch (ip_hash, erstellt_am);

alter table public.warteliste enable row level security;
alter table public.zugang enable row level security;
alter table public.warteliste_versuch enable row level security;

-- Auch die Tabellenrechte entziehen (Supabase vergibt sie standardmäßig), nicht nur RLS.
revoke all on table public.warteliste, public.zugang, public.warteliste_versuch from anon, authenticated;

-- Eintragen: idempotent, gibt nie zurück, ob die Adresse schon da war oder das Limit gegriffen hat.
create or replace function public.warteliste_eintragen(
  p_email text,
  p_quelle text,
  p_ip_hash text,
  p_einwilligung boolean
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if p_einwilligung is not true
     or char_length(v_email) not between 3 and 254
     or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
     or p_quelle is null or p_quelle not in ('landing', 'warteliste-seite')
     or p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    return;
  end if;

  -- Gleichzeitige Anfragen derselben IP nacheinander zählen
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(p_ip_hash));

  delete from public.warteliste_versuch where erstellt_am < now() - interval '1 hour';

  if (select count(*) from public.warteliste_versuch where ip_hash = p_ip_hash) >= 5 then
    return;
  end if;

  insert into public.warteliste_versuch (ip_hash) values (p_ip_hash);

  insert into public.warteliste (email, quelle, einwilligung_am)
  values (v_email, p_quelle, now())
  on conflict (email) do nothing;
end;
$$;

revoke all on function public.warteliste_eintragen(text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.warteliste_eintragen(text, text, text, boolean) to service_role;

-- Custom Access Token Hook: setzt den Claim „zugang“ (true/false) bei jedem neuen Token.
-- Aktivieren im Dashboard: Authentication › Hooks › Customize Access Token (JWT) Claims.
create or replace function public.zugang_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_claims jsonb := coalesce(event -> 'claims', '{}'::jsonb);
  v_zugang boolean;
begin
  select exists (
    select 1
    from auth.users u
    join public.zugang z on lower(z.email::text) = lower(u.email)
    where u.id = (event ->> 'user_id')::uuid
  ) into v_zugang;

  v_claims := jsonb_set(v_claims, '{zugang}', to_jsonb(coalesce(v_zugang, false)));
  return jsonb_set(event, '{claims}', v_claims);
end;
$$;

revoke all on function public.zugang_access_token_hook(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.zugang_access_token_hook(jsonb) to supabase_auth_admin;
grant select on table public.zugang to supabase_auth_admin;
create policy "Auth-Hook liest zugang"
  on public.zugang as permissive for select
  to supabase_auth_admin
  using (true);

-- Entscheidung Max (03.12.): Zugang haben vorerst alle Konten, die es heute schon gibt.
insert into public.zugang (email)
select lower(u.email)
from auth.users u
where u.email is not null and u.email <> ''
on conflict (email) do nothing;
