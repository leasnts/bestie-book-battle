/**
 * Les diapos du récap de fin de livre (#258), une par moment :
 * fini → en combien de jours → le plus gros jour → le carnet → le groupe
 * encore dedans → le profil → la note → le partage (WrappedShare).
 *
 * Chaque diapo naît quand on y arrive : ses animations repartent de zéro.
 * Un mot d'accent par écran, en Welcome Valentines ; les unités (jours, pages,
 * notes) en mot fantôme collé sous le chiffre. Jamais de fond blanc : rouge,
 * chocolat, beurre ou l'aquarelle de l'onboarding (Lea, 2026-12-03). Le contenu
 * se centre dans la hauteur, rien n'est collé sous l'en-tête.
 */

import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, Keyframe } from 'react-native-reanimated';
import Button3D from '../Button3D';
import NoteSticker from '../ui/NoteSticker';
import { InkStamp } from '../ui/Stamp';
import { StitchBorder } from '../ui/Stitch';
import { AccentUnit } from '../ui/AccentWord';
import { AVATAR_ROUND, PersonThread } from '../ui/LeaderboardSection';
import { DaysRow, WEEKDAYS, WeekdayRow, addDays } from '../ui/StreakDays';
import type { BookWrapped, WrappedMate } from '../../hooks/useBookWrapped';
import { colors, fonts, lowki, postIt, postItDeepOf } from '../../utils/constants';
import { dayName, dayRange, ratingLabel, startOfDay } from '../../utils/wrapped';
import CardPack, { FLIP_AFTER_OPEN } from './CardPack';
import RatingStars from './RatingStars';
import { CREAM, CREAM_FILL, GhostWord, INK, slam, useCountUp, rise, appear, EASE } from './parts';

/** Le bas de l'en-tête (barres, livre, croix), dans le repère des diapos */
export const HEADER = 112;
/** L'air entre l'en-tête et le titre de chaque diapo */
const TITLE_TOP = 20;
const AVATAR_SIZE = 32;

/**
 * Une diapo : son titre TOUJOURS à la même place, juste sous l'en-tête, pour
 * que l'œil n'ait jamais à le chercher (Lea, 2026-12-04) ; le contenu dessous.
 * `title` à null garde la place vide (la pochette fermée n'a pas de titre).
 */
function Frame({
  title,
  color,
  titleDelay = 0,
  children,
  bottom = 40,
}: {
  title: string | null;
  color: string;
  titleDelay?: number;
  children: React.ReactNode;
  bottom?: number;
}) {
  return (
    <View style={[styles.frame, { paddingBottom: bottom }]}>
      <View style={styles.titleSpot}>
        {title !== null && (
          <Animated.Text entering={rise(titleDelay)} style={[styles.kicker, { color }]}>
            {title}
          </Animated.Text>
        )}
      </View>
      {children}
    </View>
  );
}

/** Le papier crème des cases d'info posées sur un fond foncé (le calendrier, le groupe) */
function Paper({ children, style }: { children: React.ReactNode; style?: object }) {
  return (
    <View style={[styles.paper, style]}>
      <LinearGradient colors={['#fffdf8', '#f3e9d8']} style={StyleSheet.absoluteFill} />
      <StitchBorder radius={22} inset={7} />
      {children}
    </View>
  );
}

/** Le chiffre géant, son mot fantôme collé dessous */
function Figure({ value, word, color, delay = 0 }: { value: number; word: string; color: string; delay?: number }) {
  const n = useCountUp(value, delay);
  // 4 chiffres et plus : plus petit, pour tenir dans l'écran
  const digits = String(value).length;
  const size = digits <= 2 ? 168 : digits === 3 ? 150 : 112;
  const line = size * 1.06;
  return (
    <Animated.View entering={FadeIn.duration(600).delay(delay).easing(EASE)} style={{ height: line + size * 0.3 }}>
      <Text style={[styles.figureText, { color, fontSize: size, lineHeight: line }]}>{n}</Text>
      <GhostWord word={word} size={size * 0.52} color={color} style={{ left: size * 0.55, top: line - size * 0.42 }} />
    </Animated.View>
  );
}

// ─── Lu en 12 jours ─────────────────────────────────────────────────────────
/** YYYY-MM-DD d'un jour, à l'heure d'ici */
const keyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** 6 semaines au plus : au-delà, les dernières */
const MAX_WEEKS = 6;
const PAPER_PAD = 14;

/**
 * Le calendrier de la lecture, dans la langue de /streak (StreakDays) : les
 * jours lus à la suite sur un ruban rouge, la flamme sur le premier jour de
 * chaque série. Les semaines du lundi au dimanche ; hors de la lecture, vide.
 */
function ReadingCalendar({ data }: { data: BookWrapped }) {
  const s = data.stats!;
  const { width } = useWindowDimensions();
  const cell = (width - 48 - PAPER_PAD * 2) / 7;
  const first = keyOf(s.firstDay);
  const last = keyOf(s.lastDay);
  const read = new Set(s.daily.filter((d) => d.pages > 0).map((d) => keyOf(d.day)));
  // Le lundi de la semaine du dernier jour, puis on remonte
  const lastMonday = addDays(last, -((s.lastDay.getDay() + 6) % 7));
  let monday = addDays(first, -((s.firstDay.getDay() + 6) % 7));
  const earliest = addDays(lastMonday, -7 * (MAX_WEEKS - 1));
  if (monday < earliest) monday = earliest;
  const weeks: (string | null)[][] = [];
  for (let m = monday; m <= lastMonday; m = addDays(m, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(m, i)).map((d) => (d >= first && d <= last ? d : null)));
  }
  return (
    <Animated.View entering={rise(900)}>
      <Paper style={{ paddingHorizontal: PAPER_PAD, paddingVertical: 12 }}>
        <WeekdayRow letters={WEEKDAYS} cellWidth={cell} />
        {weeks.map((days, r) => (
          <Animated.View key={r} entering={FadeIn.duration(500).delay(1100 + r * 110).easing(EASE)}>
            <DaysRow days={days} cellWidth={cell} today={addDays(last, 1)} read={read} saved={new Set()} lit />
          </Animated.View>
        ))}
      </Paper>
    </Animated.View>
  );
}

export function DaysSlide({ data }: { data: BookWrapped }) {
  const s = data.stats!;
  const off = s.days - s.readingDays;
  const pause = off === 0 ? 'sans un jour de pause' : off === 1 ? '1 seul jour sans' : `${off} jours sans`;
  return (
    <Frame title="Lu en" color={CREAM}>
      <Figure value={s.days} word={s.days > 1 ? 'jours' : 'jour'} color={CREAM} delay={300} />
      <ReadingCalendar data={data} />
      <Animated.Text entering={rise(1700)} style={[styles.sub, styles.after, { color: CREAM }]}>
        {`${dayRange(s.firstDay, s.lastDay)},\n${pause}`}
      </Animated.Text>
    </Frame>
  );
}

// ─── Ton plus gros jour ─────────────────────────────────────────────────────
const growUp = (delay: number) =>
  new Keyframe({ 0: { transform: [{ scaleY: 0 }] }, 100: { transform: [{ scaleY: 1 }], easing: EASE } })
    .duration(900)
    .delay(delay);

const DAY = 86_400_000;
const WEEK_LETTERS = 'LMMJVSD'.split('');

export function BigDaySlide({ data }: { data: BookWrapped }) {
  const s = data.stats!;
  // La semaine du gros jour, du lundi au dimanche : les vrais chiffres de chaque jour
  const big = startOfDay(s.bigDay.day);
  const monday = new Date(big.getTime() - ((big.getDay() + 6) % 7) * DAY);
  const byDay = new Map(s.daily.map((d) => [startOfDay(d.day).getTime(), d.pages]));
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = startOfDay(new Date(monday.getTime() + i * DAY + DAY / 2));
    return { pages: byDay.get(day.getTime()) ?? 0, big: day.getTime() === big.getTime() };
  });
  const max = Math.max(...week.map((d) => d.pages), 1);
  const unit = data.unit === 'pages' ? 'pages' : '%';
  return (
    <Frame title="Ton plus gros jour" color={CREAM}>
      <View style={styles.dayStamp}>
        <InkStamp label={dayName(s.bigDay.day)} delay={500} entering={slam(500)} angle={-5} big color={CREAM} style={styles.inFlow} />
      </View>
      <Figure value={s.bigDay.pages} word={unit} color={CREAM} delay={1100} />
      <View style={styles.week}>
        {week.map((d, i) => {
          const h = d.pages > 0 ? Math.max(14, (d.pages / max) * 130) : 6;
          return (
            <View key={i} style={styles.weekCol}>
              {d.pages > 0 && (
                <Animated.Text entering={FadeIn.duration(600).delay(2300 + i * 70).easing(EASE)} style={[styles.weekValue, d.big && styles.weekValueBig]}>
                  {d.pages}
                </Animated.Text>
              )}
              <Animated.View entering={growUp(1900 + i * 70)} style={[styles.weekBar, { height: h }]}>
                <LinearGradient
                  colors={d.big ? CREAM_FILL : ['rgba(255,240,230,0.36)', 'rgba(255,240,230,0.2)']}
                  style={StyleSheet.absoluteFill}
                />
              </Animated.View>
              <Text style={[styles.weekLetter, d.big && styles.weekValueBig]}>{WEEK_LETTERS[i]}</Text>
            </View>
          );
        })}
      </View>
    </Frame>
  );
}

// ─── Ton carnet ─────────────────────────────────────────────────────────────
/** La note arrive d'en haut, de travers, et se colle sur la page */
const stickOn = (delay: number) =>
  new Keyframe({
    0: { opacity: 0, transform: [{ translateY: -70 }, { rotate: '-12deg' }, { scale: 1.12 }] },
    100: { opacity: 1, transform: [{ translateY: 0 }, { rotate: '-4deg' }, { scale: 1 }], easing: EASE },
  })
    .duration(900)
    .delay(delay);

const STICKER = { width: 300, height: 200 };
const EMOJI_TILT = [-14, 9, -6, 12, -10, 6];

export function NotesSlide({ data }: { data: BookWrapped }) {
  const top = data.notes.top;
  const deep = top ? postItDeepOf(top.color) : null;
  const emojis = top?.emojis.slice(0, 5) ?? [];
  const more = (top?.emojis.length ?? 0) - emojis.length;
  // La note se lit en entier : l'autocollant grandit avec elle, le texte
  // rapetisse un peu quand elle est longue
  const [height, setHeight] = useState(STICKER.height);
  const length = top?.text.length ?? 0;
  const textSize = length > 260 ? styles.stickerTextLong : length > 130 ? styles.stickerTextMid : null;
  return (
    <Frame title="Ton carnet" color={CREAM}>
      <Figure value={data.notes.count} word={data.notes.count > 1 ? 'notes' : 'note'} color={CREAM} delay={300} />
      {top ? (
        <Animated.View entering={stickOn(1500)} style={[styles.sticker, { height }]}>
          <View style={StyleSheet.absoluteFill}>
            <NoteSticker
              id="wrappedTop"
              color={top.color}
              width={STICKER.width}
              height={height}
              maxBase={96}
              corner="bottom-right"
              watermark={top.category.toLowerCase().replace(/[’']/g, '')}
              watermarkInset={22}
            />
          </View>
          <View
            style={[styles.stickerBody, emojis.length > 0 && styles.stickerBodyEmojis]}
            onLayout={(e) => setHeight(Math.max(STICKER.height, Math.ceil(e.nativeEvent.layout.height)))}
          >
            <Text style={[styles.stickerMeta, deep && { color: deep.page }]}>
              {[top.category, top.page !== null ? `p. ${top.page}` : null].filter(Boolean).join(' · ')}
            </Text>
            <Text style={[styles.stickerText, textSize]}>
              {top.text}
            </Text>
          </View>
          {emojis.length > 0 && (
            <View style={styles.emojis}>
              {emojis.map((e, i) => (
                <Animated.Text
                  key={i}
                  entering={slam(2350 + i * 160)}
                  style={[styles.emoji, { transform: [{ rotate: `${EMOJI_TILT[i % EMOJI_TILT.length]}deg` }] }]}
                >
                  {e}
                </Animated.Text>
              ))}
              {more > 0 && (
                <Animated.View entering={slam(2350 + emojis.length * 160)} style={styles.moreChip}>
                  <LinearGradient colors={CREAM_FILL} style={StyleSheet.absoluteFill} />
                  <Text style={styles.moreText}>{`+${more}`}</Text>
                </Animated.View>
              )}
            </View>
          )}
        </Animated.View>
      ) : (
        // Pas de note à mettre en avant : la pile du carnet
        <View style={styles.pile}>
          {[postIt.rose, postIt.jaune, postIt.bleu].map((c, i) => (
            <Animated.View
              key={c}
              entering={slam(1400 + i * 180)}
              style={[styles.pileItem, { left: 40 + i * 70, top: i % 2 ? 18 : 0, transform: [{ rotate: `${[-10, 6, -4][i]}deg` }] }]}
            >
              <NoteSticker id={`pile${i}`} color={c} size={96} />
            </Animated.View>
          ))}
        </View>
      )}
    </Frame>
  );
}

// ─── Ton groupe est encore dedans ───────────────────────────────────────────
const DEFAULT_AVATAR = require('../../assets/images/profile_picture_default.png');

/**
 * Une ligne de la case Progression de l'accueil (LeaderboardSection), à
 * l'identique : [avatar] [prénom … %], et dessous le fil encré jusqu'au % de
 * la personne, fini par un nœud. Moi en rouge.
 */
function MateLine({ mate, me, i }: { mate: WrappedMate; me: boolean; i: number }) {
  const pct = useCountUp(mate.percent, 700 + i * 140, 900);
  return (
    <Animated.View entering={rise(500 + i * 140)} style={styles.mate} accessible accessibilityLabel={`${mate.name}, ${mate.percent} pour cent`}>
      <Image
        source={mate.photo ? { uri: mate.photo } : DEFAULT_AVATAR}
        style={[styles.avatar, { borderRadius: AVATAR_SIZE * AVATAR_ROUND }]}
        contentFit="cover"
      />
      <View style={styles.mateBody}>
        <View style={styles.mateRow}>
          <Text style={[styles.mateName, me && styles.mateMe]} numberOfLines={1}>
            {me ? 'Toi' : mate.name}
          </Text>
          <Text style={[styles.matePct, me && styles.mateMe]}>
            {pct}
            <AccentUnit size={13} color={me ? colors.accent : colors.textPrimary}>
              %
            </AccentUnit>
          </Text>
        </View>
        <PersonThread percent={mate.percent} me={me} />
      </View>
    </Animated.View>
  );
}

export function GroupSlide({ data }: { data: BookWrapped }) {
  const solo = data.mates.length === 1 ? data.mates[0] : null;
  const rows = [...(data.me ? [{ mate: data.me, me: true }] : []), ...data.mates.map((mate) => ({ mate, me: false }))];
  return (
    <Frame title="Ton groupe" color={CREAM}>
      <Animated.View entering={rise(300)}>
        <Paper style={styles.group}>
          {rows.map((r, i) => (
            <MateLine key={r.mate.id} mate={r.mate} me={r.me} i={i} />
          ))}
        </Paper>
      </Animated.View>
      <Animated.Text entering={rise(1200)} style={[styles.sub, styles.after, { color: CREAM }]}>
        {solo ? `${solo.name} est encore dedans,\npas de spoil` : 'Iels sont encore dedans,\npas de spoil'}
      </Animated.Text>
    </Frame>
  );
}

// ─── Sur ce livre, t'étais… ─────────────────────────────────────────────────
export function ProfileSlide({ data, onNext }: { data: BookWrapped; onNext: () => void }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setDone(true), FLIP_AFTER_OPEN + 3200);
    return () => clearTimeout(t);
  }, [open]);
  return (
    <Frame title={open ? 'Sur ce livre, t’étais' : null} titleDelay={FLIP_AFTER_OPEN + 300} color={CREAM} bottom={0}>
      {/* La carte retournée, le tampon posé : un toucher à côté passe à la suite,
          un toucher sur la carte la retourne */}
      {done && <Pressable style={StyleSheet.absoluteFill} onPress={onNext} accessibilityLabel="Diapo suivante" />}
      {/* Pochette fermée : pas de titre, elle parle d'elle-même */}
      <View style={styles.cardPlace}>
        <CardPack data={data} onOpen={() => setOpen(true)} />
      </View>
    </Frame>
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
  bottom,
}: {
  rating: number;
  review: string;
  onRating: (v: number) => void;
  onReview: (t: string) => void;
  onLater: () => void;
  onSave: () => void;
  saving: boolean;
  /** La zone sûre du bas : les boutons restent au-dessus de la barre d'accueil */
  bottom: number;
}) {
  return (
    // Le KeyboardAvoidingView pose son propre paddingBottom (0 sans clavier) :
    // la marge de la zone sûre va sur une vue dedans, sinon elle saute
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <Pressable style={StyleSheet.absoluteFill} onPress={Keyboard.dismiss} accessible={false} />
      <View style={[styles.rate, { paddingBottom: bottom + 12 }]} pointerEvents="box-none">
        <View style={[styles.titleSpot, styles.rateTitle]}>
          <Animated.Text entering={rise()} style={[styles.kicker, { color: INK }]}>
            À toi de noter
          </Animated.Text>
        </View>
        <View style={styles.rateBody}>
          <Animated.View entering={rise(250)} style={styles.stars}>
            <RatingStars value={rating} onChange={onRating} />
            <View style={styles.rateRow}>
              <Text style={[styles.rateValue, rating === 0 && styles.rateEmpty]}>{rating > 0 ? ratingLabel(rating) : '–'}</Text>
              <Text style={styles.rateOf}>/5</Text>
            </View>
          </Animated.View>
          <Animated.View entering={rise(450)} style={styles.review}>
            <LinearGradient colors={['#fffdf8', '#f7efdf']} style={StyleSheet.absoluteFill} />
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
        </View>
        <View style={styles.actions}>
          <Button3D variant="secondary" onPress={onLater}>
            Plus tard
          </Button3D>
          <Button3D variant="primary" onPress={onSave} loading={saving} disabled={rating === 0 && review.trim() === ''}>
            Enregistrer
          </Button3D>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFill,
  },
  frame: {
    flex: 1,
    paddingTop: HEADER + TITLE_TOP,
    paddingHorizontal: 24,
  },
  // La place du titre, la même sur toutes les diapos
  titleSpot: {
    height: 28,
    marginBottom: 12,
  },
  paper: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  group: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    gap: 18,
  },
  inFlow: {
    position: 'relative',
  },
  kicker: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 28,
  },
  sub: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    lineHeight: 23,
  },
  after: {
    marginTop: 22,
  },
  figureText: {
    fontFamily: fonts.displayHero,
    letterSpacing: -6,
  },
  finCover: {
    transform: [{ rotate: '-6deg' }],
    boxShadow: '0 24px 44px rgba(0,0,0,0.45)',
    marginLeft: 6,
  },
  calendar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 8,
  },
  calCell: {
    width: 38,
    height: 38,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calDay: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
  },
  dayStamp: {
    alignItems: 'flex-start',
    marginTop: 18,
    marginBottom: 8,
  },
  week: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 190,
    marginTop: 12,
  },
  weekCol: {
    width: 38,
    alignItems: 'center',
    gap: 8,
  },
  weekBar: {
    width: 34,
    borderRadius: 12,
    overflow: 'hidden',
    transformOrigin: 'bottom',
  },
  weekValue: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    color: 'rgba(255,240,230,0.7)',
  },
  weekValueBig: {
    color: CREAM,
    fontFamily: fonts.bodyExtraBold,
  },
  weekLetter: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: 'rgba(255,240,230,0.7)',
  },
  sticker: {
    width: STICKER.width,
    height: STICKER.height,
    alignSelf: 'center',
    marginTop: 18,
    boxShadow: '0 18px 34px rgba(0,0,0,0.35)',
    borderRadius: 24,
  },
  stickerBody: {
    padding: 24,
    gap: 10,
  },
  stickerMeta: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    color: '#775046',
  },
  stickerBodyEmojis: {
    paddingBottom: 34,
  },
  stickerText: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 28,
    color: INK,
  },
  stickerTextMid: {
    fontSize: 18,
    lineHeight: 24,
  },
  stickerTextLong: {
    fontSize: 15,
    lineHeight: 21,
  },
  emojis: {
    position: 'absolute',
    right: 8,
    bottom: -22,
    flexDirection: 'row',
    alignItems: 'center',
  },
  emoji: {
    fontSize: 34,
    marginLeft: -6,
  },
  moreChip: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 14,
    overflow: 'hidden',
    justifyContent: 'center',
    marginLeft: 4,
  },
  moreText: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 13,
    color: INK,
  },
  pile: {
    height: 140,
    marginTop: 18,
  },
  pileItem: {
    position: 'absolute',
    boxShadow: '0 10px 20px rgba(0,0,0,0.3)',
    borderRadius: 24,
  },
  mate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
  },
  mateBody: {
    flex: 1,
    minWidth: 0,
    gap: 8,
  },
  mateRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  mateName: {
    flexShrink: 1,
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: colors.textSecondary,
  },
  mateMe: {
    fontFamily: fonts.bodyExtraBold,
    color: colors.accent,
  },
  matePct: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  cardPlace: {
    alignItems: 'center',
  },
  rate: {
    flex: 1,
    paddingTop: HEADER + TITLE_TOP,
    paddingHorizontal: 16,
  },
  // Le titre aligné sur celui des autres diapos (marge de 24)
  rateTitle: {
    marginLeft: 8,
  },
  rateBody: {
    flex: 1,
    gap: 26,
  },
  stars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
  },
  rateValue: {
    fontFamily: fonts.display,
    fontSize: 30,
    letterSpacing: -0.6,
    color: INK,
  },
  rateEmpty: {
    opacity: 0.4,
  },
  rateOf: {
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    color: '#775046',
  },
  review: {
    height: 170,
    borderRadius: 20,
    overflow: 'hidden',
  },
  reviewInput: {
    flex: 1,
    padding: 22,
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 24,
    color: INK,
    textAlignVertical: 'top',
  },
  actions: {
    gap: 12,
  },
});
