/**
 * useBookWrapped — tout ce que le récap de fin de livre (#258) raconte d'une
 * lecture : le livre, mes chiffres (utils/wrapped), mon carnet, ceux du groupe
 * encore dedans, et ma note si je l'ai déjà donnée.
 *
 * Chaque morceau se charge à part : un carnet qui ne répond pas ne prive pas
 * du reste, la diapo concernée est juste sautée.
 */

import { useEffect, useState } from 'react';
import { getAnnotations } from '../services/supabase/annotations';
import { getChallengeById, getChallengeParticipants, getUserHistory } from '../services/supabase/database';
import { getMyRating, type BookRating } from '../services/supabase/ratings';
import { useAuthStore } from '../stores/authStore';
import { useProjectStore } from '../stores/projectStore';
import type { Challenge } from '../types/supabase';
import { ANNOTATION_CATEGORIES } from '../utils/annotations';
import { readingOf } from '../utils/library';
import { wrappedStats, type WrappedStats } from '../utils/wrapped';

export interface WrappedNote {
  text: string;
  page: number | null;
  reactions: number;
  /** Les emojis des réactions des autres, dans l'ordre */
  emojis: string[];
  /** La couleur de sa catégorie, comme dans le carnet */
  color: string;
  /** Le nom de sa catégorie (« J’adore ») */
  category: string;
}

export interface WrappedMate {
  id: string;
  name: string;
  photo: string | null;
  percent: number;
}

export interface BookWrapped {
  book: Challenge;
  cover: string | null;
  /** Le nombre de pages de mon édition (100 en liseuse / audio : on compte en %) */
  total: number;
  unit: 'pages' | '%';
  stats: WrappedStats | null;
  notes: { count: number; top: WrappedNote | null };
  mates: WrappedMate[];
  /** Moi, à 100 % : en tête de la progression du groupe */
  me: WrappedMate | null;
  rating: BookRating | null;
  /** Mes livres finis cette année, celui-ci compris */
  booksThisYear: number;
}

const DAY = 86_400_000;

/** Mes livres finis cette année (l'année du dernier jour de celui-ci), lui compris */
function booksThisYear(challengeId: string, year: number) {
  const others = Object.values(useProjectStore.getState().myProgress).filter(
    (p) => p.challenge_id !== challengeId && readingOf(p).state === 'done' && new Date(p.last_updated_at).getFullYear() === year,
  );
  return others.length + 1;
}

/** Combien de jours me prend un livre, d'habitude : la médiane de mes autres livres finis */
function usualDays(challengeId: string) {
  const durations = Object.values(useProjectStore.getState().myProgress)
    .filter((p) => p.challenge_id !== challengeId && readingOf(p).state === 'done')
    .map((p) => Math.max(1, Math.round((Date.parse(p.last_updated_at) - Date.parse(p.created_at)) / DAY)))
    .sort((a, b) => a - b);
  if (durations.length === 0) return null;
  return durations[Math.floor(durations.length / 2)];
}

export function useBookWrapped(challengeId: string | undefined) {
  const userId = useAuthStore((state) => state.user?.id);
  const [data, setData] = useState<BookWrapped | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!challengeId || !userId) return;
    let alive = true;
    (async () => {
      try {
        const [book, participants, history, annotations, rating] = await Promise.all([
          getChallengeById(challengeId),
          getChallengeParticipants(challengeId).catch(() => []),
          getUserHistory(challengeId, userId).catch(() => []),
          getAnnotations(challengeId).catch(() => []),
          getMyRating(challengeId, userId).catch(() => null),
        ]);
        if (!book) throw new Error('Livre introuvable');

        const mine = participants.find((p) => p.user.id === userId)?.progress;
        const unit = mine && mine.format !== 'papier' ? '%' : 'pages';
        const total = unit === '%' ? 100 : (mine?.total_pages ?? book.total_pages);

        const steps = history.map((h) => ({ at: new Date(h.recorded_at), pages: h.pages_read ?? 0 }));
        const stats = wrappedStats(steps, { total, unit, usualDays: usualDays(challengeId) });

        const myNotes = annotations.filter((a) => a.user_id === userId);
        const top = [...myNotes].sort((a, b) => (b.reactions?.length ?? 0) - (a.reactions?.length ?? 0))[0];
        const topText = top ? (top.body || top.quote || top.emoji || '').trim() : '';

        const mates = participants
          .filter((p) => p.user.id !== userId && p.percentage < 100)
          .sort((a, b) => b.percentage - a.percentage)
          .slice(0, 4)
          .map((p) => ({
            id: p.user.id,
            name: p.user.first_name ?? '',
            photo: p.user.profile_photo_url ?? null,
            percent: Math.round(p.percentage),
          }));

        const meRow = participants.find((p) => p.user.id === userId)?.user;
        const me = meRow ? { id: meRow.id, name: meRow.first_name ?? '', photo: meRow.profile_photo_url ?? null, percent: 100 } : null;

        if (!alive) return;
        setData({
          book,
          cover: mine?.cover_url ?? book.cover_url ?? null,
          total,
          unit,
          stats,
          notes: {
            count: myNotes.length,
            top:
              top && topText
                ? {
                    text: topText,
                    page: top.page ?? null,
                    reactions: top.reactions?.length ?? 0,
                    emojis: (top.reactions ?? []).map((r) => r.emoji),
                    color: ANNOTATION_CATEGORIES[top.category]?.color ?? ANNOTATION_CATEGORIES.a_retenir.color,
                    category: ANNOTATION_CATEGORIES[top.category]?.label ?? 'Note',
                  }
                : null,
          },
          mates,
          me,
          rating,
          booksThisYear: booksThisYear(challengeId, stats ? stats.lastDay.getFullYear() : new Date().getFullYear()),
        });
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [challengeId, userId]);

  return { data, failed };
}
