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
import Animated, { FadeIn, Keyframe, useAnimatedProps, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';
import Button3D from '../Button3D';
import NoteSticker from '../ui/NoteSticker';
import { InkStamp } from '../ui/Stamp';
import { StitchBorder } from '../ui/Stitch';
import { AccentUnit } from '../ui/AccentWord';
import { DaysRow, WEEKDAYS, WeekdayRow, addDays } from '../ui/StreakDays';
import type { BookWrapped, WrappedMate } from '../../hooks/useBookWrapped';
import { fonts, lowki, postIt, postItDeepOf } from '../../utils/constants';
import { dayName, ratingLabel, startOfDay } from '../../utils/wrapped';
import CardPack, { FLIP_AFTER_OPEN } from './CardPack';
import RatingStars from './RatingStars';
import RollingNumber from './RollingNumber';
import { CREAM, CREAM_FILL, GhostWord, INK, slam, useCountUp, rise, appear, EASE } from './parts';

/** Le bas de l'en-tête (barres, livre, croix), dans le repère des diapos */
export const HEADER = 112;
/** L'air entre l'en-tête et le titre de chaque diapo */
const TITLE_TOP = 20;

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
    <View style={[styles.frame, { paddingBottom: bottom }]} pointerEvents="box-none">
      <View style={styles.titleSpot} pointerEvents="none">
        {title !== null && (
          <Animated.Text entering={rise(titleDelay)} style={[styles.kicker, { color }]}>
            {title}
          </Animated.Text>
        )}
      </View>
      {/* Le reste se répartit sur toute la hauteur : ça respire */}
      <View style={styles.frameBody} pointerEvents="box-none">
        {children}
      </View>
    </View>
  );
}

/** Après l'ouverture : le temps que la carte se retourne et se pose */
const REVEALED = 1100;

/** Le chiffre géant, son mot fantôme collé dessous */
function Figure({ value, word, color, delay = 0 }: { value: number; word: string; color: string; delay?: number }) {
  // 4 chiffres et plus : plus petit, pour tenir dans l'écran
  const digits = String(value).length;
  const size = digits <= 2 ? 168 : digits === 3 ? 150 : 112;
  const line = size * 1.06;
  return (
    <Animated.View entering={FadeIn.duration(400).delay(delay).easing(EASE)} style={{ height: line + size * 0.3 }}>
      <RollingNumber value={value} delay={delay} line={line} style={{ ...styles.figureText, color, fontSize: size, lineHeight: line }} />
      <GhostWord word={word} size={size * 0.52} color={color} style={{ left: size * 0.55, top: line - size * 0.42 }} />
    </Animated.View>
  );
}

// ─── Lu en 12 jours ─────────────────────────────────────────────────────────
/** YYYY-MM-DD d'un jour, à l'heure d'ici */
const keyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Le calendrier se remplit après le chiffre, un jour tous les CAL_STEP ms */
const CAL_AT = 1100;
const CAL_STEP = 45;
const MONTHS_FULL = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const longDay = (d: Date) => `${d.getDate() === 1 ? '1er' : d.getDate()} ${MONTHS_FULL[d.getMonth()]}`;

/** « Du 22 novembre au 3 décembre, sans lâcher un seul jour » */
function daysLine(s: NonNullable<BookWrapped['stats']>) {
  if (s.days <= 1) return `Le ${longDay(s.lastDay)},\nd’une traite`;
  const off = s.days - s.readingDays;
  const pause = off === 0 ? 'sans lâcher un seul jour' : off === 1 ? 'avec un seul jour de pause' : `avec ${off} jours de pause`;
  return `Du ${longDay(s.firstDay)} au ${longDay(s.lastDay)},\n${pause}`;
}

/** 6 semaines au plus : au-delà, les dernières */
const MAX_WEEKS = 6;

/**
 * Le calendrier de la lecture, dans la langue de /streak (StreakDays), posé
 * à même le fond : les jours lus à la suite sur un ruban crème, la flamme sur
 * le premier jour de chaque série. Les semaines du lundi au dimanche ; hors de la lecture, vide.
 */
function ReadingCalendar({ data }: { data: BookWrapped }) {
  const s = data.stats!;
  const { width } = useWindowDimensions();
  const cell = (width - 48) / 7;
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
    <View>
      <Animated.View entering={FadeIn.duration(500).delay(CAL_AT - 200).easing(EASE)}>
        <WeekdayRow letters={WEEKDAYS} cellWidth={cell} dark />
      </Animated.View>
      {/* Les jours se posent dans l'ordre, le ruban rouge se trace sous eux */}
      {weeks.map((days, r) => (
        <DaysRow
          key={r}
          days={days}
          cellWidth={cell}
          today={addDays(last, 1)}
          read={read}
          saved={new Set()}
          lit
          dark
          reveal={{ at: CAL_AT + r * 7 * CAL_STEP, step: CAL_STEP }}
        />
      ))}
    </View>
  );
}

export function DaysSlide({ data }: { data: BookWrapped }) {
  const s = data.stats!;
  const weeks = Math.min(MAX_WEEKS, Math.ceil(s.days / 7) + 1);
  return (
    <Frame title="Lu en" color={CREAM}>
      <Figure value={s.days} word={s.days > 1 ? 'jours' : 'jour'} color={CREAM} delay={300} />
      <ReadingCalendar data={data} />
      <Animated.Text entering={rise(CAL_AT + weeks * 7 * CAL_STEP)} style={[styles.sub, { color: CREAM }]}>
        {daysLine(s)}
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
              {/* La lettre arrive avec sa barre, pas avant */}
              <Animated.Text entering={FadeIn.duration(500).delay(1900 + i * 70).easing(EASE)} style={[styles.weekLetter, d.big && styles.weekValueBig]}>
                {WEEK_LETTERS[i]}
              </Animated.Text>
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

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
/** Le fil du récap : plus gros que celui de l'accueil */
const SEW = { r: 2, step: 8, knot: 5.5 };

/** Un point du fil : il s'encre quand l'aiguille passe dessus */
function Stitch({ x, y, p }: { x: number; y: number; p: SharedValue<number> }) {
  const props = useAnimatedProps(() => ({ fillOpacity: p.value >= x ? 1 : 0 }));
  return <AnimatedCircle cx={x} cy={y} r={SEW.r} fill={CREAM} animatedProps={props} />;
}

/**
 * Le fil pointillé de la progression, qui se coud : l'aiguille (le nœud)
 * avance jusqu'au % de la personne et encre chaque point en passant
 */
function SewnThread({ percent, delay }: { percent: number; delay: number }) {
  const [width, setWidth] = useState(0);
  const inner = Math.max(0, width - SEW.knot * 2);
  const until = (inner * Math.min(Math.max(percent, 0), 100)) / 100;
  const p = useSharedValue(0);
  useEffect(() => {
    if (width === 0) return;
    p.value = withDelay(delay, withTiming(until, { duration: 500 + percent * 9, easing: EASE }));
  }, [width, until, percent, delay, p]);
  const knot = useAnimatedProps(() => ({ cx: p.value, fillOpacity: p.value > 0.5 ? 1 : 0 }));
  const h = SEW.knot * 2 + 2;
  const xs: number[] = [];
  for (let x = 0; x <= inner; x += SEW.step) xs.push(x);
  return (
    <View style={{ height: h }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <Svg width={width} height={h}>
          <Defs>
            <RadialGradient id="sewKnot" cx="35%" cy="30%" r="80%">
              <Stop offset="0" stopColor="#ffffff" />
              <Stop offset="0.55" stopColor={CREAM} />
              <Stop offset="1" stopColor="#e3d2bf" />
            </RadialGradient>
          </Defs>
          <G x={SEW.knot}>
            {xs.map((x) => (
              <Circle key={`a${x}`} cx={x} cy={h / 2} r={SEW.r} fill="rgba(255,240,230,0.3)" />
            ))}
            {xs
              .filter((x) => x <= until + 0.5)
              .map((x) => (
                <Stitch key={`r${x}`} x={x} y={h / 2} p={p} />
              ))}
            {percent > 0 && <AnimatedCircle cy={h / 2} r={SEW.knot} fill="url(#sewKnot)" animatedProps={knot} />}
          </G>
        </Svg>
      )}
    </View>
  );
}

/** [photo] [prénom … %], et dessous le fil pointillé de l'accueil, encré jusqu'au % */
function MateRow({ mate, i }: { mate: WrappedMate; i: number }) {
  const pct = useCountUp(mate.percent, 900 + i * 180, 500 + mate.percent * 9);
  return (
    <View style={styles.mate} accessible accessibilityLabel={`${mate.name}, ${mate.percent} pour cent`}>
      <Animated.View entering={appear(600 + i * 180)}>
        <Avatar mate={mate} size={56} />
      </Animated.View>
      <Animated.View entering={rise(700 + i * 180)} style={styles.mateBody}>
        <View style={styles.mateRow}>
          <Text style={styles.mateName} numberOfLines={1}>
            {mate.name}
          </Text>
          <Text style={styles.matePct}>
            {pct}
            <AccentUnit size={14} color={CREAM}>
              %
            </AccentUnit>
          </Text>
        </View>
        <SewnThread percent={mate.percent} delay={900 + i * 180} />
      </Animated.View>
    </View>
  );
}

export function GroupSlide({ data }: { data: BookWrapped }) {
  const solo = data.mates.length === 1 ? data.mates[0] : null;
  return (
    <Frame title="Ton groupe" color={CREAM}>
      <View style={styles.mates}>
        {data.mates.map((m, i) => (
          <MateRow key={m.id} mate={m} i={i} />
        ))}
      </View>
      <Animated.Text entering={rise(1200)} style={[styles.sub, { color: CREAM }]}>
        {solo ? `${solo.name} est encore dedans,\npas de spoil` : 'Iels sont encore dedans,\npas de spoil'}
      </Animated.Text>
    </Frame>
  );
}

// ─── Sur ce livre, t'étais… ─────────────────────────────────────────────────
export function ProfileSlide({
  data,
  onNext,
  onPrev,
  onRevealed,
}: {
  data: BookWrapped;
  onNext: () => void;
  onPrev: () => void;
  /** La carte est retournée : la barre du haut peut se remplir */
  onRevealed: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      setRevealed(true);
      onRevealed();
    }, FLIP_AFTER_OPEN + REVEALED);
    return () => clearTimeout(t);
  }, [open, onRevealed]);
  return (
    <View style={styles.fill} pointerEvents="box-none">
      {/* Comme les autres diapos : à gauche la précédente, ailleurs la suivante
          (une fois la carte dévoilée). La carte, par-dessus, garde ses gestes. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <Pressable style={styles.zoneLeft} onPress={onPrev} accessibilityLabel="Diapo précédente" />
        {revealed && <Pressable style={styles.zoneRight} onPress={onNext} accessibilityLabel="Diapo suivante" />}
      </View>
      {/* Pas de titre : la pochette, puis la carte, parlent d'elles-mêmes */}
      <Frame title={null} color={CREAM} bottom={0}>
        <View style={styles.cardPlace} pointerEvents="box-none">
          <CardPack data={data} onOpen={() => setOpen(true)} />
        </View>
      </Frame>
    </View>
  );
}

// ─── À toi de noter ─────────────────────────────────────────────────────────
const AnimatedPath = Animated.createAnimatedComponent(Path);
/** La longueur du tracé de la coche Lucide (M20 6 9 17l-5-5) */
const CHECK_LENGTH = 22.7;

/**
 * La coche Lucide qui se dessine (« success check » de transitions.dev) :
 * elle arrive en tournant un peu, puis son trait se trace
 */
function DrawnCheck() {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(80, withTiming(1, { duration: 500, easing: EASE }));
  }, [t]);
  const stroke = useAnimatedProps(() => ({ strokeDashoffset: CHECK_LENGTH * (1 - t.value) }));
  return (
    <Animated.View entering={appear(0, 0.6, 400)}>
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <AnimatedPath
          d="M20 6 9 17l-5-5"
          stroke={CREAM}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          strokeDasharray={`${CHECK_LENGTH} ${CHECK_LENGTH}`}
          animatedProps={stroke}
        />
      </Svg>
    </Animated.View>
  );
}
export function RateSlide({
  rating,
  review,
  onRating,
  onReview,
  onLater,
  onSave,
  saving,
  saved,
  bottom,
}: {
  rating: number;
  review: string;
  onRating: (v: number) => void;
  onReview: (t: string) => void;
  onLater: () => void;
  onSave: () => void;
  saving: boolean;
  /** Enregistrée : la coche se dessine dans le bouton */
  saved: boolean;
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
          <Animated.Text entering={rise()} style={[styles.kicker, { color: CREAM }]}>
            À toi de noter
          </Animated.Text>
        </View>
        <View style={styles.rateBody}>
          <Animated.View entering={rise(250)} style={styles.stars}>
            <RatingStars value={rating} onChange={onRating} light />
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
          <Button3D
            variant="primary"
            // Enregistrée : le bouton reste plein (pas grisé), il ne fait plus rien
            onPress={saved ? () => {} : onSave}
            loading={saving}
            disabled={!saved && rating === 0 && review.trim() === ''}
            iconComponent={saved ? <DrawnCheck /> : undefined}
          >
            {saved ? 'Enregistrée' : 'Enregistrer'}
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
  },
  frameBody: {
    flex: 1,
    justifyContent: 'space-evenly',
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
  mates: {
    gap: 22,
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
    gap: 6,
  },
  mateRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  mateName: {
    flexShrink: 1,
    fontFamily: fonts.bodyBold,
    fontSize: 17,
    color: CREAM,
  },
  matePct: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: CREAM,
    fontVariant: ['tabular-nums'],
  },
  zoneLeft: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '30%',
  },
  zoneRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '70%',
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
    justifyContent: 'center',
    gap: 32,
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
    color: CREAM,
  },
  rateEmpty: {
    opacity: 0.4,
  },
  rateOf: {
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    color: 'rgba(251,243,234,0.7)',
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
