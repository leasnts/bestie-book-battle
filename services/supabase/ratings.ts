/**
 * Ma note et mon avis sur un livre lu (#258) : table `book_ratings`
 * (supabase/legacy/add-book-ratings.sql), privée, une ligne par personne et par lecture.
 */

import { supabase } from '../../supabaseConfig';

export interface BookRating {
  /** Sur 5, au quart d'étoile ; null = pas de note, seulement un avis */
  rating: number | null;
  review: string | null;
  updated_at: string;
}

export async function getMyRating(challengeId: string, userId: string): Promise<BookRating | null> {
  const { data, error } = await supabase
    .from('book_ratings')
    .select('rating, review, updated_at')
    .eq('challenge_id', challengeId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { ...data, rating: data.rating === null ? null : Number(data.rating) } as BookRating;
}

export async function saveMyRating(
  challengeId: string,
  userId: string,
  { rating, review }: { rating: number | null; review: string | null },
) {
  const { error } = await supabase.from('book_ratings').upsert(
    {
      user_id: userId,
      challenge_id: challengeId,
      rating,
      review: review?.trim() || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,challenge_id' },
  );
  if (error) throw error;
}
