-- Paket 9 (CHAT-04): Prüfungen lassen sich im Chat anhängen. Gleiche Funktion, ein Zweig mehr.
-- Signatur, Rückgabe und Rechte bleiben gleich; die Live-App sendet weiter nur datei, deadline und todo.
create or replace function public.nachricht_senden(
  p_chat_id uuid,
  p_text text,
  p_anhang_typ text default null,
  p_anhang_id uuid default null
)
returns public.chat_nachricht
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ich uuid := (select auth.uid());
  v_typ text;
  v_anhang jsonb;
  v_text text := coalesce(p_text, '');
  v_zeile public.chat_nachricht;
begin
  if v_ich is null then raise exception 'NICHT_ANGEMELDET'; end if;
  if not exists (select 1 from public.chat_mitglied m where m.chat_id = p_chat_id and m.user_id = v_ich) then
    raise exception 'KEIN_MITGLIED';
  end if;
  if char_length(v_text) > 2000 then raise exception 'ZU_LANG'; end if;

  select c.typ into v_typ from public.chat c where c.id = p_chat_id;
  if v_typ = 'DIREKT' and exists (
    select 1 from public.chat_mitglied m
    where m.chat_id = p_chat_id and m.user_id <> v_ich and public.ist_blockiert(v_ich, m.user_id)
  ) then
    raise exception 'BLOCKIERT';
  end if;

  if p_anhang_typ = 'datei' then
    select jsonb_build_object('typ', 'datei', 'id', d.id, 'titel', d.name, 'pfad', d.speicher_pfad, 'mime', d.mime_typ)
      into v_anhang
    from public.datei d where d.id = p_anhang_id and d.user_id = v_ich;
  elsif p_anhang_typ = 'deadline' then
    select jsonb_build_object('typ', 'deadline', 'id', d.id, 'titel', d.titel, 'faellig_am', d.faellig_am)
      into v_anhang
    from public.deadline d where d.id = p_anhang_id and public.ist_mitglied('deadline', d.id);
  elsif p_anhang_typ = 'todo' then
    select jsonb_build_object('typ', 'todo', 'id', t.id, 'titel', t.titel, 'faellig_am', t.faellig_am)
      into v_anhang
    from public.todo t where t.id = p_anhang_id and public.ist_mitglied('todo', t.id);
  elsif p_anhang_typ = 'pruefung' then
    -- Paket 9 (CHAT-04): Prüfungen als Anhang, wie Deadlines nur für Mitglieder
    select jsonb_build_object('typ', 'pruefung', 'id', p.id, 'titel', p.titel, 'faellig_am', p.datum)
      into v_anhang
    from public.pruefung p where p.id = p_anhang_id and public.ist_mitglied('pruefung', p.id);
  elsif p_anhang_typ is not null then
    raise exception 'ANHANG_UNGUELTIG';
  end if;
  if p_anhang_typ is not null and v_anhang is null then raise exception 'ANHANG_NICHT_GEFUNDEN'; end if;
  if btrim(v_text) = '' and v_anhang is null then raise exception 'LEER'; end if;

  insert into public.chat_nachricht (chat_id, user_id, text, anhang)
  values (p_chat_id, v_ich, v_text, v_anhang)
  returning * into v_zeile;

  update public.chat set letzte_nachricht_am = v_zeile.erstellt_am where id = p_chat_id;
  update public.chat_mitglied set zuletzt_gelesen = v_zeile.erstellt_am where chat_id = p_chat_id and user_id = v_ich;
  return v_zeile;
end;
$$;

revoke all on function public.nachricht_senden(uuid, text, text, uuid) from public, anon;
grant execute on function public.nachricht_senden(uuid, text, text, uuid) to authenticated;
