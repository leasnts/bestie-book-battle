-- =====================================================
-- Étagères d'Explorer mises à jour chaque mois
-- =====================================================
--
-- « Nouveautés » et « Populaire sur les réseaux » changent le 1er du mois sans
-- republier l'app (Lea, 2026-12-02). Une tâche Claude planifiée choisit les
-- livres dans constants/exploreMonthly.json, une GitHub Action les complète
-- (couverture, pages) et les écrit ici (scripts/publish-explore-shelves.mjs).
--
-- L'app lit cette table au lancement ; tant qu'elle n'a pas répondu, elle
-- montre la dernière copie du téléphone, sinon la liste intégrée.
--
-- books : BookSearchResult[] tel que l'app l'affiche.
-- Lecture pour tout le monde, écriture réservée à la clé de service.

CREATE TABLE IF NOT EXISTS public.explore_shelves (
  key        text        PRIMARY KEY CHECK (key IN ('new', 'booktok')),
  label      text        NOT NULL,
  books      jsonb       NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.explore_shelves ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "explore_shelves_select_all" ON public.explore_shelves;
CREATE POLICY "explore_shelves_select_all" ON public.explore_shelves
  FOR SELECT TO anon, authenticated USING (true);
