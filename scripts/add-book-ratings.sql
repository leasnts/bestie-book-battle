-- =====================================================
-- Ma note et mon avis sur un livre lu (#258)
-- =====================================================
--
-- Donnés à la fin du récap de fin de livre (« À toi de noter ») : une note sur
-- 5 au quart d'étoile (3,25 · 3,5 · 3,75…) et un avis libre, l'un ou l'autre ou
-- les deux. Une ligne par personne et par lecture (challenges).
-- Privés pour l'instant : chacun ne voit et ne touche que les siens. C'est pour
-- ça qu'ils ne vivent pas sur user_progress, que le groupe lit (classement).

CREATE TABLE IF NOT EXISTS public.book_ratings (
  user_id      uuid         NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  challenge_id uuid         NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  rating       numeric(3,2) CHECK (rating >= 0 AND rating <= 5 AND mod(rating * 4, 1) = 0),
  review       text         CHECK (char_length(review) <= 4000),
  created_at   timestamptz  NOT NULL DEFAULT now(),
  updated_at   timestamptz  NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, challenge_id)
);

ALTER TABLE public.book_ratings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "book_ratings_select_own" ON public.book_ratings;
CREATE POLICY "book_ratings_select_own" ON public.book_ratings
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "book_ratings_insert_own" ON public.book_ratings;
CREATE POLICY "book_ratings_insert_own" ON public.book_ratings
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "book_ratings_update_own" ON public.book_ratings;
CREATE POLICY "book_ratings_update_own" ON public.book_ratings
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "book_ratings_delete_own" ON public.book_ratings;
CREATE POLICY "book_ratings_delete_own" ON public.book_ratings
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
