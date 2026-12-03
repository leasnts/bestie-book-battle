/**
 * Les cartes à collectionner (#261).
 *
 * Une carte, c'est rare : on en gagne à des moments forts (aujourd'hui, un
 * livre fini donne la carte de son profil de lecture). Les badges du
 * passeport, eux, pourront être nombreux : ce n'est pas le même objet.
 *
 * Les cartes vont par séries. Une série a un nom et un nombre de cartes
 * (N° 01/06). Chaque carte a son look à elle (Lea, 2026-12-03 : « une card =
 * un design ») : ses couleurs, mélanges de la charte Lowki, et un motif tiré
 * du personnage (les étoiles de la chouette, le cadran du chrono…). Le
 * tampon aquarelle du personnage est l'image de la carte.
 *
 * Une seule version par carte : pas de basique / rare pour l'instant.
 */

import { lowki } from './constants';
import { bigDayLine, PROFILE_ABOUT, shortDate, type ProfileKey, type WrappedStats } from './wrapped';

export type SeriesKey = 'profils';

export interface CardSeries {
  key: SeriesKey;
  /** Le nom de la série, pour la lecture d'écran */
  label: string;
  /** Sur la tranche, tout en Welcome Valentines */
  spine: string;
  /** Les cartes de la série, dans l'ordre de leur numéro */
  cards: string[];
}

/** Le motif du fond, tiré du personnage */
export type Motif = 'stars' | 'dial' | 'pages' | 'trail' | 'quilt' | 'embers';

export interface CardLook {
  /** Le fond, du haut vers le bas (ou en diagonale) : jamais un aplat */
  body: readonly [string, string, string];
  diagonal?: boolean;
  /** Le texte : crème sur les fonds foncés, chocolat sur les clairs */
  ink: string;
  soft: string;
  /** La tranche en papier irisé (beurre, rose, crème, sable), son mélange à elle, et son texte */
  spine: readonly [string, string, ...string[]];
  spineInk: string;
  motif: Motif;
  motifColor: string;
  /** Le tampon garde son encre crème, sauf sur les fonds clairs où il passe au chocolat */
  stampTint?: string;
  /** Le fond du récap derrière la carte : l'autre couleur, pour qu'elle ressorte */
  stage: 'red' | 'chocolate';
}

const CREAM = '#fbf3ea';
const CREAM_SOFT = 'rgba(251,243,234,0.72)';
const INK = lowki.chocolate.dark;
const INK_SOFT = 'rgba(72,43,36,0.72)';

export const CARD_LOOKS: Record<ProfileKey, CardLook> = {
  // La nuit : chocolat presque noir, une tranche couleur de lune, des étoiles
  chouette: {
    body: ['#3a2620', '#1f120e', '#120a08'],
    ink: CREAM,
    soft: CREAM_SOFT,
    spine: ['#FBF3EA', '#F5E6A8', '#E3A4A9', '#EFE3C4'],
    spineInk: INK,
    motif: 'stars',
    motifColor: lowki.butter.light,
    stage: 'red',
  },
  // La vitesse : rouge, un cadran de montre derrière le tampon
  chrono: {
    body: [lowki.red.light, lowki.red.dark, '#5e1824'],
    ink: CREAM,
    soft: CREAM_SOFT,
    spine: ['#F5E6A8', '#E3A4A9', '#FBF3EA', lowki.beige.light],
    spineInk: INK,
    motif: 'dial',
    motifColor: CREAM,
    stage: 'chocolate',
  },
  // L'enchaînement : le chocolat qui chauffe au rouge, la tranche des pages
  machine: {
    body: [lowki.chocolate.light, '#5b2a2b', lowki.red.dark],
    diagonal: true,
    ink: CREAM,
    soft: CREAM_SOFT,
    spine: [lowki.beige.light, '#F5E6A8', '#E3A4A9', '#FBF3EA'],
    spineInk: INK,
    motif: 'pages',
    motifColor: CREAM,
    stage: 'chocolate',
  },
  // La régularité : sable clair, un chemin de points, tranche chocolat
  fourmi: {
    body: ['#D3B690', lowki.beige.light, lowki.beige.dark],
    ink: INK,
    soft: INK_SOFT,
    spine: ['#E3A4A9', '#FBF3EA', '#F5E6A8', '#E5B096'],
    spineInk: INK,
    motif: 'trail',
    motifColor: INK,
    stampTint: INK,
    stage: 'red',
  },
  // Le plaid du week-end : beurre, piqué en losanges, tranche rouge
  couette: {
    body: [lowki.butter.light, '#EEDB97', lowki.butter.dark],
    ink: INK,
    soft: INK_SOFT,
    spine: ['#E3A4A9', '#FBF3EA', lowki.beige.light, '#E3A4A9'],
    spineInk: INK,
    motif: 'quilt',
    motifColor: INK,
    stampTint: INK,
    stage: 'chocolate',
  },
  // La renaissance : de la cendre au rouge, des braises qui montent
  phenix: {
    body: ['#241310', lowki.red.dark, lowki.red.light],
    ink: CREAM,
    soft: CREAM_SOFT,
    spine: ['#F5E6A8', '#EDB58F', '#E3A4A9', '#FBF3EA'],
    spineInk: INK,
    motif: 'embers',
    motifColor: lowki.butter.light,
    stage: 'chocolate',
  },
};

export interface CollectibleCardData {
  /** Unique dans toute l'app : « profils/chouette » */
  id: string;
  series: CardSeries;
  /** 1, 2… : sa place dans la série */
  number: number;
  name: string;
  /** Qui est ce personnage, pareil pour tout le monde */
  about: string;
  /** require() du tampon aquarelle, l'image de la carte */
  stamp: number;
  look: CardLook;
}

const PROFILE_ORDER: ProfileKey[] = ['chouette', 'chrono', 'machine', 'fourmi', 'couette', 'phenix'];

export const SERIES: Record<SeriesKey, CardSeries> = {
  profils: { key: 'profils', label: 'Profil de lecture', spine: 'profil de lecture', cards: PROFILE_ORDER },
};

const PROFILE_NAMES: Record<ProfileKey, string> = {
  chouette: 'La chouette',
  chrono: 'Le chrono',
  machine: 'La machine',
  fourmi: 'La fourmi',
  couette: 'La couette',
  phenix: 'Le phénix',
};

const PROFILE_STAMPS: Record<ProfileKey, number> = {
  chouette: require('../assets/images/wrapped/stamp-chouette.png'),
  chrono: require('../assets/images/wrapped/stamp-chrono.png'),
  machine: require('../assets/images/wrapped/stamp-machine.png'),
  fourmi: require('../assets/images/wrapped/stamp-fourmi.png'),
  couette: require('../assets/images/wrapped/stamp-couette.png'),
  phenix: require('../assets/images/wrapped/stamp-phenix.png'),
};

/** La carte d'un profil de lecture */
export function profileCard(key: ProfileKey): CollectibleCardData {
  const series = SERIES.profils;
  return {
    id: `${series.key}/${key}`,
    series,
    number: series.cards.indexOf(key) + 1,
    name: PROFILE_NAMES[key],
    about: PROFILE_ABOUT[key],
    stamp: PROFILE_STAMPS[key],
    look: CARD_LOOKS[key],
  };
}

/** « N° 01/06 » */
export function cardNumber(card: CollectibleCardData): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `N° ${pad(card.number)}/${pad(card.series.cards.length)}`;
}

// ─── Les chiffres de la carte ────────────────────────────────────────────────

/** Une étiquette (une ligne, courte), le nombre, et son signe en Welcome Valentines */
export interface CardStat {
  label: string;
  value: string;
  unit?: string;
}

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
/** Des pages, ou des % du livre en liseuse / audio */
const amount = (label: string, n: number, s: WrappedStats): CardStat => ({ label, value: String(Math.round(n)), unit: s.unit === 'pages' ? 'p.' : '%' });
const inDays = (label: string, n: number): CardStat => ({ label, value: String(n), unit: 'j' });
const count = (label: string, n: number): CardStat => ({ label, value: String(n) });
const share = (n: number, s: WrappedStats) => Math.round((n / s.read) * 100);
const night = (s: WrappedStats) => sum(s.hours.slice(22)) + sum(s.hours.slice(0, 4));
const faster = (s: WrappedStats) => (s.usualDays ? Math.round(s.usualDays / s.days) : 0);

/** Sous le nom : ce qui m'a rangé dans ce personnage, et la durée */
export function profileFront(s: WrappedStats): CardStat[] {
  const lu = inDays('Lu en', s.days);
  switch (s.profile.key) {
    case 'chouette':
      return [{ label: 'Pages la nuit', value: String(share(night(s), s)), unit: '%' }, lu];
    case 'chrono':
      return [faster(s) >= 2 ? { label: 'Plus vite', value: String(faster(s)), unit: '×' } : amount('Par jour', s.read / s.days, s), lu];
    case 'machine': {
      const line = bigDayLine(s.unit);
      return [count(s.unit === 'pages' ? `Jours à +${line} p.` : `Jours à +${line} %`, s.daily.filter((d) => d.pages >= line).length), lu];
    }
    case 'fourmi':
      return [amount('Par jour', s.read / s.readingDays, s), lu];
    case 'couette':
      return [{ label: 'Le week-end', value: String(share(s.weekdays[5] + s.weekdays[6], s)), unit: '%' }, lu];
    case 'phenix': {
      const weeks = Math.round(s.longestPause / 7);
      return [weeks >= 2 ? { label: 'Pause', value: String(weeks), unit: 'sem.' } : inDays('Pause', s.longestPause), inDays('Fini en', s.afterPause)];
    }
  }
}

/** Au dos : quatre chiffres qui racontent le personnage, jamais ceux de la face */
export function profileBack(s: WrappedStats): CardStat[] {
  switch (s.profile.key) {
    case 'chouette':
      return [
        { label: 'Heure phare', value: String(s.peakHour), unit: 'h' },
        count('Nuits lues', s.nights),
        amount('Grosse nuit', s.bigNight, s),
        amount('Après minuit', sum(s.hours.slice(0, 4)), s),
      ];
    case 'chrono':
      return [
        faster(s) >= 2 ? amount('Par jour', s.read / s.days, s) : count('Séances', s.sessions),
        amount('Gros jour', s.bigDay.pages, s),
        s.usualDays ? inDays('D’habitude', s.usualDays) : count('Jours lus', s.readingDays),
        amount('Grosse séance', s.bigSession, s),
      ];
    case 'machine':
      return [
        amount('Gros jour', s.bigDay.pages, s),
        amount('Grosse séance', s.bigSession, s),
        amount('Par jour', s.read / s.readingDays, s),
        count('Séances', s.sessions),
      ];
    case 'fourmi':
      return [
        inDays('Série', s.longestStreak),
        count('Jours lus', s.readingDays),
        inDays('Sans lire', s.days - s.readingDays),
        count('Séances', s.sessions),
      ];
    case 'couette':
      return [
        amount('Samedis', s.weekdays[5], s),
        amount('Dimanches', s.weekdays[6], s),
        count('Week-ends', s.weekends),
        amount('En semaine', sum(s.weekdays.slice(0, 5)), s),
      ];
    case 'phenix': {
      const back = s.comeback ? shortDate(s.comeback).split(' ') : null;
      return [
        amount('Avant la pause', s.beforePause, s),
        back ? { label: 'Retour le', value: back[0], unit: back[1] } : count('Jours lus', s.readingDays),
        amount('Après', s.read - s.beforePause, s),
        count('Jours lus', s.readingDays),
      ];
    }
  }
}
