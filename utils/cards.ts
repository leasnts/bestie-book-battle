/**
 * Les cartes à collectionner (#261).
 *
 * Une carte, c'est rare : on en gagne à des moments forts (aujourd'hui, un
 * livre fini donne la carte de son profil de lecture). Les badges du
 * passeport, eux, pourront être nombreux : ce n'est pas le même objet.
 *
 * Les cartes vont par séries. Une série a un nom et un nombre de cartes
 * (N° 01/06) ; chaque carte a son illustration à l'aquarelle, son nom et son
 * portrait. Une nouvelle série = une entrée de plus dans SERIES, et ses
 * cartes : le composant CollectibleCard les dessine toutes pareil.
 */

import { PROFILE_ABOUT, type ProfileKey } from './wrapped';

export type SeriesKey = 'profils';

export interface CardSeries {
  key: SeriesKey;
  /** En haut de la carte, en petites capitales */
  label: string;
  /** Les cartes de la série, dans l'ordre de leur numéro */
  cards: string[];
}

/** Le fond de la carte : chocolat ou rouge, en dégradé */
export type CardTone = 'chocolate' | 'red';

/**
 * Chaque carte existe en 3 versions, de la plus courante à la plus rare.
 * On commence toujours par la basique ; plus on retombe sur le même profil,
 * plus sa version monte (RARITY_AT), jusqu'à la rare. 3 versions au plus.
 */
export type Rarity = 'basique' | 'doree' | 'rare';
export const RARITIES: Rarity[] = ['basique', 'doree', 'rare'];
export const RARITY_LABEL: Record<Rarity, string> = { basique: 'Basique', doree: 'Dorée', rare: 'Rare' };
/** Combien de fois il faut avoir eu le profil pour chaque version */
export const RARITY_AT: Record<Rarity, number> = { basique: 1, doree: 3, rare: 5 };

/** La version gagnée la n-ième fois qu'on a ce profil */
export function rarityFor(count: number): Rarity {
  if (count >= RARITY_AT.rare) return 'rare';
  if (count >= RARITY_AT.doree) return 'doree';
  return 'basique';
}

export interface CollectibleCardData {
  /** Unique dans toute l'app : « profils/chouette » */
  id: string;
  series: CardSeries;
  /** 1, 2… : sa place dans la série */
  number: number;
  name: string;
  /** Qui est ce personnage, pareil pour tout le monde */
  about: string;
  /** require() d'une aquarelle */
  art: number;
  tone: CardTone;
  rarity: Rarity;
}

const PROFILE_ORDER: ProfileKey[] = ['chouette', 'chrono', 'machine', 'fourmi', 'couette', 'phenix'];

export const SERIES: Record<SeriesKey, CardSeries> = {
  profils: { key: 'profils', label: 'Profil de lecture', cards: PROFILE_ORDER },
};

const PROFILE_NAMES: Record<ProfileKey, string> = {
  chouette: 'La chouette',
  chrono: 'Le chrono',
  machine: 'La machine',
  fourmi: 'La fourmi',
  couette: 'La couette',
  phenix: 'Le phénix',
};

const PROFILE_ART: Record<ProfileKey, number> = {
  chouette: require('../assets/images/cards/profil-chouette.png'),
  chrono: require('../assets/images/cards/profil-chrono.png'),
  machine: require('../assets/images/cards/profil-machine.png'),
  fourmi: require('../assets/images/cards/profil-fourmi.png'),
  couette: require('../assets/images/cards/profil-couette.png'),
  phenix: require('../assets/images/cards/profil-phenix.png'),
};

const PROFILE_STAMPS: Record<ProfileKey, number> = {
  chouette: require('../assets/images/wrapped/stamp-chouette.png'),
  chrono: require('../assets/images/wrapped/stamp-chrono.png'),
  machine: require('../assets/images/wrapped/stamp-machine.png'),
  fourmi: require('../assets/images/wrapped/stamp-fourmi.png'),
  couette: require('../assets/images/wrapped/stamp-couette.png'),
  phenix: require('../assets/images/wrapped/stamp-phenix.png'),
};

/** Le tampon aquarelle du personnage, posé sur la carte dans le récap */
export const profileStamp = (key: ProfileKey) => PROFILE_STAMPS[key];

/** Carte rouge pour ces deux-là, chocolat sinon (le fond du récap prend l'autre) */
export const RED_PROFILES: ProfileKey[] = ['chrono', 'fourmi'];

/** La carte d'un profil de lecture */
export function profileCard(key: ProfileKey, rarity: Rarity = 'basique'): CollectibleCardData {
  const series = SERIES.profils;
  return {
    id: `${series.key}/${key}`,
    series,
    number: series.cards.indexOf(key) + 1,
    name: PROFILE_NAMES[key],
    about: PROFILE_ABOUT[key],
    art: PROFILE_ART[key],
    tone: RED_PROFILES.includes(key) ? 'red' : 'chocolate',
    rarity,
  };
}

/** « N° 01/06 » */
export function cardNumber(card: CollectibleCardData): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `N° ${pad(card.number)}/${pad(card.series.cards.length)}`;
}
