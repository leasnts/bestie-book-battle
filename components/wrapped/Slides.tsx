/**
 * Les diapos du récap de fin de livre (#258), une par moment :
 * fini → en combien de jours → le plus gros jour → le carnet → le groupe
 * encore dedans → le profil → la note → le partage (WrappedShare).
 *
 * Chaque diapo naît quand on y arrive : ses animations repartent de zéro.
 * Un mot d'accent par écran, en Welcome Valentines ; les unités (jours, pages,
 * notes) en mot fantôme sous le chiffre.
 */

import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Keyboard, KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, Keyframe } from 'react-native-reanimated';
import Button3D from '../Button3D';
import { CoverImage } from '../ui/BookCover';
import { StitchBorder } from '../ui/Stitch';
import { ACCENT_SCALE, accentHeadroom } from '../ui/AccentWord';
import type { BookWrapped } from '../../hooks/useBookWrapped';
import { fonts, lowki } from '../../utils/constants';
import { dayName, dayRange, ratingLabel } from '../../utils/wrapped';
import ProfileCard from './ProfileCard';
import RatingStars from './RatingStars';
import { CREAM, CREAM_FILL, GhostWord, INK, slam, useCountUp } from './parts';

const TOP = 112;

function Accent({ children, size }: { children: string; size: number }) {
  return <Text style={{ fontFamily: fonts.accent, fontSize: size * ACCENT_SCALE }}>{children}</Text>;
}

/** Le chiffre géant, son mot fantôme glissé dessous */
function Figure({ value, word, color, delay = 0 }: { value: number; word: string; color: string; delay?: number }) {
  const n = useCountUp(value, delay);
  // 4 chiffres et plus : plus petit, pour tenir dans l'écran
  const digits = String(value).length;
  const size = digits <= 2 ? 168 : digits === 3 ? 150 : 112;
  return (
    <Animated.View entering={FadeIn.delay(delay)} style={styles.figure}>
      <GhostWord word={word} size={88} color={color} style={[styles.ghost, { top: size * 0.76 }]} />
      <Text style={[styles.figureText, { color, fontSize: size, lineHeight: size * 1.13 }]}>{n}</Text>
    </Animated.View>
  );
}

// ─── C'est fini ─────────────────────────────────────────────────────────────
export function FinSlide({ data }: { data: BookWrapped }) {
  return (
    <View style={styles.fill}>
      {data.cover && (
        <Animated.View entering={FadeInDown.springify().damping(14).delay(150)} style={styles.finCover}>
          <CoverImage uri={data.cover} style={styles.finCoverImage} />
        </Animated.View>
      )}
      <View style={styles.finWords}>
        <Animated.Text entering={FadeInDown.delay(700)} style={[styles.h1, accentHeadroom(44), { color: CREAM }]}>
          C’est <Accent size={44}>fini</Accent>
        </Animated.Text>
        <Animated.Text entering={FadeInDown.delay(1100)} style={[styles.sub, { color: CREAM }]}>
          {data.unit === 'pages' ? `${data.total} pages, la dernière vient de tomber` : 'La dernière page vient de tomber'}
        </Animated.Text>
      </View>
    </View>
  );
}

// ─── Lu en 12 jours ─────────────────────────────────────────────────────────
export function DaysSlide({ data }: { data: BookWrapped }) {
  const s = data.stats!;
  const off = s.days - s.readingDays;
  const pause = off === 0 ? 'sans un jour de pause' : off === 1 ? '1 seul jour sans' : `${off} jours sans`;
  const cells = s.daily.slice(-35);
  return (
    <View style={styles.fill}>
      <Animated.Text entering={FadeInDown} style={[styles.kicker, { color: INK, top: TOP }]}>
        Lu en
      </Animated.Text>
      <View style={[styles.figurePlace, { top: TOP + 30 }]}>
        <Figure value={s.days} word={s.days > 1 ? 'jours' : 'jour'} color={INK} delay={300} />
      </View>
      <View style={[styles.calendar, { top: TOP + 250 }]}>
        {cells.map((d, i) => (
          <Animated.View key={i} entering={FadeIn.delay(900 + i * 50)} style={styles.calCell}>
            <LinearGradient
              colors={d.pages > 0 ? [lowki.red.light, lowki.red.dark] : ['rgba(72,43,36,0.08)', 'rgba(72,43,36,0.05)']}
              style={StyleSheet.absoluteFill}
            />
            <Text style={[styles.calDay, { color: d.pages > 0 ? CREAM : 'rgba(72,43,36,0.45)' }]}>{d.day.getDate()}</Text>
          </Animated.View>
        ))}
      </View>
      <Animated.Text entering={FadeInDown.delay(1600)} style={[styles.sub, styles.bottomLine, { color: INK }]}>
        {`${dayRange(s.firstDay, s.lastDay)}, ${pause}`}
      </Animated.Text>
    </View>
  );
}

// ─── Ton plus gros jour ─────────────────────────────────────────────────────
const growUp = (delay: number) =>
  new Keyframe({ 0: { transform: [{ scaleY: 0 }] }, 100: { transform: [{ scaleY: 1 }] } }).duration(700).delay(delay);

export function BigDaySlide({ data }: { data: BookWrapped }) {
  const s = data.stats!;
  const days = s.daily.slice(-24);
  const max = Math.max(...days.map((d) => d.pages), 1);
  return (
    <View style={styles.fill}>
      <Animated.Text entering={FadeInDown} style={[styles.kicker, { color: CREAM, top: TOP }]}>
        Ton plus gros jour
      </Animated.Text>
      <Animated.Text entering={FadeInDown.delay(700)} style={[styles.h1, { color: CREAM, position: 'absolute', left: 24, top: TOP + 30 }]}>
        {dayName(s.bigDay.day)}
      </Animated.Text>
      <View style={[styles.figurePlace, { top: TOP + 90 }]}>
        <Figure value={s.bigDay.pages} word={data.unit === 'pages' ? 'pages' : '%'} color={CREAM} delay={1400} />
      </View>
      <View style={styles.bars}>
        {days.map((d, i) => {
          const big = d === s.bigDay || d.day.getTime() === s.bigDay.day.getTime();
          return (
            <Animated.View
              key={i}
              entering={growUp(2400 + i * 50)}
              style={[styles.bar, { height: Math.max(6, (d.pages / max) * 170) }]}
            >
              <LinearGradient
                colors={big ? CREAM_FILL : ['rgba(255,240,230,0.34)', 'rgba(255,240,230,0.2)']}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

// ─── Ton carnet ─────────────────────────────────────────────────────────────
export function NotesSlide({ data }: { data: BookWrapped }) {
  const top = data.notes.top;
  return (
    <View style={styles.fill}>
      <Animated.Text entering={FadeInDown} style={[styles.kicker, { color: INK, top: TOP }]}>
        Ton carnet
      </Animated.Text>
      <View style={[styles.figurePlace, { top: TOP + 30 }]}>
        <Figure value={data.notes.count} word={data.notes.count > 1 ? 'notes' : 'note'} color={INK} delay={300} />
      </View>
      {top && (
        <Animated.View entering={slam(1700)} style={styles.sticker}>
          <LinearGradient colors={['#fffdf8', '#f4ecdf']} style={StyleSheet.absoluteFill} />
          <StitchBorder radius={18} inset={8} />
          {top.page !== null && <Text style={styles.stickerMeta}>{`p. ${top.page}${top.reactions > 0 ? ' · la plus aimée' : ''}`}</Text>}
          <Text style={styles.stickerText} numberOfLines={4}>
            {top.text}
          </Text>
          {top.reactions > 0 && (
            <Text style={styles.stickerMeta}>{`${top.reactions} réaction${top.reactions > 1 ? 's' : ''}`}</Text>
          )}
        </Animated.View>
      )}
    </View>
  );
}

// ─── Ton groupe est encore dedans ───────────────────────────────────────────
export function GroupSlide({ data }: { data: BookWrapped }) {
  return (
    <View style={styles.fill}>
      <Animated.Text entering={FadeInDown} style={[styles.h1, styles.titleAt, accentHeadroom(30), { color: CREAM }]}>
        Ton groupe est encore <Accent size={30}>dedans</Accent>
      </Animated.Text>
      <Animated.Text entering={FadeInDown.delay(400)} style={[styles.sub, { color: CREAM, position: 'absolute', left: 24, right: 24, top: TOP + 92 }]}>
        Pas de spoil, iels arrivent
      </Animated.Text>
      <View style={[styles.mates, { top: TOP + 150 }]}>
        {data.mates.map((m, i) => (
          <Animated.View key={m.id} entering={FadeInDown.delay(700 + i * 150)} style={styles.mate}>
            <View style={styles.avatar}>
              {m.photo ? (
                <Image source={{ uri: m.photo }} style={StyleSheet.absoluteFill} contentFit="cover" />
              ) : (
                <>
                  <LinearGradient colors={[lowki.butter.light, lowki.butter.dark]} style={StyleSheet.absoluteFill} />
                  <Text style={styles.avatarLetter}>{m.name.slice(0, 1).toUpperCase()}</Text>
                </>
              )}
            </View>
            <View style={styles.mateBody}>
              <View style={styles.mateRow}>
                <Text style={styles.mateName} numberOfLines={1}>
                  {m.name}
                </Text>
                <Text style={styles.matePct}>{`${m.percent} %`}</Text>
              </View>
              <View style={styles.track}>
                <Animated.View entering={FadeIn.delay(900 + i * 150)} style={[styles.trackFill, { width: `${Math.max(4, m.percent)}%` }]}>
                  <LinearGradient colors={CREAM_FILL} style={StyleSheet.absoluteFill} />
                </Animated.View>
              </View>
            </View>
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

// ─── Sur ce livre, t'étais… ─────────────────────────────────────────────────
export function ProfileSlide({ data }: { data: BookWrapped }) {
  return (
    <View style={styles.fill}>
      <Animated.Text entering={FadeInDown} style={[styles.overline, { color: CREAM }]}>
        Sur ce livre, t’étais
      </Animated.Text>
      <View style={styles.cardPlace}>
        <ProfileCard stats={data.stats!} />
      </View>
    </View>
  );
}

// ─── À toi de noter ─────────────────────────────────────────────────────────
export function RateSlide({
  rating,
  review,
  onRating,
  onReview,
  onLater,
  onSave,
  saving,
}: {
  rating: number;
  review: string;
  onRating: (v: number) => void;
  onReview: (t: string) => void;
  onLater: () => void;
  onSave: () => void;
  saving: boolean;
}) {
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.rate}>
      <Pressable style={StyleSheet.absoluteFill} onPress={Keyboard.dismiss} accessible={false} />
      <Animated.Text entering={FadeInDown} style={[styles.h1, accentHeadroom(40), { color: INK }]}>
        À toi de <Accent size={40}>noter</Accent>
      </Animated.Text>
      <Animated.View entering={FadeInDown.delay(250)} style={styles.stars}>
        <RatingStars value={rating} onChange={onRating} />
        <View style={styles.rateRow}>
          <Text style={styles.rateValue}>{rating > 0 ? ratingLabel(rating) : '–'}</Text>
          <Text style={styles.rateOf}>sur 5</Text>
        </View>
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(450)} style={styles.review}>
        <LinearGradient colors={['#fefdfb', '#f9f6f1']} style={StyleSheet.absoluteFill} />
        <StitchBorder radius={20} inset={7} />
        <TextInput
          value={review}
          onChangeText={onReview}
          placeholder="Un mot pour t’en souvenir"
          placeholderTextColor="#8a5d51"
          multiline
          style={styles.reviewInput}
          accessibilityLabel="Ton avis sur le livre"
        />
      </Animated.View>
      <View style={styles.actions}>
        <Button3D variant="secondary" onPress={onLater}>
          Plus tard
        </Button3D>
        <Button3D variant="primary" onPress={onSave} loading={saving} disabled={rating === 0 && review.trim() === ''}>
          Enregistrer
        </Button3D>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFill,
  },
  kicker: {
    position: 'absolute',
    left: 24,
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 28,
  },
  h1: {
    fontFamily: fonts.display,
    fontSize: 38,
    lineHeight: 46,
    letterSpacing: -0.8,
  },
  titleAt: {
    position: 'absolute',
    left: 24,
    right: 24,
    top: TOP,
  },
  sub: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    lineHeight: 23,
  },
  bottomLine: {
    position: 'absolute',
    left: 24,
    right: 24,
    bottom: 120,
  },
  overline: {
    position: 'absolute',
    left: 24,
    top: 104,
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 34,
  },
  figurePlace: {
    position: 'absolute',
    left: 24,
  },
  figure: {
    height: 210,
    width: 330,
  },
  figureText: {
    fontFamily: fonts.displayHero,
    fontSize: 168,
    lineHeight: 190,
    letterSpacing: -6,
  },
  ghost: {
    left: 118,
    top: 128,
  },
  finCover: {
    position: 'absolute',
    alignSelf: 'center',
    top: 150,
    transform: [{ rotate: '-4deg' }],
    boxShadow: '0 24px 40px rgba(0,0,0,0.45)',
  },
  finCoverImage: {
    width: 180,
    height: 270,
    borderRadius: 8,
  },
  finWords: {
    position: 'absolute',
    left: 24,
    right: 24,
    top: 470,
    gap: 10,
  },
  calendar: {
    position: 'absolute',
    left: 24,
    right: 24,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  calCell: {
    width: 40,
    height: 40,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calDay: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
  },
  bars: {
    position: 'absolute',
    left: 24,
    right: 24,
    bottom: 90,
    height: 180,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 5,
  },
  bar: {
    flex: 1,
    borderRadius: 6,
    overflow: 'hidden',
    transformOrigin: 'bottom',
  },
  sticker: {
    position: 'absolute',
    left: 40,
    right: 40,
    top: TOP + 270,
    padding: 24,
    gap: 10,
    borderRadius: 22,
    overflow: 'hidden',
    transform: [{ rotate: '-3deg' }],
    boxShadow: '0 14px 30px rgba(46,27,22,0.22)',
  },
  stickerMeta: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: '#775046',
  },
  stickerText: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 28,
    color: INK,
  },
  mates: {
    position: 'absolute',
    left: 24,
    right: 24,
    gap: 18,
  },
  mate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: INK,
  },
  mateBody: {
    flex: 1,
    gap: 8,
  },
  mateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  mateName: {
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    color: CREAM,
    flexShrink: 1,
  },
  matePct: {
    fontFamily: fonts.display,
    fontSize: 16,
    color: CREAM,
  },
  track: {
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,240,230,0.2)',
    overflow: 'hidden',
  },
  trackFill: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
  },
  cardPlace: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 164,
    alignItems: 'center',
  },
  rate: {
    flex: 1,
    paddingTop: TOP,
    paddingBottom: 40,
    paddingHorizontal: 16,
    gap: 24,
  },
  stars: {
    paddingHorizontal: 8,
    gap: 14,
  },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  rateValue: {
    fontFamily: fonts.display,
    fontSize: 44,
    letterSpacing: -1,
    color: INK,
  },
  rateOf: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: '#775046',
  },
  review: {
    flex: 1,
    minHeight: 110,
    maxHeight: 240,
    borderRadius: 20,
    overflow: 'hidden',
  },
  reviewInput: {
    flex: 1,
    padding: 22,
    paddingTop: 22,
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 24,
    color: INK,
    textAlignVertical: 'top',
  },
  actions: {
    marginTop: 'auto',
    gap: 12,
  },
});
