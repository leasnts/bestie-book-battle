/**
 * CollectibleCard — une carte à collectionner (#261). La structure des cartes
 * d'artiste du Wrapped Spotify 2026, en matières chapi. Chaque carte a son look
 * (utils/cards.ts › CARD_LOOKS) : ses couleurs, et un motif tiré du personnage.
 *
 *   Face                                Dos (retournée, la tranche passe à gauche)
 *   ┌───────────────────┬────┐          ┌────┬───────────────────┐
 *   │  ◎ tampon         │ 👀 │          │ 👀 │ La chouette       │
 *   │    du personnage  │ p  │ onglet   │ p  │ Lit quand tout…   │
 *   │                   │ r… │ large    │ r… │ ················· │
 *   │                   ╰─╮  │          │  ╭─╯ HEURE   NUITS    │
 *   │                     │N°│ tranche  │N°│   23 h    12       │
 *   │ La chouette         │ ·│ étroite  │ ·│   …                │
 *   │ ················    │  │          │  │   [▮] LE LIVRE     │
 *   │ PAGES LA NUIT LU EN │20│          │20│       La Révolte…  │
 *   │ 83 %          12 j  │26│          │26│                    │
 *   └─────────────────────┴──┘          └──┴────────────────────┘
 *
 * En Welcome Valentines : le nom du personnage, toute la tranche, et les signes
 * des nombres (%, j, p.). Les étiquettes tiennent toujours sur une ligne.
 *
 * `flipAt` : la carte arrive de dos (les yeux de chapi) et se retourne.
 * `backStats` : le dos une fois découverte ; un toucher retourne la carte.
 */

import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Sparkle } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  FadeIn,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient as SvgGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { buzz } from '../../utils/feel';
import { fonts, lowki } from '../../utils/constants';
import { keepLinesTogether } from '../../utils/lineBreaks';
import { cardNumber, type CardLook, type CardStat, type CollectibleCardData } from '../../utils/cards';
import { ACCENT_SCALE, accentHeadroom } from '../ui/AccentWord';
import { CoverImage } from '../ui/BookCover';
import { StitchBorder } from '../ui/Stitch';
import { LOGO_EYES_PATH } from '../brand/logoEyesPath';
import { EASE, Logo, rise, slam } from '../wrapped/parts';

export const CARD = { width: 326, height: 470 };
/** La place que la carte prend dans le récap (ses étincelles débordent) */
export const STAMP = { size: 150, left: 214, top: 432 };

const RADIUS = 24;
/** La tranche : un onglet large en haut, puis une bande étroite */
const WIDE = 60;
const NARROW = 34;
/** Où l'onglet s'arrête, et la courbe qui le relie à la bande */
const TAB = 236;
const STEP = 40;
const PAD = 20;
/** La face : le coin haut gauche suit le cercle du tampon, centré dans la courbe */
const HERO = 236;
const CORNER = 132;

type Side = 'right' | 'left';

/** Le fond de la carte, sans la tranche : l'onglet mord en haut, puis la courbe */
function bodyPath(side: Side) {
  const { width: W, height: H } = CARD;
  const mid = TAB + STEP / 2;
  if (side === 'right') {
    const a = W - WIDE;
    const b = W - NARROW;
    return `M0 0 H${a} V${TAB} C${a} ${mid} ${b} ${mid} ${b} ${TAB + STEP} V${H} H0 Z`;
  }
  return `M${W} 0 H${WIDE} V${TAB} C${WIDE} ${mid} ${NARROW} ${mid} ${NARROW} ${TAB + STEP} V${H} H${W} Z`;
}

/** Un hasard fixe : le même motif à chaque fois, sans alignement */
function rand(n: number) {
  const v = Math.sin(n * 12.9898) * 43758.5453;
  return v - Math.floor(v);
}

/** Le motif du personnage, discret, dans le fond */
function MotifShapes({ look, side }: { look: CardLook; side: Side }) {
  const { width: W, height: H } = CARD;
  const c = look.motifColor;
  switch (look.motif) {
    case 'stars':
      return (
        <>
          {Array.from({ length: 120 }, (_, k) => (
            <Circle key={k} cx={rand(k + 1) * W} cy={rand(k + 101) * H} r={0.5 + (k % 4) * 0.35} fill={c} opacity={k % 3 === 0 ? 0.55 : 0.3} />
          ))}
        </>
      );
    case 'dial': {
      // Le cadran derrière le tampon : 60 graduations, une sur cinq plus longue
      const cx = side === 'right' ? 128 : W - 128;
      const cy = 128;
      return (
        <G opacity={0.16}>
          {Array.from({ length: 60 }, (_, k) => {
            const a = (k / 60) * Math.PI * 2;
            const r2 = 150;
            const r1 = k % 5 === 0 ? 132 : 142;
            return (
              <Line
                key={k}
                x1={cx + Math.cos(a) * r1}
                y1={cy + Math.sin(a) * r1}
                x2={cx + Math.cos(a) * r2}
                y2={cy + Math.sin(a) * r2}
                stroke={c}
                strokeWidth={k % 5 === 0 ? 2.4 : 1.4}
                strokeLinecap="round"
              />
            );
          })}
          <Circle cx={cx} cy={cy} r={170} stroke={c} strokeWidth={1.6} strokeDasharray="0 7" strokeLinecap="round" fill="none" />
        </G>
      );
    }
    case 'pages':
      // La tranche d'une pile de pages, en fines lignes
      return (
        <G opacity={0.07}>
          {Array.from({ length: Math.ceil(H / 6) }, (_, k) => (
            <Line key={k} x1={0} y1={k * 6 + 3} x2={W} y2={k * 6 + 3} stroke={c} strokeWidth={1} />
          ))}
        </G>
      );
    case 'trail': {
      // Des chemins de points réguliers, comme une file de fourmis
      const rows = [70, 210, 350];
      return (
        <G opacity={0.2}>
          {rows.map((y0, r) => {
            let d = '';
            for (let x = -10; x <= W + 10; x += 6) {
              const y = y0 + Math.sin(x / 38 + r * 1.7) * 18;
              d += `${x === -10 ? 'M' : 'L'}${x} ${y.toFixed(1)} `;
            }
            return <Path key={r} d={d} stroke={c} strokeWidth={3} strokeLinecap="round" strokeDasharray="0 10" fill="none" />;
          })}
        </G>
      );
    }
    case 'quilt': {
      // Un plaid piqué : des losanges cousus, des points ronds
      const step = 46;
      const lines = [];
      for (let k = -H; k < W + H; k += step) {
        lines.push(<Line key={`a${k}`} x1={k} y1={0} x2={k + H} y2={H} stroke={c} strokeWidth={2} strokeLinecap="round" strokeDasharray="0 7" />);
        lines.push(<Line key={`b${k}`} x1={k} y1={H} x2={k + H} y2={0} stroke={c} strokeWidth={2} strokeLinecap="round" strokeDasharray="0 7" />);
      }
      return <G opacity={0.16}>{lines}</G>;
    }
    case 'embers':
      // Des braises qui montent : plus nombreuses en bas
      return (
        <>
          {Array.from({ length: 90 }, (_, k) => {
            const y = H - Math.pow(rand(k + 7), 1.8) * H;
            return <Circle key={k} cx={rand(k + 301) * W} cy={y} r={0.6 + rand(k + 51) * 1.8} fill={c} opacity={0.25 + rand(k + 77) * 0.45} />;
          })}
        </>
      );
  }
}

/** Le fond et son motif, découpés par la tranche */
function Body({ card, side }: { card: CollectibleCardData; side: Side }) {
  const { look } = card;
  const id = `${side}${card.id.replace('/', '')}`;
  const shapes = useMemo(() => <MotifShapes look={look} side={side} />, [look, side]);
  return (
    <Svg width={CARD.width} height={CARD.height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <SvgGradient id={`fill${id}`} x1={look.diagonal ? '0' : '0.3'} y1="0" x2={look.diagonal ? '1' : '0.7'} y2="1">
          <Stop offset="0" stopColor={look.body[0]} />
          <Stop offset="0.6" stopColor={look.body[1]} />
          <Stop offset="1" stopColor={look.body[2]} />
        </SvgGradient>
        <ClipPath id={`clip${id}`}>
          <Path d={bodyPath(side)} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#clip${id})`}>
        <Rect width={CARD.width} height={CARD.height} fill={`url(#fill${id})`} />
        {shapes}
      </G>
    </Svg>
  );
}

/** Une couture de points ronds, jamais des tirets */
function Dots({ width, color }: { width: number; color: string }) {
  return (
    <Svg width={width} height={4}>
      <Line x1={2} y1={2} x2={width - 2} y2={2} stroke={color} strokeWidth={2} strokeLinecap="round" strokeDasharray="0 6" opacity={0.6} />
    </Svg>
  );
}

/** La tranche : les yeux de chapi et la série, couchés ; puis le numéro et l'année */
function Spine({ card, side, edition }: { card: CollectibleCardData; side: Side; edition?: string }) {
  const { look } = card;
  const tabLeft = side === 'right' ? CARD.width - WIDE : 0;
  const stripLeft = side === 'right' ? CARD.width - NARROW : 0;
  const tabLen = TAB - 24;
  const stripTop = TAB + STEP + 14;
  const stripLen = 150;
  const eyesH = 22;
  return (
    <>
      {/* Couché, de haut en bas, comme un dos de livre : les yeux suivent le texte */}
      <View style={[styles.vertical, { width: tabLen, height: WIDE, left: tabLeft + WIDE / 2 - tabLen / 2, top: 14 + tabLen / 2 - WIDE / 2 }]}>
        <Svg width={(eyesH * 1051) / 815} height={eyesH} viewBox="75 192 1051 815">
          <Path d={LOGO_EYES_PATH} fill={look.spineInk} />
        </Svg>
        <Text style={[styles.spineText, { color: look.spineInk }]} numberOfLines={1}>
          {card.series.spine}
        </Text>
      </View>
      <View
        style={[
          styles.vertical,
          styles.strip,
          { width: stripLen, height: NARROW, left: stripLeft + NARROW / 2 - stripLen / 2, top: stripTop + stripLen / 2 - NARROW / 2 },
        ]}
      >
        <Text style={[styles.stripText, { color: look.spineInk }]}>{cardNumber(card)}</Text>
        {!!edition && (
          <>
            <Dots width={20} color={look.spineInk} />
            <Text style={[styles.stripText, { color: look.spineInk }]}>{edition}</Text>
          </>
        )}
      </View>
    </>
  );
}

/** Un reflet qui passe sur toute la carte, en boucle */
function Sheen() {
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withRepeat(withDelay(1400, withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.quad) })), -1, false);
  }, [x]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: -220 + x.value * (CARD.width + 440) }, { rotate: '20deg' }],
  }));
  return (
    <Animated.View style={[styles.sheen, style]} pointerEvents="none">
      <LinearGradient
        colors={['rgba(255,246,220,0)', 'rgba(255,240,230,0.22)', 'rgba(255,246,220,0)']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

/** Des étincelles qui scintillent autour de la carte */
function Twinkle({ x, y, size, delay }: { x: number; y: number; size: number; delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(
      delay,
      withSequence(
        withTiming(1, { duration: 500, easing: EASE }),
        withRepeat(
          withSequence(
            withTiming(0.4, { duration: 1200, easing: Easing.inOut(Easing.quad) }),
            withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.quad) }),
          ),
          -1,
          false,
        ),
      ),
    );
  }, [delay, t]);
  const style = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ scale: 0.55 + t.value * 0.45 }, { rotate: `${t.value * 20}deg` }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: y }, style]} pointerEvents="none">
      <Sparkle size={size} color={lowki.butter.light} fill={lowki.butter.light} strokeWidth={1} />
    </Animated.View>
  );
}

/** La carte sur une de ses faces : la tranche dessous, le fond par-dessus */
function Shell({ card, side, edition, sheen, children }: { card: CollectibleCardData; side: Side; edition?: string; sheen: boolean; children: React.ReactNode }) {
  return (
    // Le coin suit la carte quand on la retourne : en haut à gauche de face, en haut à droite de dos
    <View style={[styles.card, side === 'right' ? { borderTopLeftRadius: CORNER } : { borderTopRightRadius: CORNER }]}>
      <LinearGradient colors={card.look.spine} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Body card={card} side={side} />
      <Spine card={card} side={side} edition={edition} />
      {children}
      {sheen && <Sheen />}
    </View>
  );
}

/** Le dos d'avant la découverte : les yeux de chapi, pareil pour toutes */
function Closed() {
  return (
    <View style={[styles.card, { borderTopRightRadius: CORNER }]}>
      <LinearGradient colors={['#F5E6A8', '#E3A4A9', '#FBF3EA', lowki.beige.light]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.closedInner}>
        <LinearGradient colors={[lowki.chocolate.light, '#2a1813', '#1f120e']} style={StyleSheet.absoluteFill} />
        <StitchBorder radius={RADIUS - 7} inset={10} topRight={CORNER - 7} color="rgba(255,246,236,0.4)" />
        <Logo height={44} />
      </View>
    </View>
  );
}

/** « La chouette » : l'article en Martian, le personnage en Welcome Valentines */
function Name({ card, size }: { card: CollectibleCardData; size: number }) {
  const [article, ...rest] = card.name.split(' ');
  return (
    <Text style={[styles.name, accentHeadroom(size), { fontSize: size, lineHeight: size * 1.2, color: card.look.ink }]} numberOfLines={1} adjustsFontSizeToFit>
      {article}{' '}
      <Text style={[styles.nameAccent, { fontSize: size * ACCENT_SCALE * 1.15 }]}>{rest.join(' ')}</Text>
    </Text>
  );
}

/** Une étiquette sur une seule ligne, le nombre en gros, son signe à la main */
function StatBlock({ stat, size, look }: { stat: CardStat; size: number; look: CardLook }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statLabel, { color: look.soft }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {stat.label.toUpperCase()}
      </Text>
      <Text style={[styles.statValue, { fontSize: size, lineHeight: size * 1.2, color: look.ink }]} numberOfLines={1} adjustsFontSizeToFit>
        {stat.value}
        {!!stat.unit && (
          <Text style={[styles.unit, { fontSize: size * ACCENT_SCALE, color: look.soft }]}>
            {stat.unit === '×' ? '' : ' '}
            {stat.unit}
          </Text>
        )}
      </Text>
    </View>
  );
}

function CardFront({
  card,
  stats,
  edition,
  delay,
  sheen,
  stampSet,
}: {
  card: CollectibleCardData;
  stats?: CardStat[];
  edition?: string;
  delay: number;
  sheen: boolean;
  /** Le tampon est déjà posé quand la carte se dévoile (la pochette) */
  stampSet: boolean;
}) {
  const { look } = card;
  return (
    <Shell card={card} side="right" edition={edition} sheen={sheen}>
      {/* Le tampon du personnage : l'image de la carte, il se pose une fois
          retournée ; sortie de la pochette, elle l'a déjà */}
      <View style={styles.hero} pointerEvents="none">
        <Animated.View entering={stampSet ? undefined : slam(delay + 150)}>
          <Image source={card.stamp} style={styles.heroImage} contentFit="contain" tintColor={look.stampTint} accessibilityLabel={card.name} />
        </Animated.View>
      </View>

      <View style={styles.frontFoot}>
        <Animated.View entering={FadeIn.duration(600).delay(delay + 300).easing(EASE)}>
          <Name card={card} size={34} />
        </Animated.View>
        <Animated.View entering={FadeIn.duration(600).delay(delay + 450).easing(EASE)} style={styles.rule}>
          <Dots width={CARD.width - NARROW - PAD * 2} color={look.ink} />
        </Animated.View>
        {!!stats?.length && (
          <Animated.View entering={rise(delay + 600)} style={styles.statRow}>
            {stats.map((s, i) => (
              <StatBlock key={i} stat={s} size={30} look={look} />
            ))}
          </Animated.View>
        )}
      </View>
    </Shell>
  );
}

export interface CardBook {
  cover: string | null;
  title: string;
  author?: string | null;
}

function CardBack({ card, stats, book, edition, sheen }: { card: CollectibleCardData; stats: CardStat[]; book?: CardBook; edition?: string; sheen: boolean }) {
  const { look } = card;
  const width = CARD.width - WIDE - PAD - 18;
  return (
    <Shell card={card} side="left" edition={edition} sheen={sheen}>
      <View style={styles.back}>
        <Name card={card} size={30} />
        <Text style={[styles.about, { color: look.soft }]}>{keepLinesTogether(card.about)}</Text>
        <View style={styles.backRule}>
          <Dots width={width} color={look.ink} />
        </View>
        <View style={styles.grid}>
          {stats.map((s, i) => (
            <View key={i} style={styles.cell}>
              <StatBlock stat={s} size={26} look={look} />
            </View>
          ))}
        </View>
        {book && (
          <View style={styles.book}>
            {book.cover && <CoverImage uri={book.cover} style={styles.cover} />}
            <View style={styles.bookWords}>
              <Text style={[styles.title, { color: look.ink }]} numberOfLines={2}>
                {keepLinesTogether(book.title)}
              </Text>
              {!!book.author && (
                <Text style={[styles.author, { color: look.soft }]} numberOfLines={1}>
                  {book.author}
                </Text>
              )}
            </View>
          </View>
        )}
      </View>
    </Shell>
  );
}

/** Où scintillent les étincelles, autour de la carte */
const SPARKS = [
  { x: -14, y: 30, size: 26, d: 0 },
  { x: CARD.width - 10, y: 6, size: 20, d: 150 },
  { x: CARD.width + 2, y: 250, size: 30, d: 300 },
  { x: -18, y: 330, size: 18, d: 450 },
  { x: 40, y: CARD.height + 6, size: 22, d: 600 },
];

export default function CollectibleCard({
  card,
  stats,
  backStats,
  book,
  edition,
  flipAt,
  still = false,
}: {
  card: CollectibleCardData;
  /** Sous le nom : mes chiffres pour cette carte (deux) */
  stats?: CardStat[];
  /** Au dos, une fois la carte découverte (quatre) : on la touche pour la retourner */
  backStats?: CardStat[];
  /** Au dos, en bas : le livre qui m'a valu la carte */
  book?: CardBook;
  /** En bas de la tranche : l'année */
  edition?: string;
  /** La carte arrive de dos et se retourne à ce moment (ms) */
  flipAt?: number;
  /** Pas d'arrivée par le bas : elle sort d'une pochette, ou elle est déjà là */
  still?: boolean;
}) {
  const reduced = useReducedMotion();
  const flips = flipAt !== undefined && !reduced;
  const FLIP = 750;
  const g = flips ? flipAt + FLIP - 150 : 300;
  /** 0 de dos, 1 de face, 2 de nouveau de dos (mes chiffres) */
  const turn = useSharedValue(flips ? 0 : 1);
  /** Une fois de face, le dos devient « mes chiffres » */
  const [shown, setShown] = useState(!flips);
  const [onBack, setOnBack] = useState(false);
  const back = !!backStats?.length;
  useEffect(() => {
    if (!flips) return;
    turn.value = withDelay(flipAt, withTiming(1, { duration: FLIP, easing: Easing.bezier(0.65, 0, 0.35, 1) }));
  }, [flips, flipAt, turn]);
  useAnimatedReaction(
    () => turn.value >= 0.95,
    (now, before) => {
      if (now && !before) runOnJS(setShown)(true);
    },
  );

  // La carte se penche vers le doigt, un reflet suit la lumière
  // (« card tilt » de transitions.dev) ; lâchée, elle revient doucement à plat
  const tiltX = useSharedValue(0);
  const tiltY = useSharedValue(0);
  const glareX = useSharedValue(CARD.width / 2);
  const glareY = useSharedValue(CARD.height / 2);
  const glare = useSharedValue(0);
  const follow = { duration: 160, easing: EASE };
  const settleBack = { duration: 1000, easing: EASE };
  const lean = (x: number, y: number) => {
    'worklet';
    const nx = Math.min(Math.max(x / CARD.width, 0), 1) - 0.5;
    const ny = Math.min(Math.max(y / CARD.height, 0), 1) - 0.5;
    tiltX.value = withTiming(-ny * 2 * TILT, follow);
    tiltY.value = withTiming(nx * 2 * TILT, follow);
    glareX.value = withTiming(x, follow);
    glareY.value = withTiming(y, follow);
  };
  const pan = Gesture.Pan()
    .enabled(!reduced)
    .minDistance(0)
    .onBegin((e) => {
      lean(e.x, e.y);
      glare.value = withTiming(1, { duration: 300, easing: EASE });
    })
    .onUpdate((e) => lean(e.x, e.y))
    .onFinalize(() => {
      tiltX.value = withTiming(0, settleBack);
      tiltY.value = withTiming(0, settleBack);
      glare.value = withTiming(0, { duration: 300, easing: EASE });
    });
  const tap = Gesture.Tap()
    .maxDuration(300)
    .onEnd(() => {
      runOnJS(flip)();
    });
  const gesture = Gesture.Simultaneous(pan, tap);
  const tiltStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1000 }, { rotateX: `${tiltX.value}deg` }, { rotateY: `${tiltY.value}deg` }],
  }));
  const glareStyle = useAnimatedStyle(() => ({
    opacity: glare.value,
    transform: [{ translateX: glareX.value - GLARE / 2 }, { translateY: glareY.value - GLARE / 2 }],
  }));

  function flip() {
    if (!back || !shown) return;
    buzz(Haptics.ImpactFeedbackStyle.Light);
    const next = !onBack;
    setOnBack(next);
    turn.value = reduced ? (next ? 2 : 1) : withTiming(next ? 2 : 1, { duration: 700, easing: Easing.bezier(0.65, 0, 0.35, 1) });
  };

  // Un peu soulevée au milieu du geste, comme une carte qu'on retourne
  const backStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1200 }, { rotateY: `${turn.value * 180}deg` }, { scale: interpolate(turn.value % 1, [0, 0.5, 1], [1, 1.06, 1]) }],
  }));
  const frontStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1200 }, { rotateY: `${turn.value * 180 - 180}deg` }, { scale: interpolate(turn.value % 1, [0, 0.5, 1], [1, 1.06, 1]) }],
  }));

  return (
    <View style={styles.place}>
      {!reduced && SPARKS.map((s, i) => <Twinkle key={i} x={s.x} y={s.y} size={s.size} delay={g + 200 + s.d} />)}
      <Animated.View entering={still ? undefined : rise(0, 800)}>
        <GestureDetector gesture={gesture}>
        <Animated.View
          style={tiltStyle}
          accessible={back}
          accessibilityRole={back ? 'button' : undefined}
          accessibilityLabel={back ? (onBack ? 'Retourner la carte côté profil' : 'Retourner la carte, voir mes chiffres') : undefined}
          onAccessibilityTap={flip}
        >
          <Animated.View style={[styles.face, frontStyle]}>
            <CardFront card={card} stats={stats} edition={edition} delay={g} sheen={!reduced} stampSet={still} />
          </Animated.View>
          {(flips || back) && (
            <Animated.View style={[styles.backPlace, styles.face, backStyle]} pointerEvents="none">
              {shown && back ? <CardBack card={card} stats={backStats!} book={book} edition={edition} sheen={!reduced} /> : <Closed />}
            </Animated.View>
          )}
          {/* Le reflet, découpé à la forme de la face visible (son grand coin change de côté) */}
          <View
            pointerEvents="none"
            style={[styles.glareClip, onBack ? { borderTopLeftRadius: CORNER } : { borderTopRightRadius: CORNER }]}
          >
            <Animated.View style={[styles.glare, glareStyle]}>
              <Svg width={GLARE} height={GLARE}>
                <Defs>
                  <RadialGradient id="cardGlare" cx="50%" cy="50%" r="50%">
                    <Stop offset="0" stopColor="#ffffff" stopOpacity={0.32} />
                    <Stop offset="0.45" stopColor="#ffffff" stopOpacity={0.12} />
                    <Stop offset="1" stopColor="#ffffff" stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Circle cx={GLARE / 2} cy={GLARE / 2} r={GLARE / 2} fill="url(#cardGlare)" />
              </Svg>
            </Animated.View>
          </View>
        </Animated.View>
        </GestureDetector>
      </Animated.View>
    </View>
  );
}

/** L'inclinaison maximale, en degrés, et la taille du reflet */
const TILT = 9;
const GLARE = 420;

const styles = StyleSheet.create({
  glareClip: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: CARD.width,
    height: CARD.height,
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  glare: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: GLARE,
    height: GLARE,
  },
  place: {
    width: CARD.width,
    height: STAMP.top + STAMP.size,
  },
  card: {
    width: CARD.width,
    height: CARD.height,
    borderRadius: RADIUS,
    overflow: 'hidden',
    boxShadow: '0 30px 60px rgba(0,0,0,0.5)',
  },
  face: {
    backfaceVisibility: 'hidden',
  },
  backPlace: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  closedInner: {
    position: 'absolute',
    left: 7,
    right: 7,
    top: 7,
    bottom: 7,
    borderRadius: RADIUS - 7,
    borderTopRightRadius: CORNER - 7,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheen: {
    position: 'absolute',
    top: -120,
    left: 0,
    width: 120,
    height: CARD.height + 240,
  },
  vertical: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    transform: [{ rotate: '90deg' }],
  },
  spineText: {
    fontFamily: fonts.accent,
    fontSize: 30,
    lineHeight: 40,
  },
  strip: {
    justifyContent: 'space-between',
    gap: 0,
  },
  stripText: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 10,
    letterSpacing: 1.4,
  },
  hero: {
    position: 'absolute',
    left: CORNER - HERO / 2,
    top: CORNER - HERO / 2,
    width: HERO,
    height: HERO,
    transform: [{ rotate: '-8deg' }],
  },
  heroImage: {
    width: HERO,
    height: HERO,
  },
  frontFoot: {
    position: 'absolute',
    left: PAD,
    right: NARROW + PAD,
    bottom: 22,
  },
  name: {
    fontFamily: fonts.display,
    letterSpacing: -0.9,
  },
  nameAccent: {
    fontFamily: fonts.accent,
    letterSpacing: 0,
  },
  rule: {
    marginTop: 10,
  },
  statRow: {
    marginTop: 14,
    flexDirection: 'row',
    gap: 12,
  },
  stat: {
    flex: 1,
  },
  statLabel: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 9.5,
    lineHeight: 13,
    letterSpacing: 1.3,
  },
  statValue: {
    marginTop: 2,
    fontFamily: fonts.display,
    letterSpacing: -0.8,
  },
  unit: {
    fontFamily: fonts.accent,
    letterSpacing: 0,
  },
  back: {
    position: 'absolute',
    left: WIDE + 18,
    // Le coin arrondi mord en haut à droite : un peu plus d'air de ce côté
    right: PAD + 6,
    top: 0,
    bottom: 0,
    // Assez bas pour que le nom ne frôle pas le coin arrondi
    paddingTop: 52,
  },
  about: {
    marginTop: 4,
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 18,
  },
  backRule: {
    marginTop: 18,
  },
  grid: {
    marginTop: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 14,
  },
  cell: {
    width: '50%',
    paddingRight: 10,
    flexDirection: 'row',
  },
  // Sous l'onglet, la tranche se resserre : le livre prend toute la largeur
  book: {
    position: 'absolute',
    left: NARROW + 16 - (WIDE + 18),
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
  title: {
    fontFamily: fonts.bodyBold,
    fontSize: 14,
    lineHeight: 18,
  },
  author: {
    marginTop: 2,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
  },
});
