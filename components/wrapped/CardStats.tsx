/**
 * CardStats — le dos de la carte de profil dans le récap (#261), sur la
 * structure du dos des cartes Spotify : le nom, qui est ce personnage, une
 * couture, quatre chiffres en grille, et le livre en bas (leur « top song »).
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fonts } from '../../utils/constants';
import { shortDate } from '../../utils/wrapped';
import { keepLinesTogether } from '../../utils/lineBreaks';
import type { BookWrapped } from '../../hooks/useBookWrapped';
import { BACK_PAD, CARD, StatBlock, type CardStat } from '../cards/CollectibleCard';
import { CoverImage } from '../ui/BookCover';
import Svg, { Line } from 'react-native-svg';
import { CREAM } from './parts';

const WIDTH = CARD.width - BACK_PAD.left - BACK_PAD.right;

export default function CardStats({ data }: { data: BookWrapped }) {
  const stats = data.stats!;
  const pct = stats.unit === '%';
  const big = Math.round(stats.bigDay.pages);
  const notes = data.notes.count;
  const grid: CardStat[] = [
    { label: 'Commencé le', value: shortDate(stats.firstDay) },
    pct ? { label: 'Jours de lecture', value: String(stats.readingDays) } : { label: 'Pages', value: String(Math.round(stats.read)) },
    { label: 'Gros jour', value: pct ? `${big} %` : `${big} p.` },
    { label: notes > 1 ? 'Notes' : 'Note', value: String(notes) },
  ];
  return (
    <View style={styles.wrap} pointerEvents="none">
      <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit>
        {stats.profile.name}
      </Text>
      <Text style={styles.about}>{keepLinesTogether(stats.profile.about)}</Text>
      <Svg width={WIDTH} height={4} style={styles.rule}>
        <Line x1={2} y1={2} x2={WIDTH - 2} y2={2} stroke="rgba(251,243,234,0.45)" strokeWidth={2} strokeLinecap="round" strokeDasharray="0 6" />
      </Svg>
      <View style={styles.grid}>
        {grid.map((s, i) => (
          <View key={i} style={styles.cell}>
            <StatBlock stat={s} size={26} />
          </View>
        ))}
      </View>

      <View style={styles.book}>
        {data.cover && <CoverImage uri={data.cover} style={styles.cover} />}
        <View style={styles.bookWords}>
          <Text style={styles.bookLabel}>LE LIVRE</Text>
          <Text style={styles.title} numberOfLines={2}>
            {keepLinesTogether(data.book.book_title)}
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
    position: 'absolute',
    left: BACK_PAD.left,
    right: BACK_PAD.right,
    top: 0,
    bottom: 0,
    paddingTop: 30,
  },
  name: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.8,
    color: CREAM,
  },
  about: {
    marginTop: 8,
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 18,
    color: 'rgba(251,243,234,0.75)',
  },
  rule: {
    marginTop: 20,
  },
  grid: {
    marginTop: 18,
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 18,
  },
  cell: {
    width: '50%',
    paddingRight: 10,
    flexDirection: 'row',
  },
  book: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  cover: {
    width: 52,
    height: 78,
    borderRadius: 4,
  },
  bookWords: {
    flex: 1,
  },
  bookLabel: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 9.5,
    letterSpacing: 1.3,
    color: 'rgba(251,243,234,0.72)',
  },
  title: {
    marginTop: 4,
    fontFamily: fonts.bodyBold,
    fontSize: 14,
    lineHeight: 18,
    color: CREAM,
  },
  author: {
    marginTop: 2,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    color: 'rgba(251,243,234,0.6)',
  },
});
