/**
 * Le récap de fin de livre (#258) : les chiffres d'une lecture, tirés de son
 * historique de pages (`progress_history`, une ligne par page enregistrée).
 *
 * Tout est calculé à l'heure du téléphone : un soir à 23 h reste un soir, même
 * si la base range la ligne au lendemain en UTC.
 *
 * Le profil de lecture : UN seul par livre (Lea, 2026-12-02), un personnage
 * qu'on comprend de loin (« Sur ce livre, t'étais la chouette »).
 */

/** Une page enregistrée : quand, et combien de pages d'un coup */
export interface ReadingStep {
  at: Date;
  pages: number;
}

export type ProfileKey = 'chouette' | 'chrono' | 'machine' | 'fourmi' | 'couette' | 'phenix';

export interface WrappedProfile {
  key: ProfileKey;
  /** « La chouette » */
  name: string;
  /** Qui est ce personnage, en une phrase : on comprend de loin */
  about: string;
  /** Dans mon cas : le chiffre qui me range dans ce personnage */
  line: string;
}

/** Le portrait de chaque personnage, pareil pour tout le monde */
export const PROFILE_ABOUT: Record<ProfileKey, string> = {
  chouette: 'Lit quand tout le monde dort : une page, puis juste une autre',
  chrono: 'Ouvre un livre et ne le lâche plus avant la dernière page',
  machine: 'Avale des chapitres entiers d’une traite, rien ne l’arrête',
  fourmi: 'Un peu chaque jour, sans jamais lâcher : la régularité, c’est son truc',
  couette: 'Garde ses lectures pour le week-end, sous un plaid, sans réveil',
  phenix: 'Pose le livre, l’oublie un temps, puis revient le finir d’un coup',
};

export interface WrappedStats {
  /** Du premier au dernier jour de lecture, bornes comprises */
  days: number;
  /** Les jours où j'ai lu au moins une page */
  readingDays: number;
  firstDay: Date;
  lastDay: Date;
  /** Pages (ou % en liseuse / audio) de chaque jour, du premier au dernier */
  daily: { day: Date; pages: number }[];
  bigDay: { day: Date; pages: number };
  /** Pages lues à chaque heure, de 0 h à 23 h */
  hours: number[];
  /** Pages lues chaque jour de la semaine, du lundi au dimanche */
  weekdays: number[];
  /** La plus longue pause entre deux jours de lecture, en jours */
  longestPause: number;
  /** Combien de jours pour finir, après la plus longue pause */
  afterPause: number;
  /** Combien de jours me prend un livre d'habitude (mes autres livres finis), si je le sais */
  usualDays: number | null;
  /** Ce que j'ai lu en tout, pour la moyenne par jour */
  read: number;
  /** Combien de fois j'ai enregistré ma page (une séance de lecture) */
  sessions: number;
  /** Le plus gros bond d'une seule séance */
  bigSession: number;
  /** La plus longue série de jours lus d'affilée */
  longestStreak: number;
  /** L'heure où j'ai lu le plus de pages (0 à 23) */
  peakHour: number;
  /** Les nuits (22 h → 4 h, comptées au soir) où j'ai lu, et la plus grosse */
  nights: number;
  bigNight: number;
  /** Les week-ends où j'ai lu au moins une page */
  weekends: number;
  /** Le phénix : lu avant la pause, et le jour du retour */
  beforePause: number;
  comeback: Date | null;
  unit: 'pages' | '%';
  profile: WrappedProfile;
}

const DAY = 86_400_000;

/** Minuit, heure du téléphone */
export function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function dayIndex(first: Date, date: Date) {
  return Math.round((startOfDay(date).getTime() - first.getTime()) / DAY);
}

/** Lundi = 0 … dimanche = 6 */
function weekday(date: Date) {
  return (date.getDay() + 6) % 7;
}

/**
 * Les chiffres d'une lecture. `null` quand l'historique ne raconte pas le livre :
 * marqué « Lu » d'un coup, ou commencé à la page 300 (la page de départ ne laisse
 * pas de trace) ; le récap garde alors la fin, la note et le partage.
 */
export function wrappedStats(
  steps: ReadingStep[],
  { total, unit, usualDays }: { total: number; unit: 'pages' | '%'; usualDays: number | null },
): WrappedStats | null {
  const real = steps.filter((s) => s.pages > 0).sort((a, b) => a.at.getTime() - b.at.getTime());
  const read = real.reduce((sum, s) => sum + s.pages, 0);
  if (real.length === 0 || read < total * 0.4) return null;

  const firstDay = startOfDay(real[0].at);
  const lastDay = startOfDay(real[real.length - 1].at);
  const days = dayIndex(firstDay, lastDay) + 1;

  const perDay = new Array<number>(days).fill(0);
  const hours = new Array<number>(24).fill(0);
  const weekdays = new Array<number>(7).fill(0);
  for (const s of real) {
    perDay[dayIndex(firstDay, s.at)] += s.pages;
    hours[s.at.getHours()] += s.pages;
    weekdays[weekday(s.at)] += s.pages;
  }
  const daily = perDay.map((pages, i) => ({ day: new Date(firstDay.getTime() + i * DAY), pages }));
  const bigDay = daily.reduce((best, d) => (d.pages > best.pages ? d : best), daily[0]);
  const readingDays = perDay.filter((p) => p > 0).length;

  // La plus longue pause : des jours sans rien entre deux jours lus
  let longestPause = 0;
  let pauseEnd = 0;
  let last = 0;
  perDay.forEach((pages, i) => {
    if (pages <= 0) return;
    const gap = i - last - 1;
    if (gap > longestPause) {
      longestPause = gap;
      pauseEnd = i;
    }
    last = i;
  });
  const afterPause = longestPause > 0 ? days - pauseEnd : 0;

  const sessions = real.length;
  const bigSession = Math.max(...real.map((r) => r.pages));
  let longestStreak = 0;
  let run = 0;
  for (const pages of perDay) {
    run = pages > 0 ? run + 1 : 0;
    longestStreak = Math.max(longestStreak, run);
  }
  const peakHour = hours.indexOf(Math.max(...hours));
  // Une nuit compte pour le soir où elle commence : 1 h du matin, c'est encore la veille
  const perNight = new Map<number, number>();
  for (const r of real) {
    const h = r.at.getHours();
    if (h < 22 && h >= 4) continue;
    const evening = startOfDay(new Date(r.at.getTime() - (h < 4 ? DAY : 0))).getTime();
    perNight.set(evening, (perNight.get(evening) ?? 0) + r.pages);
  }
  const weekendSet = new Set<number>();
  for (const r of real) {
    const w = weekday(r.at);
    if (w >= 5) weekendSet.add(startOfDay(new Date(r.at.getTime() - (w - 5) * DAY)).getTime());
  }
  const beforePause = longestPause > 0 ? perDay.slice(0, pauseEnd).reduce((a, b) => a + b, 0) : 0;
  const comeback = longestPause > 0 ? new Date(firstDay.getTime() + pauseEnd * DAY) : null;

  const stats = {
    days,
    readingDays,
    firstDay,
    lastDay,
    daily,
    bigDay,
    hours,
    weekdays,
    longestPause,
    afterPause,
    usualDays,
    read,
    unit,
    sessions,
    bigSession,
    longestStreak,
    peakHour,
    nights: perNight.size,
    bigNight: Math.max(0, ...perNight.values()),
    weekends: weekendSet.size,
    beforePause,
    comeback,
  };
  const profile = pickProfile(stats, stats);
  return { ...stats, profile: { ...profile, about: PROFILE_ABOUT[profile.key] } };
}

function pickProfile(
  s: Omit<WrappedStats, 'profile'>,
  { read, unit, usualDays }: Pick<WrappedStats, 'read' | 'unit' | 'usualDays'>,
): Omit<WrappedProfile, 'about'> {
  const share = (n: number) => Math.round((n / read) * 100);
  const night = s.hours.slice(22).reduce((a, b) => a + b, 0) + s.hours.slice(0, 4).reduce((a, b) => a + b, 0);
  const weekend = s.weekdays[5] + s.weekdays[6];
  // Un « gros jour » : 100 pages, ou un cinquième du livre en liseuse / audio
  const bigLine = bigDayLine(unit);
  const bigDays = s.daily.filter((d) => d.pages >= bigLine).length;
  const unitWord = unit === 'pages' ? 'pages' : '% du livre';

  if (s.longestPause >= 10) {
    const weeks = Math.round(s.longestPause / 7);
    const pause = weeks >= 2 ? `${weeks} semaines` : `${s.longestPause} jours`;
    return {
      key: 'phenix',
      name: 'Le phénix',
      line: `Une pause de ${pause}, puis fini en ${s.afterPause} jour${s.afterPause > 1 ? 's' : ''}`,
    };
  }
  if (share(night) >= 50) {
    return {
      key: 'chouette',
      name: 'La chouette',
      line: `${share(night)} % de tes pages entre 22 h et 4 h`,
    };
  }
  if (s.days <= 5 || (usualDays && s.days * 2 <= usualDays)) {
    const faster = usualDays ? Math.round(usualDays / s.days) : 0;
    return {
      key: 'chrono',
      name: 'Le chrono',
      line:
        faster >= 2
          ? `Lu en ${s.days} jour${s.days > 1 ? 's' : ''}, ${faster}× plus vite que d'habitude`
          : `Lu en ${s.days} jour${s.days > 1 ? 's' : ''}, sans lever le nez`,
    };
  }
  if (bigDays >= 2) {
    return {
      key: 'machine',
      name: 'La machine',
      line: `${bigDays} jours à plus de ${bigLine} ${unitWord}`,
    };
  }
  if (s.days >= 7 && share(weekend) >= 60) {
    return {
      key: 'couette',
      name: 'La couette',
      line: `${share(weekend)} % de tes pages le samedi et le dimanche`,
    };
  }
  return {
    key: 'fourmi',
    name: 'La fourmi',
    line: `${s.readingDays} jours de lecture, un peu à chaque fois`,
  };
}

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const WEEKDAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

/** « 16 nov. » */
export function shortDate(date: Date) {
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** « Dimanche 23 » */
export function dayName(date: Date) {
  return `${WEEKDAYS[weekday(date)]} ${date.getDate()}`;
}

/** « du 16 au 28 nov. », « du 30 oct. au 4 nov. » */
export function dayRange(first: Date, last: Date) {
  if (first.getTime() === last.getTime()) return `le ${first.getDate()} ${MONTHS[first.getMonth()]}`;
  const sameMonth = first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear();
  return sameMonth
    ? `du ${first.getDate()} au ${last.getDate()} ${MONTHS[last.getMonth()]}`
    : `du ${first.getDate()} ${MONTHS[first.getMonth()]} au ${last.getDate()} ${MONTHS[last.getMonth()]}`;
}

/** 3.75 → « 3,75 » ; 4 → « 4 » */
export function ratingLabel(value: number) {
  return String(value).replace('.', ',');
}

/** Un « gros jour » : 100 pages, ou un cinquième du livre en liseuse / audio */
export function bigDayLine(unit: 'pages' | '%') {
  return unit === 'pages' ? 100 : 20;
}
