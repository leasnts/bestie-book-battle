/**
 * Le mode démo du récap (#258), pour le build de dev seulement : toutes les
 * diapos, et sur celles qui ont plusieurs états, un bouton pour les passer en
 * revue un par un (les 6 profils, pages ou %, groupe de 1 à 4…).
 *
 * Les profils viennent de vrais historiques inventés, passés dans wrappedStats :
 * ce qu'on voit est exactement ce qu'une vraie lecture donnerait.
 */

import type { BookWrapped, WrappedMate } from '../hooks/useBookWrapped';
import { ANNOTATION_CATEGORIES } from './annotations';
import { RARITIES } from './cards';
import { wrappedStats, type ProfileKey, type ReadingStep } from './wrapped';

export const DEMO_PROFILES: ProfileKey[] = ['chouette', 'chrono', 'machine', 'fourmi', 'couette', 'phenix'];

/** Ce que chaque état fait varier */
export interface DemoState {
  profile: number;
  percent: boolean;
  notes: 0 | 1 | 2;
  mates: number;
  rated: boolean;
  /** La version de la carte de profil : 0 basique, 1 dorée, 2 rare */
  rarity: number;
}

export const DEMO_START: DemoState = { profile: 0, percent: false, notes: 0, mates: 3, rated: false, rarity: 0 };

const DAY = 86_400_000;

/** Les jours de lecture : [jour depuis le début, heure, pages] */
type Plan = [number, number, number][];

function plan(key: ProfileKey): { plan: Plan; usual: number | null } {
  const p: Plan = [];
  switch (key) {
    case 'chouette':
      for (let d = 0; d < 12; d++) p.push([d, 23, 30], [d, 20, 6]);
      return { plan: p, usual: null };
    case 'chrono':
      p.push([0, 15, 90], [0, 21, 60], [1, 14, 80], [1, 22, 70], [2, 16, 120]);
      return { plan: p, usual: 21 };
    case 'machine':
      for (let d = 0; d < 14; d++) p.push([d, 18, [3, 9, 12].includes(d) ? 130 : 12]);
      return { plan: p, usual: null };
    case 'fourmi':
      for (let d = 0; d < 26; d++) p.push([d, 18, 16]);
      return { plan: p, usual: null };
    case 'couette': {
      // Le jour 0 tombe un samedi (voir start)
      for (let w = 0; w < 4; w++) p.push([w * 7, 11, 55], [w * 7 + 1, 16, 45], [w * 7 + 3, 21, 8]);
      return { plan: p, usual: null };
    }
    case 'phenix':
      for (let d = 0; d < 6; d++) p.push([d, 19, 22]);
      p.push([30, 15, 90], [31, 20, 110], [32, 14, 90]);
      return { plan: p, usual: null };
  }
}

export function demoWrapped(base: BookWrapped, s: DemoState): BookWrapped {
  const key = DEMO_PROFILES[s.profile];
  const { plan: days, usual } = plan(key);
  const pages = days.reduce((sum, d) => sum + d[2], 0);
  const last = Math.max(...days.map((d) => d[0]));

  // Fini hier ; pour la couette, on recule jusqu'à un samedi
  const end = new Date();
  end.setHours(0, 0, 0, 0);
  let start = new Date(end.getTime() - (last + 1) * DAY);
  if (key === 'couette') while (start.getDay() !== 6) start = new Date(start.getTime() - DAY);

  const total = s.percent ? 100 : pages;
  const steps: ReadingStep[] = days.map(([d, h, n]) => {
    const at = new Date(start.getTime() + d * DAY);
    at.setHours(h, 12);
    return { at, pages: s.percent ? (n / pages) * 100 : n };
  });
  const stats = wrappedStats(steps, { total, unit: s.percent ? '%' : 'pages', usualDays: usual });
  if (stats && s.percent) {
    // Des % ronds à l'écran
    stats.daily = stats.daily.map((d) => ({ ...d, pages: Math.round(d.pages) }));
    stats.bigDay = { ...stats.bigDay, pages: Math.round(stats.bigDay.pages) };
    stats.read = 100;
  }

  const notes: BookWrapped['notes'][] = [
    {
      count: 23,
      top: {
        text: 'Je ne m’en remettrai jamais, cette dernière page…',
        page: Math.round(pages * 0.8),
        reactions: 6,
        emojis: ['😭', '❤️', '😭', '🔥', '🥹', '😭'],
        color: ANNOTATION_CATEGORIES.larmes.color,
        category: ANNOTATION_CATEGORIES.larmes.label,
      },
    },
    {
      count: 1,
      top: { text: 'Il est trop drôle 💀', page: 112, reactions: 1, emojis: ['😂'], color: ANNOTATION_CATEGORIES.mdr.color, category: ANNOTATION_CATEGORIES.mdr.label },
    },
    { count: 4, top: null },
  ];
  const mates: WrappedMate[] = [
    { id: 'd1', name: 'Emma', photo: null, percent: 82 },
    { id: 'd2', name: 'Lucas', photo: null, percent: 47 },
    { id: 'd3', name: 'Inès', photo: null, percent: 23 },
    { id: 'd4', name: 'Noah', photo: null, percent: 6 },
  ];

  return {
    ...base,
    total,
    unit: s.percent ? '%' : 'pages',
    stats,
    notes: notes[s.notes],
    mates: mates.slice(0, s.mates),
    rating: null,
    cardRarity: RARITIES[s.rarity],
  };
}
