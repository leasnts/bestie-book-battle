-- =====================================================================
-- Supprimer son compte, vraiment (#267)
--
-- Appelée par l'Edge Function delete-account (clé service_role), jamais par
-- l'app. Dans une seule transaction :
-- 1. les clubs et lectures dont la personne est admin passent au membre
--    le plus ancien ; s'il n'y a personne d'autre, ils sont supprimés ;
-- 2. les caps qu'elle a posés passent à l'admin de la lecture ;
-- 3. son profil est supprimé, et avec lui (cascade) sa progression, ses notes,
--    réactions, envies, notes de livres, notifs, jeton de notification.
-- Renvoie les fichiers à effacer du stockage (l'Edge Function s'en charge :
-- Supabase interdit de supprimer un fichier en SQL).
-- =====================================================================

create or replace function public.delete_account_data(p_user uuid)
returns table (bucket text, path text)
language plpgsql
security definer
-- 'public' : les déclencheurs des tables touchées nomment leurs tables sans schéma
set search_path = public
as $$
declare
  r record;
  v_next uuid;
begin
  create temp table _files (bucket text, path text) on commit drop;

  -- Ses fichiers : photo de profil, couvertures de ses éditions, vocaux
  insert into _files
  select o.bucket_id, o.name from storage.objects o
  where (o.bucket_id = 'profile-photos' and (storage.foldername(o.name))[1] = p_user::text)
     or (o.bucket_id = 'book-covers' and storage.filename(o.name) = p_user::text || '.jpg')
     or (o.bucket_id = 'annotation-audio' and o.owner = p_user);

  -- Ses clubs : au membre actif suivant (un autre admin d'abord), sinon supprimés
  for r in select c.id from clubs c where c.admin_id = p_user loop
    select m.user_id into v_next from club_members m
    where m.club_id = r.id and m.user_id <> p_user and m.status = 'active'
    order by (m.role = 'admin') desc, m.joined_at
    limit 1;
    if v_next is null then
      insert into _files
      select o.bucket_id, o.name from storage.objects o
      where o.bucket_id = 'club-photos' and (storage.foldername(o.name))[1] = r.id::text;
      delete from clubs where id = r.id;
    else
      update clubs set admin_id = v_next where id = r.id;
      update club_members set role = 'admin' where club_id = r.id and user_id = v_next;
    end if;
  end loop;

  -- Ses lectures : au participant le plus ancien, sinon supprimées
  for r in select c.id from challenges c where c.admin_id = p_user loop
    select p.user_id into v_next from challenge_participants p
    where p.challenge_id = r.id and p.user_id <> p_user
    order by p.joined_at nulls last
    limit 1;
    if v_next is null then
      insert into _files
      select o.bucket_id, o.name from storage.objects o
      where o.bucket_id = 'book-covers' and (storage.foldername(o.name))[1] = r.id::text;
      delete from challenges where id = r.id;
    else
      update challenges set admin_id = v_next where id = r.id;
    end if;
  end loop;

  -- Les caps qu'elle a posés restent au groupe
  update challenge_goals g set created_by = c.admin_id
  from challenges c
  where g.created_by = p_user and c.id = g.challenge_id;

  delete from private.invite_misses where caller = p_user::text;
  delete from users where id = p_user;

  return query select distinct f.bucket, f.path from _files f;
end;
$$;

revoke all on function public.delete_account_data(uuid) from public, anon, authenticated;
grant execute on function public.delete_account_data(uuid) to service_role;
