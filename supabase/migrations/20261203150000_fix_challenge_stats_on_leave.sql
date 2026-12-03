-- =====================================================================
-- Le nombre de participants d'une lecture se met à jour quand quelqu'un
-- part (#270). Le déclencheur lisait NEW, vide sur un DELETE : le compte
-- restait faux, et l'accueil croyait le livre partagé alors qu'on lit seul·e.
-- La moyenne ne compte plus que les participants encore là.
-- =====================================================================

create or replace function public.update_challenge_stats()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid := coalesce(new.challenge_id, old.challenge_id);
begin
  update challenges c
  set
    average_progress_percentage = coalesce((
      select round(avg(up.progress_percentage), 2)
      from user_progress up
      join challenge_participants p on p.challenge_id = up.challenge_id and p.user_id = up.user_id
      where up.challenge_id = v_id
    ), 0.00),
    participant_count = (select count(*) from challenge_participants p where p.challenge_id = v_id),
    updated_at = now()
  where c.id = v_id;
  return coalesce(new, old);
end;
$$;

-- Remettre d'aplomb les lectures déjà faussées
update challenges c
set
  participant_count = (select count(*) from challenge_participants p where p.challenge_id = c.id),
  average_progress_percentage = coalesce((
    select round(avg(up.progress_percentage), 2)
    from user_progress up
    join challenge_participants p on p.challenge_id = up.challenge_id and p.user_id = up.user_id
    where up.challenge_id = c.id
  ), 0.00)
where c.participant_count is distinct from (select count(*) from challenge_participants p where p.challenge_id = c.id);
