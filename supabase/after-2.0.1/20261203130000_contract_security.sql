-- =====================================================================
-- Deuxième temps du durcissement (#266) : À APPLIQUER APRÈS LA 2.0.1
--
-- La 2.0.0 (sans OTA) rejoint une lecture en écrivant directement dans
-- challenge_participants, et écrit encore email / apple_user_id /
-- notification_token dans users. Une fois la 2.0.1 sur l'App Store et les
-- téléphones à jour, on retire ces portes. Ensuite, déplacer ce fichier dans
-- supabase/migrations/.
-- =====================================================================

begin;

-- Rejoindre une lecture : seulement par join_challenge(code).
-- Un insert direct reste permis pour l'admin, qui s'ajoute à la lecture qu'il crée.
drop policy if exists "Users can join challenges" on public.challenge_participants;
create policy "L'admin rejoint sa lecture" on public.challenge_participants
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.challenges c where c.id = challenge_id and c.admin_id = (select auth.uid()))
  );

-- Les colonnes vidées par la migration du 2026-12-03 disparaissent
drop trigger if exists users_keep_private on public.users;
drop function if exists private.users_keep_private();
alter table public.users
  drop column if exists email,
  drop column if exists apple_user_id,
  drop column if exists notification_token;

commit;
