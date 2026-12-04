/**
 * StreakDays — les jours de ma série, comme dans le calendrier de /streak :
 * une série court comme un ruban rouge léger sous ses jours, son premier jour
 * sous sa flamme (un jour lu seul aussi : c'est une série d'un jour), un jour
 * gardé par un marque-page porte le marque-page. Aujourd'hui :
 * un point sous son chiffre, et le chiffre en rouge tant qu'il n'est pas lu.
 * Les jours à venir s'effacent.
 *
 * Partagé par le mois (/streak) et la semaine de /streak-save, pour que les
 * deux parlent exactement la même langue.
 */

import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, Keyframe, LinearTransition } from 'react-native-reanimated';
import { colors, fonts, lowki } from '../../utils/constants';
import { ACCENT_SCALE } from './AccentWord';
import { BonusBookmark } from './BonusPill';

export const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
export const DAY_ROW = 44;
const DISC = 36;
// Le marque-page d'un jour gardé : aussi large qu'un disque, son bout rond
// posé pile sur le haut du disque (l'image est carrée, le marque-page fait
// 814 × 1032 dedans)
const DAY_BOOKMARK = Math.round((DISC * 1032) / 814);
/**
 * La flamme d'un premier jour de série (flamme_calendar de Lea) : un rond
 * rouge, la flamme par-dessus. Le rond se cale pile sur le disque des autres
 * jours ; les pointes dépassent au-dessus, le petit pic en dessous. Mesuré
 * sur l'image d'origine (1206 px) : rond de centre (612,5 ; 728,5), rayon 406,7.
 */
const DAY_FLAME = require('../../assets/images/streak/flame-calendar.png');
const DAY_FLAME_SIZE = DISC / 2 / (406.7 / 1206);
const DAY_FLAME_CENTER = { x: (612.5 / 1206) * DAY_FLAME_SIZE, y: (728.5 / 1206) * DAY_FLAME_SIZE };
/** Le ruban d'une série : le rouge de la charte, à peine posé */
const RIBBON = [`${lowki.red.light}24`, `${lowki.red.dark}24`] as const;
/** Sur un fond foncé : la crème, à peine posée */
const RIBBON_DARK = [lowki.red.light, lowki.red.dark] as const;

/** Le marque-page qui se pose : il descend dans sa case, sans rebond */
const BOOKMARK_DROP = FadeInDown.duration(420).easing(Easing.out(Easing.cubic));
/** Le marque-page posé, le ruban s'allonge jusqu'à lui : il se recoud */
export const BOOKMARK_LANDS = 380;
const RIBBON_JOIN = LinearTransition.delay(BOOKMARK_LANDS - 60).duration(380).easing(Easing.inOut(Easing.cubic));

/** YYYY-MM-DD, `n` jours après `day` (UTC, comme le serveur) */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().split('T')[0];
}

/** La lettre du jour de la semaine d'un jour (L, M, M, J…) */
export function weekdayOf(day: string): string {
  return WEEKDAYS[(new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7];
}

/** La rangée des lettres au-dessus des jours */
export function WeekdayRow({ letters, cellWidth, dark = false }: { letters: string[]; cellWidth: number; dark?: boolean }) {
  return (
    <View style={styles.row}>
      {letters.map((letter, i) => (
        <Text key={i} style={[styles.weekday, dark && styles.weekdayDark, { width: cellWidth }]}>
          {letter}
        </Text>
      ))}
    </View>
  );
}

interface DaysRowProps {
  /** Les jours de la rangée, YYYY-MM-DD ; null = case vide (hors du mois) */
  days: (string | null)[];
  cellWidth: number;
  today: string;
  read: Set<string>;
  saved: Set<string>;
  /** Ces jours viennent d'être gardés : leurs marque-pages descendent, le ruban se recoud */
  dropping?: string[];
  /** Ces jours attendent un marque-page (/streak-save) : le marque-page en filigrane, à sa place */
  awaiting?: string[];
  /** Toutes les flammes allumées, même celles des séries d'avant (le récap d'un livre) */
  lit?: boolean;
  /** Sur un fond foncé (le récap) : chiffres crème, ruban rouge */
  dark?: boolean;
  /**
   * Les jours apparaissent un par un dans l'ordre de lecture, à partir de
   * `at` ms, un tous les `step` ms ; le ruban se trace sous eux au même pas
   */
  reveal?: { at: number; step: number };
}

/** Le ruban qui se trace de gauche à droite */
const draw = (delay: number, duration: number) =>
  new Keyframe({
    0: { transform: [{ scaleX: 0 }] },
    100: { transform: [{ scaleX: 1 }], easing: Easing.inOut(Easing.quad) },
  })
    .duration(duration)
    .delay(delay);

/** Une rangée de jours, avec le ruban sous chaque série qui s'y suit */
export function DaysRow({ days, cellWidth, today, read, saved, dropping, awaiting, lit, dark = false, reveal }: DaysRowProps) {
  // Un jour compte dans la série s'il est lu ou gardé
  const kept = (d: string | null) => !!d && (read.has(d) || saved.has(d));
  // Le début de la série en cours (vivante tant qu'hier compte) : seule sa flamme brûle
  const current = currentRunStart(today, kept);

  return (
    <View style={styles.row}>
      {ribbons(days, kept).map(([from, to]) => (
        // Clé = le début du ruban : quand il s'allonge, c'est le même qui grandit
        <Animated.View
          key={from}
          layout={dropping?.length ? RIBBON_JOIN : undefined}
          entering={reveal ? draw(reveal.at + from * reveal.step, (to - from) * reveal.step + 260) : undefined}
          style={[
            styles.ribbon,
            reveal && styles.ribbonDraw,
            { left: from * cellWidth + (cellWidth - DISC) / 2, width: (to - from) * cellWidth + DISC },
          ]}
        >
          <LinearGradient colors={dark ? RIBBON_DARK : RIBBON} style={StyleSheet.absoluteFill} />
        </Animated.View>
      ))}
      {days.map((day, c) =>
        day ? (
          <Animated.View key={day} entering={reveal ? FadeIn.duration(320).delay(reveal.at + c * reveal.step) : undefined}>
          <DayCell
            day={day}
            width={cellWidth}
            isToday={day === today}
            future={day > today}
            read={read.has(day)}
            bonus={saved.has(day) && !read.has(day)}
            dropping={!!dropping?.includes(day)}
            awaiting={!!awaiting?.includes(day) && !saved.has(day) && !read.has(day)}
            // Le premier jour d'une série (même d'un seul jour) : la veille ne compte pas
            runStart={kept(day) && !kept(addDays(day, -1))}
            // Une série d'avant : sa flamme s'est éteinte
            past={!lit && day !== current}
            dark={dark}
          />
          </Animated.View>
        ) : (
          <View key={`empty-${c}`} style={{ width: cellWidth }} />
        ),
      )}
    </View>
  );
}

/** Le premier jour de la série en cours, ou null si elle est perdue */
function currentRunStart(today: string, kept: (d: string | null) => boolean): string | null {
  let day = kept(today) ? today : addDays(today, -1);
  if (!kept(day)) return null;
  while (kept(addDays(day, -1))) day = addDays(day, -1);
  return day;
}

/** Les colonnes [début, fin] des jours gardés qui se suivent dans une rangée */
function ribbons(days: (string | null)[], kept: (d: string | null) => boolean): [number, number][] {
  const out: [number, number][] = [];
  let start = -1;
  days.forEach((day, i) => {
    if (kept(day)) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      out.push([start, i - 1]);
      start = -1;
    }
  });
  if (start >= 0) out.push([start, days.length - 1]);
  return out;
}

interface DayCellProps {
  day: string;
  width: number;
  isToday: boolean;
  future: boolean;
  read: boolean;
  bonus: boolean;
  dropping: boolean;
  awaiting: boolean;
  runStart: boolean;
  past: boolean;
  dark?: boolean;
}

function DayCell({ day, width, isToday, future, read, bonus, dropping, awaiting, runStart, past, dark }: DayCellProps) {
  const n = Number(day.slice(8));
  const status = read ? 'lu' : bonus ? 'gardé par un marque-page' : future ? 'à venir' : isToday ? 'pas encore lu' : 'pas lu';
  return (
    <View style={[styles.cell, { width }]} accessible accessibilityLabel={`${n}${isToday ? ", aujourd'hui" : ''}, ${status}`}>
      {/* Le premier jour d'une série s'allume sous sa flamme */}
      {read && runStart && (
        <Image
          source={DAY_FLAME}
          contentFit="contain"
          style={[
            styles.dayFlame,
            past && styles.dayFlamePast,
            { left: width / 2 - DAY_FLAME_CENTER.x, top: DAY_ROW / 2 - DAY_FLAME_CENTER.y },
          ]}
        />
      )}
      {awaiting && (
        <View style={[styles.discBox, styles.ghost]}>
          <BonusBookmark size={DAY_BOOKMARK} />
        </View>
      )}
      {bonus && (
        <Animated.View entering={dropping ? BOOKMARK_DROP : undefined} style={styles.discBox}>
          <BonusBookmark size={DAY_BOOKMARK} />
        </Animated.View>
      )}
      <Text
        style={[
          styles.dayNumber,
          dark && styles.dayDark,
          read && (runStart ? styles.dayOnDisc : dark ? styles.dayReadDark : styles.dayRead),
          bonus && styles.dayOnBookmark,
          isToday && !read && styles.dayToday,
          future && styles.dayFuture,
        ]}
      >
        {n}
      </Text>
      {/* Aujourd'hui, lu ou non : un point sous le chiffre */}
      {isToday && <View style={[styles.todayDot, read && runStart && !past && styles.todayDotOnFlame]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    height: DAY_ROW,
    alignItems: 'center',
  },
  // Les jours de la semaine à la main (Welcome Valentines, à l'œil du corps 13)
  weekday: {
    textAlign: 'center',
    fontFamily: fonts.accent,
    fontSize: 13 * ACCENT_SCALE,
    color: colors.textTertiary,
  },
  ribbonDraw: {
    transformOrigin: 'left',
  },
  ribbon: {
    position: 'absolute',
    top: (DAY_ROW - DISC) / 2,
    height: DISC,
    borderRadius: DISC / 2,
    overflow: 'hidden',
  },
  cell: {
    height: DAY_ROW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Le jour qui attend son marque-page : le marque-page en filigrane, à peine là
  ghost: {
    opacity: 0.18,
  },
  dayFlame: {
    position: 'absolute',
    width: DAY_FLAME_SIZE,
    height: DAY_FLAME_SIZE,
  },
  dayFlamePast: {
    opacity: 0.4,
  },
  discBox: {
    position: 'absolute',
    width: DISC,
    height: DISC,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ translateY: (DAY_BOOKMARK - DISC) / 2 }],
  },
  dayNumber: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.textTertiary,
    fontVariant: ['tabular-nums'],
  },
  weekdayDark: {
    color: 'rgba(251,243,234,0.6)',
  },
  dayDark: {
    color: 'rgba(251,243,234,0.38)',
  },
  dayReadDark: {
    fontFamily: fonts.bodyBold,
    color: '#fbf3ea',
  },
  dayRead: {
    fontFamily: fonts.bodyBold,
    color: lowki.red.light,
  },
  dayOnDisc: {
    fontFamily: fonts.bodyBold,
    color: colors.white,
  },
  dayOnBookmark: {
    fontFamily: fonts.bodyBold,
    color: colors.white,
  },
  todayDot: {
    position: 'absolute',
    bottom: (DAY_ROW - DISC) / 2 + 4,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: lowki.red.light,
  },
  todayDotOnFlame: {
    backgroundColor: colors.white,
  },
  // Aujourd'hui, pas encore lu : le chiffre en rouge
  dayToday: {
    fontFamily: fonts.bodyBold,
    color: lowki.red.light,
  },
  dayFuture: {
    opacity: 0.4,
  },
});
