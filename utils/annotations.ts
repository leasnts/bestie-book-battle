/**
 * Le carnet : conversions page ↔ position, et les six catégories.
 *
 * Une note est écrite à une page, dans l'édition de son autrice, et stockée en
 * **position** (0 → 1). La page 230 d'un poche de 624 pages n'est pas la page
 * 230 d'un grand format de 700 : seule la part du livre se compare, et c'est
 * elle qui décide aussi du déblocage anti-spoil.
 *
 * Les mêmes règles vivent dans `supabase/legacy/add-annotations.sql` : la base filtre,
 * l'app affiche. Changer la marge ici, c'est la changer là-bas aussi.
 */

import type { AnnotationCategory } from '../types/supabase';
import { postIt } from './constants';

/**
 * Marge de déblocage : ≈ 1 % du livre, soit ≈ 6 pages sur 600.
 *
 * Elle absorbe l'écart entre deux éditions (préface, sommaire, taille du texte).
 * Mieux vaut découvrir une note un peu tard qu'un peu tôt : un spoil ne se
 * répare pas. Doit rester égale à `annotation_unlock_margin()` en base.
 */
export const UNLOCK_MARGIN = 0.01;

/** Ma page dans mon édition → ma position dans le livre, de 0 à 1 */
export function positionFromPage(page: number, editionTotalPages: number): number {
  if (!editionTotalPages) return 0;
  return clamp(page / editionTotalPages);
}

/**
 * Une position → la page correspondante dans MON édition.
 *
 * Arrondi au supérieur : on préfère envoyer une page trop loin qu'une page trop
 * tôt, pour la même raison que la marge.
 */
export function pageFromPosition(position: number, myTotalPages: number): number {
  // La position est stockée à 5 décimales : 15 / 62 devient 0,24194, soit
  // 15,0003 pages. Sans cette marge, l'arrondi au supérieur donnait p. 16.
  return Math.max(0, Math.ceil(clamp(position) * myTotalPages - POSITION_SLACK));
}

/** L'erreur d'arrondi de la position (5 décimales), même sur un livre de 2 000 pages */
const POSITION_SLACK = 0.02;

/**
 * Est-ce que je lis la même édition que l'autrice ?
 * Sinon la page affichée est approchée, et se dit « ≈ p. 258 ».
 */
export function isSameEdition(editionTotalPages: number, myTotalPages: number): boolean {
  return editionTotalPages === myTotalPages;
}

/** « p. 230 » dans mon édition, « ≈ p. 258 » si je lis une autre édition */
export function formatNotePage(
  position: number,
  editionTotalPages: number,
  myTotalPages: number,
): string {
  const page = pageFromPosition(position, myTotalPages);
  return isSameEdition(editionTotalPages, myTotalPages) ? `p. ${page}` : `≈ p. ${page}`;
}

/**
 * Cette note est-elle déverrouillée pour moi ?
 *
 * Sert à l'affichage seulement : c'est la base qui décide vraiment, et une note
 * verrouillée n'arrive jamais sur le téléphone (RLS).
 */
export function isUnlocked(notePosition: number, myPosition: number): boolean {
  return myPosition >= notePosition + UNLOCK_MARGIN;
}

// ─── Les six catégories ────────────────────────────────────────────

/**
 * Imposées à tout le club : un bleu doit vouloir dire la même chose pour tout
 * le monde. **Le nom s'affiche toujours** — la couleur seule exclurait les
 * personnes daltoniennes.
 *
 * Les couleurs sont les post-it de la maquette : des pastels tirés vers le
 * noyer, sur lesquels l'encre reste lisible.
 */
export interface CategoryStyle {
  /** Ce qui s'affiche, tel quel */
  label: string;
  /** Fond du post-it */
  color: string;
}

export const ANNOTATION_CATEGORIES: Record<AnnotationCategory, CategoryStyle> = {
  // Des mots de tous les jours (les clés restent celles de la base)
  coup_de_coeur: { label: 'J’adore', color: postIt.rose },
  spicy: { label: 'Spicy', color: postIt.peche },
  larmes: { label: 'Snif', color: postIt.bleu },
  mdr: { label: 'Ahahah', color: postIt.jaune },
  theorie: { label: 'Théorie', color: postIt.sauge },
  // Ce qui n'entre dans aucun thème : une note, tout simplement
  a_retenir: { label: 'Note', color: postIt.sable },
};

/** L'illustration de chaque catégorie, à l'encre aquarelle (les intercalaires de la note) */
export const CATEGORY_ICONS: Record<AnnotationCategory, number> = {
  coup_de_coeur: require('../assets/images/categories/coup_de_coeur.png'),
  spicy: require('../assets/images/categories/spicy.png'),
  larmes: require('../assets/images/categories/larmes.png'),
  mdr: require('../assets/images/categories/mdr.png'),
  theorie: require('../assets/images/categories/theorie.png'),
  a_retenir: require('../assets/images/categories/a_retenir.png'),
};

/** La catégorie par défaut d'une nouvelle note */
export const DEFAULT_CATEGORY: AnnotationCategory = 'a_retenir';

/** L'ordre d'affichage des catégories : « Note », la catégorie par défaut, d'abord */
export const CATEGORY_ORDER: AnnotationCategory[] = [
  'a_retenir',
  'coup_de_coeur',
  'spicy',
  'larmes',
  'mdr',
  'theorie',
];

// ─── Vocaux ────────────────────────────────────────────────────────

/** 2 minutes : assez pour une réaction, trop court pour lire la page à voix haute */
export const MAX_VOICE_SECONDS = 120;

/** Le nombre de barres de l'onde d'un vocal, en base comme à l'écran */
export const VOICE_BARS = 40;

/**
 * Le niveau du micro, en décibels (-160 → 0), ramené de 0 à 1.
 * En dessous de -50 dB, c'est le silence d'une pièce : la barre reste au plus bas.
 */
export function levelFromMetering(decibels: number | undefined): number {
  if (decibels === undefined || !Number.isFinite(decibels)) return 0;
  return clamp((decibels + 50) / 50);
}

/**
 * Les niveaux relevés pendant l'enregistrement (un tous les 100 ms) → les
 * `VOICE_BARS` barres de l'onde, de 0 à 100.
 *
 * Chaque barre garde le pic de sa tranche : une syllabe forte ne doit pas se
 * noyer dans le silence qui l'entoure. L'onde est ensuite rapportée à son plus
 * haut point, pour qu'un vocal chuchoté ait la même allure qu'un vocal crié.
 */
export function downsampleLevels(samples: number[], bars = VOICE_BARS): number[] {
  if (samples.length === 0) return Array.from({ length: bars }, () => MIN_BAR);

  const peaks = Array.from({ length: bars }, (_, index) => {
    const start = Math.floor((index * samples.length) / bars);
    const end = Math.max(start + 1, Math.floor(((index + 1) * samples.length) / bars));
    return Math.max(...samples.slice(start, Math.min(end, samples.length)));
  });

  const loudest = Math.max(...peaks);
  return peaks.map((peak) =>
    loudest > 0 ? Math.max(MIN_BAR, Math.round((peak / loudest) * 100)) : MIN_BAR,
  );
}

/** « 0:24 », « 2:00 » */
export function formatVoiceDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Une barre ne disparaît jamais tout à fait : on voit qu'il y a un son */
const MIN_BAR = 6;

function clamp(value: number) {
  return Math.max(0, Math.min(1, value));
}

/**
 * Une note qui n'est qu'un emoji (ni texte, ni vocal, ni citation) : elle se
 * montre en autocollant rond. Une note, c'est un emoji seul OU un texte.
 */
export function isEmojiOnly(note: {
  body: string | null;
  emoji: string | null;
  audio_path?: string | null;
  quote?: string | null;
}): boolean {
  return !note.body && !!note.emoji && !note.audio_path && !note.quote;
}

/**
 * Quand la note a été écrite, en court et en français : « à l'instant »,
 * « il y a 5 min », « 14 h 02 » (aujourd'hui), « hier, 21 h 14 », puis
 * « 12 sept., 21 h 14 » (l'année en plus si ce n'est pas celle-ci).
 */
export function formatNoteDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60000);
  if (minutes < 1) return 'à l’instant';
  if (minutes < 60) return `il y a ${minutes} min`;
  const time = `${date.getHours()} h ${String(date.getMinutes()).padStart(2, '0')}`;
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(now) - day(date)) / 86400000);
  if (days === 0) return time;
  if (days === 1) return `hier, ${time}`;
  const sameYear = date.getFullYear() === now.getFullYear();
  const label = date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
  return `${label}, ${time}`;
}
