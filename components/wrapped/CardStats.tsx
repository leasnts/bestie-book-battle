/**
 * CardStats — le dos de la carte de profil dans le récap (#261) : mes
 * chiffres sur ce livre.
 *
 *   TES CHIFFRES
 *   ▁▁▃▅█▇▂        le graphique du personnage (heures, jours, semaine)
 *   18 h      4 h
 *   12 j    432    pour le finir · pages
 *   142     23     ton plus gros jour · notes au carnet
 *   [▮] La Révolte de la reine
 *       Morgane Moncomble
 */

import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fonts, lowki } from '../../utils/constants';
import { bigDayLine, type WrappedStats } from '../../utils/wrapped';
import type { BookWrapped } from '../../hooks/useBookWrapped';
import { CoverImage } from '../ui/BookCover';
import { CREAM } from './parts';

const HI = [lowki.butter.light, lowki.butter.dark] as const;
const LO = ['rgba(255,246,236,0.26)', 'rgba(255,246,236,0.14)'] as const;
const WEEK = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const MAX_BARS = 14;

interface Graph {
  values: number[];
  hi: boolean[];
  /** Sous les barres : toutes (la semaine), ou le début et la fin */
  labels: string[];
}

/** Regroupe des jours en au plus MAX_BARS barres, pour qu'elles restent lisibles */
function squeeze(values: number[], hi: boolean[]): { values: number[]; hi: boolean[] } {
  if (values.length <= MAX_BARS) return { values, hi };
  const size = Math.ceil(values.length / MAX_BARS);
  const out = { values: [] as number[], hi: [] as boolean[] };
  for (let i = 0; i < values.length; i += size) {
    out.values.push(values.slice(i, i + size).reduce((a, b) => a + b, 0));
    out.hi.push(hi.slice(i, i + size).some(Boolean));
  }
  return out;
}

/** Le graphique qui raconte le personnage */
function graphOf(stats: WrappedStats): Graph {
  const key = stats.profile.key;
  if (key === 'chouette') {
    // La soirée et la nuit, par tranches de 2 h, de 16 h à 6 h
    const starts = [16, 18, 20, 22, 0, 2, 4];
    return {
      values: starts.map((h) => stats.hours[h] + stats.hours[h + 1]),
      hi: starts.map((h) => h >= 22 || h < 4),
      labels: ['16 h', '6 h'],
    };
  }
  if (key === 'couette' || key === 'fourmi') {
    return {
      values: stats.weekdays,
      hi: stats.weekdays.map((v, i) => (key === 'couette' ? i >= 5 : v > 0)),
      labels: WEEK,
    };
  }
  // Jour après jour : le chrono (tout), la machine (les gros jours), le phénix (le retour)
  const daily = stats.daily.map((d) => d.pages);
  const big = bigDayLine(stats.unit);
  const back = daily.length - stats.afterPause;
  const hi = daily.map((v, i) => (key === 'machine' ? v >= big : key === 'phenix' ? i >= back : v > 0));
  const g = squeeze(daily, hi);
  return { ...g, labels: ['J1', `J${stats.days}`] };
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statLabel} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

export default function CardStats({ data }: { data: BookWrapped }) {
  const stats = data.stats!;
  const graph = graphOf(stats);
  const max = Math.max(...graph.values, 1);
  const pct = stats.unit === '%';
  const notes = data.notes.count;
  return (
    <View style={styles.wrap}>
      <Text style={styles.kicker}>TES CHIFFRES</Text>
      <View style={styles.graph}>
        {graph.values.map((v, i) => (
          <View key={i} style={[styles.bar, { height: `${Math.max(8, Math.round((v / max) * 100))}%` }]}>
            <LinearGradient colors={graph.hi[i] ? HI : LO} style={StyleSheet.absoluteFill} />
          </View>
        ))}
      </View>
      <View style={styles.labels}>
        {graph.labels.map((t, i) => (
          <Text key={i} style={styles.label}>
            {t}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        <Stat value={`${stats.days} j`} label="pour le finir" />
        <Stat value={pct ? '100 %' : String(Math.round(stats.read))} label={pct ? 'du livre' : 'pages'} />
        <Stat
          value={pct ? `${Math.round(stats.bigDay.pages)} %` : String(Math.round(stats.bigDay.pages))}
          label={pct ? 'ton plus gros jour' : 'pages ton plus gros jour'}
        />
        <Stat value={String(notes)} label={notes > 1 ? 'notes au carnet' : 'note au carnet'} />
      </View>

      <View style={styles.book}>
        {data.cover && <CoverImage uri={data.cover} style={styles.cover} />}
        <View style={styles.bookWords}>
          <Text style={styles.title} numberOfLines={2}>
            {data.book.book_title}
          </Text>
          {!!data.book.book_author && (
            <Text style={styles.author} numberOfLines={1}>
              {data.book.book_author}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
  },
  kicker: {
    marginTop: 18,
    fontFamily: fonts.bodyExtraBold,
    fontSize: 10,
    letterSpacing: 1.8,
    color: lowki.butter.light,
  },
  graph: {
    marginTop: 18,
    height: 128,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  bar: {
    flex: 1,
    borderRadius: 9,
    overflow: 'hidden',
  },
  labels: {
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    fontFamily: fonts.bodyBold,
    fontSize: 10.5,
    color: 'rgba(251,243,234,0.6)',
  },
  grid: {
    marginTop: 26,
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 18,
  },
  stat: {
    width: '50%',
    paddingRight: 10,
  },
  statValue: {
    fontFamily: fonts.display,
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.6,
    color: CREAM,
  },
  statLabel: {
    marginTop: 2,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    lineHeight: 15,
    color: 'rgba(251,243,234,0.7)',
  },
  book: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cover: {
    width: 34,
    height: 51,
    borderRadius: 4,
  },
  bookWords: {
    flex: 1,
  },
  title: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    lineHeight: 17,
    color: CREAM,
  },
  author: {
    marginTop: 2,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    color: 'rgba(251,243,234,0.6)',
  },
});
