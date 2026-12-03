-- =====================================================================
-- Signaler une note, bloquer quelqu'un (#234, App Store 1.2)
--
-- - note_reports : un signalement par note et par personne ; la note
--   disparaît aussitôt pour qui l'a signalée, et la modération (Lea) reçoit
--   une notification pour la traiter sous 24 h.
-- - user_blocks : les notes d'une personne bloquée disparaissent pour moi,
--   partout (carnet, notes à venir, fil du club).
-- =====================================================================

create table if not exists public.note_reports (
  id uuid primary key default gen_random_uuid(),
  annotation_id uuid references public.annotations (id) on delete set null,
  reporter uuid not null default auth.uid() references public.users (id) on delete cascade,
  reported_user uuid references public.users (id) on delete set null,
  reason text not null check (reason in ('spoil', 'blessant', 'hors_sujet', 'autre')),
  excerpt text,
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  unique (annotation_id, reporter)
);
alter table public.note_reports enable row level security;

create table if not exists public.user_blocks (
  blocker uuid not null default auth.uid() references public.users (id) on delete cascade,
  blocked uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
alter table public.user_blocks enable row level security;

-- Je signale une note que je peux lire ; je ne relis pas les signalements
create policy "Je signale une note lisible" on public.note_reports
  for insert to authenticated
  with check (
    reporter = (select auth.uid())
    and exists (select 1 from public.annotations a where a.id = annotation_id and a.user_id <> (select auth.uid()))
  );

create policy "Je vois mes blocages" on public.user_blocks
  for select to authenticated using (blocker = (select auth.uid()));
create policy "Je bloque" on public.user_blocks
  for insert to authenticated with check (blocker = (select auth.uid()));
create policy "Je débloque" on public.user_blocks
  for delete to authenticated using (blocker = (select auth.uid()));

revoke all on public.note_reports, public.user_blocks from anon;

-- Ce que je ne veux plus voir : une note signalée, ou toute note d'une personne bloquée
create or replace function public.hidden_for_me(p_author uuid, p_note uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.user_blocks b where b.blocker = (select auth.uid()) and b.blocked = p_author)
      or exists (select 1 from public.note_reports r where r.reporter = (select auth.uid()) and r.annotation_id = p_note);
$$;
revoke all on function public.hidden_for_me(uuid, uuid) from public, anon;
grant execute on function public.hidden_for_me(uuid, uuid) to authenticated;

drop policy if exists "Notes visibles selon ma progression" on public.annotations;
create policy "Notes visibles selon ma progression" on public.annotations
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (
      visibility = 'club'
      and (select public.is_challenge_member(challenge_id))
      and (select public.my_reading_position(challenge_id)) >= position + public.annotation_unlock_margin()
      and not public.hidden_for_me(user_id, id)
    )
  );

-- Les notes à venir (« 3 notes t'attendent plus loin ») : sans les personnes bloquées
create or replace function public.annotations_ahead(p_challenge_id uuid)
returns table (id uuid, user_id uuid, first_name text, profile_photo_url text, book_position numeric, my_page integer)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.user_id, u.first_name, u.profile_photo_url, a.position as book_position,
    ceil(a.position * coalesce(nullif(mine.total_pages, 0), c.total_pages))::int as my_page
  from public.annotations a
  join public.users u on u.id = a.user_id
  join public.challenges c on c.id = a.challenge_id
  left join public.user_progress mine
    on mine.challenge_id = a.challenge_id and mine.user_id = (select auth.uid())
  where a.challenge_id = p_challenge_id
    and a.visibility = 'club'
    and a.user_id <> (select auth.uid())
    and (select public.is_challenge_member(p_challenge_id))
    and (select public.my_reading_position(p_challenge_id)) < a.position + public.annotation_unlock_margin()
    and not public.hidden_for_me(a.user_id, a.id)
  order by a.position;
$$;

-- Le fil du club : sans les notes masquées
create or replace function public.get_club_feed(p_club_id uuid, p_limit integer DEFAULT 40)
 RETURNS TABLE(kind text, event_key text, at timestamp with time zone, user_id uuid, first_name text, profile_photo_url text, challenge_id uuid, book_title text, cover_url text, cap integer, annotation_id uuid, page integer, locked boolean, reactions jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH me AS (SELECT auth.uid() AS id),
  allowed AS (
    SELECT public.is_club_member(p_club_id, (SELECT id FROM me)) AS ok
  ),
  reads AS (
    SELECT c.* FROM challenges c WHERE c.club_id = p_club_id
  ),
  -- Les notes du club, verrouillées ou non
  notes AS (
    SELECT
      'note'::text AS kind,
      'note:' || a.id AS event_key,
      a.created_at AS at,
      a.user_id,
      a.challenge_id,
      a.id AS annotation_id,
      -- La page dans MON édition ; même édition (ou je ne lis pas) : la page de la note
      CASE WHEN COALESCE(NULLIF(mine.total_pages, 0), a.edition_total_pages) = a.edition_total_pages THEN a.page
           ELSE GREATEST(1, ROUND(a.position * mine.total_pages))::int END AS page,
      NOT (
        a.user_id = (SELECT id FROM me)
        OR (mine.user_id IS NOT NULL
            AND CASE WHEN mine.total_pages > 0 THEN mine.current_page::numeric / mine.total_pages ELSE 0 END
                >= a.position + public.annotation_unlock_margin())
      ) AS locked,
      NULL::int AS cap
    FROM annotations a
    JOIN reads r ON r.id = a.challenge_id
    LEFT JOIN user_progress mine ON mine.challenge_id = a.challenge_id AND mine.user_id = (SELECT id FROM me)
    WHERE a.visibility = 'club'
      AND NOT public.hidden_for_me(a.user_id, a.id)
  ),
  -- Le premier moment où chacun passe chaque cap
  crossings AS (
    SELECT h.challenge_id, h.user_id, t.cap, MIN(h.recorded_at) AS at
    FROM progress_history h
    JOIN reads r ON r.id = h.challenge_id
    JOIN user_progress p ON p.challenge_id = h.challenge_id AND p.user_id = h.user_id
    CROSS JOIN (VALUES (25), (50), (75), (100)) t(cap)
    WHERE h.page_number::numeric >= t.cap / 100.0 * COALESCE(NULLIF(p.total_pages, 0), r.total_pages)
      -- Une lecture finie par le club : « Le club a fini » suffit, pas un post
      -- par membre ni ses vieux caps
      AND r.status <> 'completed'
    GROUP BY 1, 2, 3
  ),
  -- Un grand bond (0 → 80 %) ne fait qu'un post : le cap le plus haut
  caps AS (
    SELECT DISTINCT ON (x.challenge_id, x.user_id, x.at)
      CASE WHEN x.cap = 100 THEN 'finished' ELSE 'cap' END AS kind,
      CASE WHEN x.cap = 100 THEN 'finished:' || x.challenge_id || ':' || x.user_id
           ELSE 'cap:' || x.challenge_id || ':' || x.user_id || ':' || x.cap END AS event_key,
      x.at, x.user_id, x.challenge_id, NULL::uuid AS annotation_id, NULL::int AS page, false AS locked,
      x.cap
    FROM crossings x
    ORDER BY x.challenge_id, x.user_id, x.at, x.cap DESC
  ),
  -- Les arrivées (pas la créatrice, le jour où elle crée le club)
  joins AS (
    SELECT 'joined'::text, 'joined:' || m.user_id, m.joined_at, m.user_id, NULL::uuid, NULL::uuid,
      NULL::int, false, NULL::int
    FROM club_members m
    JOIN clubs c ON c.id = m.club_id
    WHERE m.club_id = p_club_id AND m.status = 'active'
      AND NOT (m.user_id = c.admin_id AND m.joined_at < c.created_at + interval '1 minute')
  ),
  done AS (
    SELECT 'club_done'::text, 'club_done:' || r.id, r.completed_at, NULL::uuid, r.id, NULL::uuid,
      NULL::int, false, NULL::int
    FROM reads r
    -- Une actu, pas l'historique : les plus anciennes sont sur l'étagère du club
    WHERE r.status = 'completed' AND r.completed_at > now() - interval '30 days'
  ),
  events AS (
    SELECT kind, event_key, at, user_id, challenge_id, annotation_id, page, locked, cap FROM notes
    UNION ALL SELECT kind, event_key, at, user_id, challenge_id, annotation_id, page, locked, cap FROM caps
    UNION ALL SELECT * FROM joins
    UNION ALL SELECT * FROM done
  )
  SELECT
    e.kind, e.event_key, e.at, e.user_id, u.first_name, u.profile_photo_url,
    e.challenge_id, r.book_title, r.cover_url, e.cap, e.annotation_id, e.page, e.locked,
    CASE
      WHEN e.kind = 'note' THEN NULL
      ELSE COALESCE((
        SELECT jsonb_agg(jsonb_build_object('user_id', fr.user_id, 'emoji', fr.emoji, 'created_at', fr.created_at))
        FROM club_feed_reactions fr
        WHERE fr.club_id = p_club_id AND fr.event_key = e.event_key
      ), '[]'::jsonb)
    END
  FROM events e
  LEFT JOIN users u ON u.id = e.user_id
  LEFT JOIN reads r ON r.id = e.challenge_id
  WHERE (SELECT ok FROM allowed)
    AND e.at > now() - interval '120 days'
  ORDER BY e.at DESC
  LIMIT LEAST(GREATEST(p_limit, 1), 100);
$function$;

-- ---------------------------------------------------------------------
-- La modération : qui reçoit les signalements
-- ---------------------------------------------------------------------
create table if not exists private.moderators (user_id uuid primary key references public.users (id) on delete cascade);
insert into private.moderators (user_id) values ('9b8c837f-0755-4d7a-972f-37cbe51395c1') on conflict do nothing;

create or replace function private.on_note_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare t record;
begin
  -- Qui a écrit quoi : gardé avec le signalement, même si la note change ensuite
  select a.user_id, left(coalesce(a.emoji || ' ', '') || coalesce(a.body, a.quote, ''), 280)
    into new.reported_user, new.excerpt
  from public.annotations a where a.id = new.annotation_id;

  for t in select pt.token from private.moderators m join private.push_tokens pt on pt.user_id = m.user_id loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json'),
      body := jsonb_build_object(
        'to', t.token,
        'title', 'Note signalée',
        'body', 'Motif : ' || new.reason || ' · à traiter sous 24 h',
        'sound', 'default'
      )
    );
  end loop;
  return new;
end;
$$;

drop trigger if exists on_note_report on public.note_reports;
create trigger on_note_report before insert on public.note_reports
  for each row execute function private.on_note_report();
