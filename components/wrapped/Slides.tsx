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
import { Keyboard, KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  Keyframe,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';
import Button3D from '../Button3D';
import { CoverImage } from '../ui/BookCover';
import NoteSticker from '../ui/NoteSticker';
import { InkStamp } from '../ui/Stamp';
import { StitchBorder } from '../ui/Stitch';
import { ACCENT_SCALE, accentHeadroom } from '../ui/AccentWord';
import type { BookWrapped, WrappedMate } from '../../hooks/useBookWrapped';
import { fonts, lowki, postIt, postItDeepOf } from '../../utils/constants';
import { dayName, dayRange, ratingLabel, startOfDay } from '../../utils/wrapped';
import Confetti from './Confetti';
import CardPack, { FLIP_AFTER_OPEN } from './CardPack';
import RatingStars from './RatingStars';
import { CREAM, CREAM_FILL, GhostWord, INK, slam, useCountUp, rise, appear, EASE } from './parts';

/** Le bas de l'en-tête (barres, livre, croix), dans le repère des diapos */
export const HEADER = 112;

function Accent({ children, size }: { children: string; size: number }) {
  return <Text style={{ fontFamily: fonts.accent, fontSize: size * ACCENT_SCALE }}>{children}</Text>;
}

/** Une diapo : son contenu centré entre l'en-tête et le bas */
function Centered({ children, bottom = 40 }: { children: React.ReactNode; bottom?: number }) {
  return <View style={[styles.centered, { paddingBottom: bottom }]}>{children}</View>;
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

// ─── C'est fini ─────────────────────────────────────────────────────────────
export function FinSlide({ data }: { data: BookWrapped }) {
  return (
    <View style={styles.fill}>
      <Centered>
        <View style={styles.finCoverRow}>
          {data.cover && (
            <Animated.View entering={rise(150, 900)} style={styles.finCover}>
              <CoverImage uri={data.cover} style={styles.finCoverImage} />
              <InkStamp label="Lu" delay={1500} entering={slam(1500)} angle={-14} big color={CREAM} style={styles.finStamp} />
            </Animated.View>
          )}
        </View>
        <View style={styles.finWords}>
          <Animated.Text entering={rise(800)} style={[styles.kicker, { color: lowki.butter.light }]}>
            Bravo, t’as tout lu
          </Animated.Text>
          <Animated.Text entering={rise(950)} style={[styles.hero, accentHeadroom(56), { color: CREAM }]}>
            C’est <Accent size={56}>fini</Accent>
          </Animated.Text>
          <Animated.Text entering={rise(1250)} style={[styles.sub, { color: CREAM }]}>
            {data.unit === 'pages' ? `${data.total} pages,\nla dernière vient de tomber` : 'La dernière page\nvient de tomber'}
          </Animated.Text>
        </View>
      </Centered>
      <Confetti x={150} y={300} delay={600} />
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
    <Centered>
      <Animated.Text entering={rise()} style={[styles.kicker, { color: INK }]}>
        Lu en
      </Animated.Text>
      <Figure value={s.days} word={s.days > 1 ? 'jours' : 'jour'} color={INK} delay={300} />
      <View style={styles.calendar}>
        {cells.map((d, i) => (
          <Animated.View key={i} entering={appear(900 + i * 35)} style={styles.calCell}>
            <LinearGradient
              colors={d.pages > 0 ? [lowki.red.light, lowki.red.dark] : ['rgba(72,43,36,0.12)', 'rgba(72,43,36,0.08)']}
              style={StyleSheet.absoluteFill}
            />
            <Text style={[styles.calDay, { color: d.pages > 0 ? CREAM : 'rgba(72,43,36,0.5)' }]}>{d.day.getDate()}</Text>
          </Animated.View>
        ))}
      </View>
      <Animated.Text entering={rise(1300 + cells.length * 35)} style={[styles.sub, styles.after, { color: INK }]}>
        {`${dayRange(s.firstDay, s.lastDay)},\n${pause}`}
      </Animated.Text>
    </Centered>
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
    <Centered>
      <Animated.Text entering={rise()} style={[styles.kicker, { color: CREAM }]}>
        Ton plus gros jour
      </Animated.Text>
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
    </Centered>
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
  return (
    <Centered>
      <Animated.Text entering={rise()} style={[styles.kicker, { color: CREAM }]}>
        Ton carnet
      </Animated.Text>
      <Figure value={data.notes.count} word={data.notes.count > 1 ? 'notes' : 'note'} color={CREAM} delay={300} />
      {top ? (
        <Animated.View entering={stickOn(1500)} style={styles.sticker}>
          <View style={StyleSheet.absoluteFill}>
            <NoteSticker
              id="wrappedTop"
              color={top.color}
              width={STICKER.width}
              height={STICKER.height}
              maxBase={96}
              corner="bottom-right"
              watermark={top.category.toLowerCase().replace(/[’']/g, '')}
              watermarkInset={22}
            />
          </View>
          <View style={styles.stickerBody}>
            <Text style={[styles.stickerMeta, deep && { color: deep.page }]}>
              {[top.category, top.page !== null ? `p. ${top.page}` : null].filter(Boolean).join(' · ')}
            </Text>
            <Text style={styles.stickerText} numberOfLines={4}>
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
    </Centered>
  );
}

// ─── Ton groupe est encore dedans ───────────────────────────────────────────
function Avatar({ mate, size }: { mate: WrappedMate; size: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      {mate.photo ? (
        <Image source={{ uri: mate.photo }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <>
          <LinearGradient colors={[lowki.butter.light, lowki.butter.dark]} style={StyleSheet.absoluteFill} />
          <Text style={[styles.avatarLetter, { fontSize: size * 0.42 }]}>{mate.name.slice(0, 1).toUpperCase()}</Text>
        </>
      )}
    </View>
  );
}

const fillRight = (delay: number) =>
  new Keyframe({ 0: { transform: [{ scaleX: 0 }] }, 100: { transform: [{ scaleX: 1 }], easing: EASE } })
    .duration(900)
    .delay(delay);

function MateRow({ mate, i }: { mate: WrappedMate; i: number }) {
  const pct = useCountUp(mate.percent, 900 + i * 180, 900);
  return (
    <View style={styles.mate}>
      <Animated.View entering={appear(600 + i * 180)}>
        <Avatar mate={mate} size={56} />
      </Animated.View>
      <Animated.View entering={rise(700 + i * 180)} style={styles.mateBody}>
        <View style={styles.mateRow}>
          <Text style={styles.mateName} numberOfLines={1}>
            {mate.name}
          </Text>
          <Text style={styles.matePct}>{`${pct} %`}</Text>
        </View>
        <View style={styles.track}>
          <Animated.View entering={fillRight(900 + i * 180)} style={[styles.trackFill, { width: `${Math.max(4, mate.percent)}%` }]}>
            <LinearGradient colors={CREAM_FILL} style={StyleSheet.absoluteFill} />
          </Animated.View>
        </View>
      </Animated.View>
    </View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const RING = 196;
const RING_W = 10;

/** Une seule personne encore dedans : sa photo en grand, son avancée en anneau */
function SoloMate({ mate }: { mate: WrappedMate }) {
  const r = (RING - RING_W) / 2;
  const length = 2 * Math.PI * r;
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(1000, withTiming(mate.percent / 100, { duration: 1400, easing: EASE }));
  }, [mate.percent, p]);
  const ring = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - p.value) }));
  const pct = useCountUp(mate.percent, 1000, 1300);
  return (
    <View style={styles.solo}>
      <Animated.View entering={appear(500)} style={styles.soloRing}>
        <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
          <Defs>
            <SvgGradient id="soloRing" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={lowki.butter.light} />
              <Stop offset="1" stopColor={lowki.butter.dark} />
            </SvgGradient>
          </Defs>
          <Circle cx={RING / 2} cy={RING / 2} r={r} stroke="rgba(255,240,230,0.2)" strokeWidth={RING_W} fill="none" />
          <AnimatedCircle
            cx={RING / 2}
            cy={RING / 2}
            r={r}
            stroke="url(#soloRing)"
            strokeWidth={RING_W}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${length} ${length}`}
            animatedProps={ring}
            transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
          />
        </Svg>
        <Avatar mate={mate} size={RING - RING_W * 2 - 16} />
      </Animated.View>
      <Animated.Text entering={rise(900)} style={styles.soloPct}>
        {`${pct} %`}
      </Animated.Text>
    </View>
  );
}

export function GroupSlide({ data }: { data: BookWrapped }) {
  const solo = data.mates.length === 1 ? data.mates[0] : null;
  return (
    <Centered>
      <Animated.Text entering={rise()} style={[styles.h1, accentHeadroom(34), { color: CREAM }]}>
        {solo ? `${solo.name} est encore ` : 'Ton groupe est encore '}
        <Accent size={34}>dedans</Accent>
      </Animated.Text>
      <Animated.Text entering={rise(300)} style={[styles.sub, { color: CREAM, marginTop: 8 }]}>
        {solo ? 'Pas de spoil, patience' : 'Pas de spoil, iels arrivent'}
      </Animated.Text>
      {solo ? (
        <SoloMate mate={solo} />
      ) : (
        <View style={styles.mates}>
          {data.mates.map((m, i) => (
            <MateRow key={m.id} mate={m} i={i} />
          ))}
        </View>
      )}
    </Centered>
  );
}

// ─── Sur ce livre, t'étais… ─────────────────────────────────────────────────
export function ProfileSlide({ data, onNext }: { data: BookWrapped; onNext: () => void }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!open) return;
    // La carte retournée, le tampon posé : un toucher passe à la suite
    const t = setTimeout(() => setDone(true), FLIP_AFTER_OPEN + 3200);
    return () => clearTimeout(t);
  }, [open]);
  return (
    <Centered bottom={0}>
      <View style={styles.packTitle}>
        {open ? (
          <Animated.Text key="open" entering={rise(FLIP_AFTER_OPEN + 300)} style={[styles.overline, { color: CREAM }]}>
            Sur ce livre, t’étais
          </Animated.Text>
        ) : (
          <Animated.Text key="pack" entering={rise()} exiting={FadeOut.duration(250)} style={[styles.overline, { color: CREAM }]}>
            Ta carte est arrivée
          </Animated.Text>
        )}
      </View>
      <View style={styles.cardPlace}>
        <CardPack stats={data.stats!} cover={data.cover} onOpen={() => setOpen(true)} />
      </View>
      {done && <Pressable style={StyleSheet.absoluteFill} onPress={onNext} accessibilityLabel="Diapo suivante" />}
    </Centered>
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
        <View style={styles.rateBody}>
          <Animated.Text entering={rise()} style={[styles.h1, accentHeadroom(40), { color: INK }]}>
            À toi de <Accent size={40}>noter</Accent>
          </Animated.Text>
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
  centered: {
    flex: 1,
    paddingTop: HEADER,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  inFlow: {
    position: 'relative',
  },
  kicker: {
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
  hero: {
    fontFamily: fonts.display,
    fontSize: 56,
    lineHeight: 64,
    letterSpacing: -1.5,
  },
  sub: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    lineHeight: 23,
  },
  after: {
    marginTop: 22,
  },
  packTitle: {
    height: 34,
  },
  overline: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 34,
  },
  figureText: {
    fontFamily: fonts.displayHero,
    letterSpacing: -6,
  },
  finCoverRow: {
    alignItems: 'flex-start',
    marginBottom: 36,
  },
  finCover: {
    transform: [{ rotate: '-6deg' }],
    boxShadow: '0 24px 44px rgba(0,0,0,0.45)',
    marginLeft: 6,
  },
  finCoverImage: {
    width: 196,
    height: 294,
    borderRadius: 8,
  },
  finStamp: {
    right: -58,
    bottom: 26,
  },
  finWords: {
    gap: 6,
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
  stickerText: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 28,
    color: INK,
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
  mates: {
    gap: 22,
    marginTop: 36,
  },
  mate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatar: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,246,236,0.7)',
  },
  avatarLetter: {
    fontFamily: fonts.display,
    color: INK,
  },
  mateBody: {
    flex: 1,
    gap: 10,
  },
  mateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  mateName: {
    fontFamily: fonts.bodyBold,
    fontSize: 17,
    color: CREAM,
    flexShrink: 1,
  },
  matePct: {
    fontFamily: fonts.display,
    fontSize: 17,
    color: CREAM,
  },
  track: {
    height: 12,
    borderRadius: 6,
    backgroundColor: 'rgba(255,240,230,0.2)',
    overflow: 'hidden',
  },
  trackFill: {
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
    transformOrigin: 'left',
  },
  solo: {
    alignItems: 'center',
    marginTop: 40,
    gap: 14,
  },
  soloRing: {
    width: RING,
    height: RING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soloPct: {
    fontFamily: fonts.displayHero,
    fontSize: 56,
    letterSpacing: -2,
    color: CREAM,
  },
  cardPlace: {
    alignItems: 'center',
    marginTop: 22,
  },
  rate: {
    flex: 1,
    paddingTop: HEADER,
    paddingHorizontal: 16,
  },
  rateBody: {
    flex: 1,
    justifyContent: 'center',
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
