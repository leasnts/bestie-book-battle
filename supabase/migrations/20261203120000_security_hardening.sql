-- =====================================================================
-- Durcissement de la sécurité (#266), audit du 2026-12-03
--
-- Compatible avec la 2.0.0 de l'App Store, qui ne reçoit pas d'OTA :
-- aucune requête de cette version ne change de forme. Ce qui la casserait
-- (rejoindre une lecture sans passer par le code) attend la 2.0.1 :
-- voir supabase/after-2.0.1/.
-- =====================================================================

begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 1. Les données sensibles quittent la table users
--
-- Les membres d'un groupe lisent la ligne users des autres (prénom, photo).
-- Postgres ne filtre pas par colonne avec la RLS : l'email, l'identifiant
-- Apple et le jeton de notification n'ont donc rien à faire dans cette table.
-- L'email et l'identifiant Apple existent déjà dans auth.users / auth.identities ;
-- le jeton part dans private.push_tokens, illisible depuis l'app.
-- ---------------------------------------------------------------------

create table if not exists private.push_tokens (
  user_id uuid primary key references public.users (id) on delete cascade,
  token text not null,
  updated_at timestamptz not null default now()
);

insert into private.push_tokens (user_id, token)
select id, notification_token from public.users where notification_token is not null
on conflict (user_id) do update set token = excluded.token, updated_at = now();

alter table public.users drop constraint if exists users_email_key;
alter table public.users alter column email drop not null;

-- Les versions installées écrivent encore ces colonnes : on garde le jeton
-- à l'abri et on ne stocke rien d'autre.
create or replace function private.users_keep_private()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.notification_token is not null and new.notification_token <> '' then
    insert into private.push_tokens (user_id, token) values (new.id, new.notification_token)
    on conflict (user_id) do update set token = excluded.token, updated_at = now();
  end if;
  new.notification_token := null;
  new.email := null;
  new.apple_user_id := null;
  return new;
end;
$$;

drop trigger if exists users_keep_private on public.users;
create trigger users_keep_private
  before insert or update on public.users
  for each row execute function private.users_keep_private();

update public.users set email = null, apple_user_id = null, notification_token = null;

-- L'adresse de notification de ce téléphone (app ≥ 2.0.1)
create or replace function public.save_my_push_token(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.push_tokens (user_id, token)
  select (select auth.uid()), btrim(p_token)
  where (select auth.uid()) is not null and nullif(btrim(p_token), '') is not null
  on conflict (user_id) do update set token = excluded.token, updated_at = now();
$$;
revoke all on function public.save_my_push_token(text) from public, anon;
grant execute on function public.save_my_push_token(text) to authenticated;

-- Se déconnecter : ce téléphone ne reçoit plus mes notifs
create or replace function public.forget_my_push_token()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.push_tokens where user_id = (select auth.uid());
$$;
revoke all on function public.forget_my_push_token() from public, anon;
grant execute on function public.forget_my_push_token() to authenticated;

-- ---------------------------------------------------------------------
-- 2. Les codes d'invitation ne se devinent plus
--
-- Le code d'une lecture a 6 chiffres (les versions installées n'acceptent
-- que ça). Au-delà de 20 codes faux en une heure, on ne répond plus rien,
-- par compte ou, sans compte (lien d'invitation), par adresse IP.
-- ---------------------------------------------------------------------

create table if not exists private.invite_misses (
  caller text not null,
  at timestamptz not null default now()
);
create index if not exists invite_misses_caller_at on private.invite_misses (caller, at);

create or replace function private.invite_caller()
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select auth.uid())::text,
    'ip:' || coalesce(
      nullif(split_part(current_setting('request.headers', true)::json ->> 'cf-connecting-ip', ',', 1), ''),
      'inconnue'
    )
  );
$$;

create or replace function private.invite_blocked()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) >= 20 from private.invite_misses
  where caller = private.invite_caller() and at > now() - interval '1 hour';
$$;

create or replace function private.invite_missed()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.invite_misses where at < now() - interval '1 day';
  insert into private.invite_misses (caller) values (private.invite_caller());
$$;

drop function if exists public.get_challenge_by_invite_code(text);
create function public.get_challenge_by_invite_code(p_code text)
returns table (
  id uuid, invite_code text, invite_url text, book_title text, book_author text,
  total_pages integer, cover_url text, admin_id uuid, status text,
  created_at timestamptz, started_at timestamptz, target_end_date timestamptz,
  completed_at timestamptz, average_progress_percentage numeric,
  participant_count integer, updated_at timestamptz,
  admin_first_name text, admin_last_name text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.invite_blocked() then return; end if;
  return query
    select c.id, c.invite_code, c.invite_url, c.book_title, c.book_author,
      c.total_pages, c.cover_url, c.admin_id, c.status,
      c.created_at, c.started_at, c.target_end_date,
      c.completed_at, c.average_progress_percentage,
      c.participant_count, c.updated_at,
      u.first_name, u.last_name
    from public.challenges c
    left join public.users u on u.id = c.admin_id
    where c.invite_code = upper(btrim(nullif(p_code, '')))
    limit 1;
  if not found then perform private.invite_missed(); end if;
end;
$$;

drop function if exists public.get_invite_readers(text);
create function public.get_invite_readers(p_code text)
returns table (first_name text, profile_photo_url text, progress_percentage numeric)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.invite_blocked() then return; end if;
  if not exists (select 1 from public.challenges where invite_code = upper(btrim(nullif(p_code, '')))) then
    perform private.invite_missed();
    return;
  end if;
  return query
    select u.first_name, u.profile_photo_url, coalesce(up.progress_percentage, 0)
    from public.challenges c
    join public.challenge_participants p on p.challenge_id = c.id
    join public.users u on u.id = p.user_id
    left join public.user_progress up on up.challenge_id = c.id and up.user_id = p.user_id
    where c.invite_code = upper(btrim(nullif(p_code, '')))
    order by up.progress_percentage desc nulls last
    limit 8;
end;
$$;

-- Aperçu d'un club : même limite, et seulement connecté·e
create or replace function public.get_club_preview(p_code text)
returns table (id uuid, name text, photo_url text, join_mode text, member_count bigint, book_title text, cover_url text, my_status text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.invite_blocked() then return; end if;
  return query
    select c.id, c.name, c.photo_url, c.join_mode,
      (select count(*) from public.club_members m where m.club_id = c.id and m.status = 'active'),
      r.book_title, r.cover_url,
      (select m.status from public.club_members m where m.club_id = c.id and m.user_id = (select auth.uid()))
    from public.clubs c
    left join lateral (
      select ch.book_title, ch.cover_url from public.challenges ch
      where ch.club_id = c.id and ch.status <> 'completed'
      order by ch.created_at desc limit 1
    ) r on true
    where c.invite_code = upper(btrim(p_code));
  if not found then perform private.invite_missed(); end if;
end;
$$;

-- Rejoindre une lecture : le code est vérifié côté serveur (app ≥ 2.0.1)
create or replace function public.join_challenge(p_code text)
returns uuid
language plpgsql
security definer
-- 'public' et pas '' : les déclencheurs de challenge_participants (anciens) nomment leurs tables sans schéma
set search_path = public
as $$
declare v_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'Connexion requise'; end if;
  if private.invite_blocked() then raise exception 'Trop d''essais, réessaie dans une heure'; end if;
  select c.id into v_id from public.challenges c where c.invite_code = upper(btrim(nullif(p_code, '')));
  if v_id is null then
    perform private.invite_missed();
    return null;
  end if;
  insert into public.challenge_participants (challenge_id, user_id)
  values (v_id, (select auth.uid()))
  on conflict do nothing;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Qui lit quoi
-- ---------------------------------------------------------------------

-- Les participants : visibles des membres de la lecture seulement (avant : tout le monde)
drop policy if exists "Users can view participants of their challenges" on public.challenge_participants;
create policy "Membres voient les participants" on public.challenge_participants
  for select to authenticated
  using (
    -- is_challenge_member lit la table sans RLS : pas de boucle avec la règle de challenges
    user_id = (select auth.uid()) or (select public.is_challenge_member(challenge_id))
  );

-- Les seaux publics servent leurs images par URL publique sans aucune règle
-- de lecture. La règle « tout le monde lit » ne servait qu'à lister les dossiers
-- (donc tous les identifiants) : on ne liste plus que les siens.
drop policy if exists "Public Access for profile photos" on storage.objects;
create policy "Je liste mes photos de profil" on storage.objects
  for select to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Public Access for book covers" on storage.objects;
create policy "Je liste les couvertures de mes lectures" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'book-covers'
    and exists (
      select 1 from public.challenges c
      where c.id::text = (storage.foldername(name))[1]
        and (c.admin_id = (select auth.uid()) or (select public.is_challenge_member(c.id)))
    )
  );

drop policy if exists "Photos des clubs visibles" on storage.objects;
create policy "Membres listent les photos du club" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'club-photos'
    and public.is_club_member(((storage.foldername(name))[1])::uuid, (select auth.uid()))
  );

-- Les règles du stockage visent les comptes connectés : un visiteur sans
-- compte n'a rien à y faire (les images publiques passent par leur URL)
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'storage' and tablename = 'objects' and roles = '{public}' loop
    execute format('alter policy %I on storage.objects to authenticated', p.policyname);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 4. Qui écrit quoi : chaque modification reste à sa place
-- ---------------------------------------------------------------------

-- Ma progression : la mienne, dans ma lecture
drop policy if exists "Allow insert progress for participants" on public.user_progress;
create policy "J'ajoute ma progression" on public.user_progress
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_challenge_member(challenge_id)));

drop policy if exists "Users can update own progress" on public.user_progress;
create policy "Je modifie ma progression" on public.user_progress
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- L'historique n'est écrit que par le déclencheur add_progress_history
drop policy if exists "Allow insert history for progress updates" on public.progress_history;

-- Mes notes : modifiables, mais elles restent à moi et dans leur lecture
drop policy if exists "Je modifie mes notes" on public.annotations;
create policy "Je modifie mes notes" on public.annotations
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Une lecture : seul l'admin la modifie, et ne la range que dans un club dont il fait partie
drop policy if exists "Admin can update challenge" on public.challenges;
create policy "Admin can update challenge" on public.challenges
  for update to authenticated
  using (admin_id = (select auth.uid()))
  with check (
    admin_id = (select auth.uid())
    and (club_id is null or public.is_club_member(club_id, (select auth.uid())))
  );

-- Les caps : entre membres de la lecture
drop policy if exists "challenge_goals_update" on public.challenge_goals;
create policy "challenge_goals_update" on public.challenge_goals
  for update to authenticated
  using ((select public.is_challenge_member(challenge_id)))
  with check ((select public.is_challenge_member(challenge_id)));

-- Les membres d'un club : un admin accepte ou nomme, sans déplacer personne
drop policy if exists "Admins nomment" on public.club_members;
create policy "Admins nomment" on public.club_members
  for update to authenticated
  using (public.is_club_admin(club_id, (select auth.uid())))
  with check (public.is_club_admin(club_id, (select auth.uid())));

drop policy if exists "Admins modifient leur club" on public.clubs;
create policy "Admins modifient leur club" on public.clubs
  for update to authenticated
  using (public.is_club_admin(id, (select auth.uid())))
  with check (public.is_club_admin(id, (select auth.uid())));

-- Ce qui identifie une ligne ne change jamais (une note ne change pas de
-- lecture, un membre ne change pas de club)
create or replace function private.freeze_keys()
returns trigger
language plpgsql
set search_path = ''
as $$
declare k text;
begin
  -- Les fonctions du serveur (propriétaire postgres) gardent la main : suppression de compte, etc.
  if current_user not in ('anon', 'authenticated') then return new; end if;
  foreach k in array tg_argv loop
    if (to_jsonb(new) -> k) is distinct from (to_jsonb(old) -> k) then
      raise exception 'La colonne % ne se modifie pas', k using errcode = '42501';
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists freeze_keys on public.annotations;
create trigger freeze_keys before update on public.annotations
  for each row execute function private.freeze_keys('user_id', 'challenge_id');
drop trigger if exists freeze_keys on public.user_progress;
create trigger freeze_keys before update on public.user_progress
  for each row execute function private.freeze_keys('user_id', 'challenge_id');
drop trigger if exists freeze_keys on public.club_members;
create trigger freeze_keys before update on public.club_members
  for each row execute function private.freeze_keys('user_id', 'club_id');
drop trigger if exists freeze_keys on public.challenge_goals;
create trigger freeze_keys before update on public.challenge_goals
  for each row execute function private.freeze_keys('challenge_id', 'created_by');
drop trigger if exists freeze_keys on public.clubs;
create trigger freeze_keys before update on public.clubs
  for each row execute function private.freeze_keys('admin_id');

-- L'envoi des notifs lit le jeton à son nouvel endroit (seules les lignes
-- marquées « jeton » changent par rapport à la version du 2026-11-10)
create or replace function public.notif_tick()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  n public.notifications;
  u record;
  c record;
  v_local timestamp;
  v_sent int;
  v_req bigint;
begin
  -- 1. Jetons refusés par Apple (app supprimée) : on les oublie
  delete from private.push_tokens pt
  using public.notifications nn join net._http_response r on r.id = nn.net_request_id
  where nn.status = 'sent' and nn.sent_at > now() - interval '1 day'
    and pt.user_id = nn.user_id and pt.token = nn.push_token
    and r.content like '%DeviceNotRegistered%';

  -- 2. Le rappel : dans la demi-heure qui suit son heure, si un livre est en cours
  insert into public.notifications (user_id, kind, challenge_id, url, dedupe_key)
  select us.id, 'reminder', cur.challenge_id, '/', 'reminder:' || (now() at time zone public.notif_tz(us.id))::date
  from public.users us
  cross join lateral (
    select up.challenge_id from public.user_progress up join public.challenges ch on ch.id = up.challenge_id
    where up.user_id = us.id and ch.status = 'active' and up.current_page < coalesce(nullif(up.total_pages, 0), ch.total_pages)
    order by up.last_updated_at desc nulls last limit 1
  ) cur
  where exists (select 1 from private.push_tokens pt where pt.user_id = us.id)
    and coalesce((us.notification_preferences ->> 'daily_reminder')::boolean, true)
    and (now() at time zone public.notif_tz(us.id))::time
        between coalesce((us.notification_preferences ->> 'daily_reminder_time')::time, time '20:00')
            and coalesce((us.notification_preferences ->> 'daily_reminder_time')::time, time '20:00') + interval '30 minutes'
  on conflict (user_id, dedupe_key) do nothing;

  -- 3. Le cap de demain, à midi heure locale
  insert into public.notifications (user_id, kind, challenge_id, url, data, dedupe_key)
  select cp.user_id, 'cap', gl.challenge_id, '/', jsonb_build_object('goal', gl.id), 'cap:' || gl.id
  from public.challenge_goals gl
  join public.challenge_participants cp on cp.challenge_id = gl.challenge_id
  join public.users us on us.id = cp.user_id
  where gl.status = 'active' and gl.deadline > now()
    and exists (select 1 from private.push_tokens pt where pt.user_id = us.id)
    and (gl.deadline at time zone public.notif_tz(us.id))::date = (now() at time zone public.notif_tz(us.id))::date + 1
    and extract(hour from now() at time zone public.notif_tz(us.id)) between 12 and 21
  on conflict (user_id, dedupe_key) do nothing;

  -- 4. Envoyer ce qui est dû
  for n in
    select * from public.notifications where status = 'pending' and send_after <= now()
    order by send_after limit 200 for update skip locked
  loop
   begin
    select pt.token as token, us.notification_preferences as prefs into u
    from public.users us left join private.push_tokens pt on pt.user_id = us.id
    where us.id = n.user_id;

    -- Le groupe se tait la nuit : reporté à 9 h (le rappel, lui, est à l'heure choisie)
    if n.kind in ('overtake', 'carnet', 'cap') and public.notif_awake(n.user_id, now()) > now() then
      update public.notifications set send_after = public.notif_awake(n.user_id, now()) where id = n.id;
      continue;
    end if;

    select * into c from public.notif_compose(n);
    if c.title is null then
      update public.notifications set status = 'skipped', skip_reason = 'stale' where id = n.id;
      continue;
    end if;
    update public.notifications set title = c.title, subtitle = c.subtitle, body = c.body where id = n.id;

    if (n.kind = 'reminder' and not coalesce((u.prefs ->> 'daily_reminder')::boolean, true))
       or (n.kind <> 'reminder' and not coalesce((u.prefs ->> 'group')::boolean, true)) then
      update public.notifications set status = 'skipped', skip_reason = 'off' where id = n.id;
      continue;
    end if;

    if u.token is null then
      update public.notifications set status = 'skipped', skip_reason = 'no_token' where id = n.id;
      continue;
    end if;

    v_local := now() at time zone public.notif_tz(n.user_id);
    select count(*) into v_sent from public.notifications s
    where s.user_id = n.user_id and s.status = 'sent'
      and (s.sent_at at time zone public.notif_tz(n.user_id))::date = v_local::date;
    if v_sent >= 2 then
      update public.notifications set status = 'skipped', skip_reason = 'daily_cap' where id = n.id;
      continue;
    end if;

    select net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json'),
      body := jsonb_strip_nulls(jsonb_build_object(
        'to', u.token,
        'title', c.title,
        'subtitle', c.subtitle,
        'body', c.body,
        'sound', 'default',
        'data', jsonb_build_object('kind', n.kind, 'url', n.url, 'challengeId', n.challenge_id, 'id', n.id,
                                  -- Une note déposée : la seule qui fait un signe app ouverte
                                  'note', n.kind = 'carnet' and jsonb_array_length(coalesce(n.data -> 'notes', '[]')) > 0)
      ))
    ) into v_req;

    update public.notifications
    set status = 'sent', sent_at = now(), push_token = u.token, net_request_id = v_req
    where id = n.id;
   -- Une notif en erreur ne bloque pas les autres
   exception when others then
    update public.notifications set status = 'skipped', skip_reason = left('error: ' || sqlerrm, 200) where id = n.id;
   end;
  end loop;

  -- 5. On garde deux mois d'historique
  delete from public.notifications where created_at < now() - interval '60 days';
end $function$;

-- ---------------------------------------------------------------------
-- 5. Droits : les visiteurs sans compte n'ont accès qu'au strict nécessaire
-- ---------------------------------------------------------------------

-- Rien dans l'API ne permet TRUNCATE / TRIGGER / REFERENCES : on les retire quand même
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t.tablename);
    if t.tablename <> 'explore_shelves' then
      execute format('revoke all on public.%I from anon', t.tablename);
    end if;
  end loop;
end $$;

-- Les fonctions : sans compte, seulement ce qu'ouvre un lien d'invitation
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig, p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    if f.proname not like 'notif\_%' then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;
grant execute on function public.get_challenge_by_invite_code(text) to anon;
grant execute on function public.get_invite_readers(text) to anon;

-- Les fonctions futures ne sont plus ouvertes à tous par défaut
alter default privileges in schema public revoke execute on functions from public, anon;

commit;
