/**
 * CollectibleCard — une carte à collectionner (#261). La structure des cartes
 * d'artiste du Wrapped Spotify 2026, en matières chapi : fond étoilé chocolat
 * ou rouge, tranche en papier irisé, aquarelle dans un médaillon.
 *
 *   Face                                Dos (retournée, la tranche passe à gauche)
 *   ┌───────────────────┬────┐          ┌────┬───────────────────┐
 *   │  ╭───────────╮    │ 👀 │          │ 👀 │ La chouette       │
 *   │  │           │    │ p  │          │ p  │ Lit quand tout…   │
 *   │  │ aquarelle │    │ r… │ onglet   │ r… │ ················· │
 *   │  │           │    │ l… │ large    │ l… │ COMMENCÉ   PAGES  │
 *   │  ╰───────────╯    ╰─╮  │          │  ╭─╯ 16 nov.    432   │
 *   │                     │N°│ tranche  │N°│   GROS JOUR  NOTES │
 *   │ La chouette         │ ·│ étroite  │ ·│   142 p.     23    │
 *   │ ················    │  │          │  │   [▮] LE LIVRE     │
 *   │ PAGES LA NUIT LU EN │20│          │20│       La Révolte…  │
 *   │ 83 %          12 j  │26│          │26│                    │
 *   └─────────────────────┴──┘          └──┴────────────────────┘
 *
 * L'onglet porte le nom de la série, son mot d'accent en Welcome Valentines
 * (« profil de lecture », comme sur la pochette). Une seule version par carte
 * (Lea, 2026-12-03).
 *
 * `flipAt` : la carte arrive de dos (les yeux de chapi) et se retourne.
 * `back` : le dos une fois découverte (le récap : mes chiffres) ; un toucher
 * retourne la carte, un autre la remet de face.
 */

import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Sparkle } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient as SvgGradient, Path, Rect, Stop } from 'react-native-svg';
import { buzz } from '../../utils/feel';
import { fonts, lowki } from '../../utils/constants';
import { cardNumber, type CardTone, type CollectibleCardData } from '../../utils/cards';
import { ACCENT_SCALE } from '../ui/AccentWord';
import { keepLinesTogether } from '../../utils/lineBreaks';
import { StitchBorder } from '../ui/Stitch';
import { LOGO_EYES_PATH } from '../brand/logoEyesPath';
import { CREAM, EASE, Logo, rise, slam } from '../wrapped/parts';

export const CARD = { width: 326, height: 470 };
/** Le tampon dépasse de la carte en bas à droite */
export const STAMP = { size: 150, left: 214, top: 432 };

const RADIUS = 24;
/** La tranche : un onglet large en haut, puis une bande étroite */
const WIDE = 60;
const NARROW = 34;
/** Où l'onglet s'arrête, et la courbe qui le relie à la bande */
const TAB = 236;
const STEP = 40;
/** Le contenu d'un dos, entre l'onglet et le bord */
export const BACK_PAD = { left: WIDE + 18, right: 20 };

/** Le papier irisé de la pochette : beurre, rose, crème, sable */
const HOLO = ['#F5E6A8', '#E3A4A9', '#FBF3EA', lowki.beige.light, '#F5E6A8', '#E5B096'] as const;
/** Le fond : la couleur en haut, presque noir en bas, comme un ciel de nuit */
const INSIDE: Record<CardTone, readonly [string, string, string]> = {
  chocolate: [lowki.chocolate.light, '#2a1813', '#1f120e'],
  red: [lowki.red.light, lowki.red.dark, '#5e1824'],
};
const INK = lowki.chocolate.dark;
const SOFT = 'rgba(251,243,234,0.72)';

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

/** Un hasard fixe : les mêmes étoiles à chaque fois, sans alignement */
function rand(n: number) {
  const v = Math.sin(n * 12.9898) * 43758.5453;
  return v - Math.floor(v);
}

/** Le fond étoilé, découpé par la tranche */
function Body({ tone, side }: { tone: CardTone; side: Side }) {
  const stars = useMemo(
    () =>
      Array.from({ length: 110 }, (_, k) => ({
        x: rand(k + 1) * CARD.width,
        y: rand(k + 101) * CARD.height,
        r: 0.5 + (k % 3) * 0.3,
        c: k % 3 === 0 ? 'rgba(245,230,168,0.5)' : 'rgba(251,243,234,0.42)',
      })),
    [],
  );
  const [top, mid, bottom] = INSIDE[tone];
  const id = `${side}${tone}`;
  return (
    <Svg width={CARD.width} height={CARD.height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <SvgGradient id={`fill${id}`} x1="0.3" y1="0" x2="0.7" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset="0.7" stopColor={mid} />
          <Stop offset="1" stopColor={bottom} />
        </SvgGradient>
        <ClipPath id={`clip${id}`}>
          <Path d={bodyPath(side)} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#clip${id})`}>
        <Rect width={CARD.width} height={CARD.height} fill={`url(#fill${id})`} />
        {stars.map((d, i) => (
          <Circle key={i} cx={d.x} cy={d.y} r={d.r} fill={d.c} />
        ))}
      </G>
    </Svg>
  );
}

/** Une couture de points ronds, jamais des tirets */
function Dots({ width, color = 'rgba(251,243,234,0.45)' }: { width: number; color?: string }) {
  return (
    <Svg width={width} height={4}>
      <Line x1={2} y1={2} x2={width - 2} y2={2} stroke={color} strokeWidth={2} strokeLinecap="round" strokeDasharray="0 6" />
    </Svg>
  );
}

/** La tranche : les yeux de chapi, la série, puis le numéro et l'année */
function Spine({ card, side, edition }: { card: CollectibleCardData; side: Side; edition?: string }) {
  const tabLeft = side === 'right' ? CARD.width - WIDE : 0;
  const stripLeft = side === 'right' ? CARD.width - NARROW : 0;
  const tabLen = TAB - 70;
  const stripTop = TAB + STEP + 14;
  // S'arrête avant le coin du bas, où se pose le tampon
  const stripLen = 150;
  const { lead, accent } = card.series.spine;
  return (
    <>
      <View style={[styles.eyes, { left: tabLeft + (WIDE - 30) / 2 }]}>
        <Svg width={30} height={(30 * 815) / 1051} viewBox="75 192 1051 815">
          <Path d={LOGO_EYES_PATH} fill={INK} />
        </Svg>
      </View>
      {/* Couché, de haut en bas, comme un dos de livre */}
      <View
        style={[
          styles.vertical,
          { width: tabLen, height: WIDE, left: tabLeft + WIDE / 2 - tabLen / 2, top: 56 + tabLen / 2 - WIDE / 2 },
        ]}
      >
        <Text style={styles.spineLead} numberOfLines={1}>
          {lead}{' '}
          <Text style={styles.spineAccent}>{accent}</Text>
        </Text>
      </View>
      <View
        style={[
          styles.vertical,
          styles.strip,
          { width: stripLen, height: NARROW, left: stripLeft + NARROW / 2 - stripLen / 2, top: stripTop + stripLen / 2 - NARROW / 2 },
        ]}
      >
        <Text style={styles.stripText}>{cardNumber(card)}</Text>
        {!!edition && (
          <>
            <Dots width={20} color="rgba(72,43,36,0.45)" />
            <Text style={styles.stripText}>{edition}</Text>
          </>
        )}
      </View>
    </>
  );
}

/** Un reflet doré qui passe sur toute la carte, en boucle */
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
        colors={['rgba(255,246,220,0)', 'rgba(255,240,230,0.24)', 'rgba(255,246,220,0)']}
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

/** La carte, sur une de ses faces : la tranche en papier irisé, le fond étoilé par-dessus */
function Shell({
  card,
  side,
  edition,
  sheen,
  children,
}: {
  card: CollectibleCardData;
  side: Side;
  edition?: string;
  sheen: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.card}>
      <LinearGradient colors={HOLO} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Body tone={card.tone} side={side} />
      <Spine card={card} side={side} edition={edition} />
      {children}
      {sheen && <Sheen />}
    </View>
  );
}

/** Le dos d'avant la découverte : les yeux de chapi, pareil pour toutes */
function Closed() {
  return (
    <View style={styles.card}>
      <LinearGradient colors={HOLO} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.closedInner}>
        <LinearGradient colors={INSIDE.chocolate} style={StyleSheet.absoluteFill} />
        <StitchBorder radius={RADIUS - 7} inset={10} color="rgba(255,246,236,0.4)" />
        <Logo height={44} />
      </View>
    </View>
  );
}

export interface CardStat {
  label: string;
  value: string;
}

/** Une étiquette en petites capitales, le chiffre en gros dessous */
export function StatBlock({ stat, size = 30 }: { stat: CardStat; size?: number }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel} numberOfLines={2}>
        {/* Jamais de coupure au trait d'union (« WEEK-END ») */}
        {keepLinesTogether(stat.label.toUpperCase()).replace(/-/g, '-\u2060')}
      </Text>
      <Text style={[styles.statValue, { fontSize: size, lineHeight: size * 1.15 }]} numberOfLines={1} adjustsFontSizeToFit>
        {stat.value}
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
}: {
  card: CollectibleCardData;
  stats?: CardStat[];
  edition?: string;
  delay: number;
  sheen: boolean;
}) {
  return (
    <Shell card={card} side="right" edition={edition} sheen={sheen}>
      <Animated.View entering={rise(delay, 800)} style={styles.medal}>
        <LinearGradient colors={HOLO} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={styles.paper}>
          <LinearGradient colors={['#fffaf3', '#eadccd', '#d9c6ae']} locations={[0, 0.7, 1]} style={StyleSheet.absoluteFill} />
          <Image source={card.art} style={styles.art} contentFit="contain" accessibilityLabel={card.name} />
        </View>
      </Animated.View>

      <View style={styles.frontFoot}>
        <Animated.Text entering={FadeIn.duration(600).delay(delay + 300).easing(EASE)} style={styles.name} numberOfLines={1} adjustsFontSizeToFit>
          {card.name}
        </Animated.Text>
        <Animated.View entering={FadeIn.duration(600).delay(delay + 450).easing(EASE)} style={styles.rule}>
          <Dots width={CARD.width - NARROW - 40} />
        </Animated.View>
        {!!stats?.length && (
          <Animated.View entering={rise(delay + 600)} style={styles.statRow}>
            {stats.map((s, i) => (
              <StatBlock key={i} stat={s} />
            ))}
          </Animated.View>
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
  back,
  edition,
  flipAt,
  stamp,
  stampDelay,
  still = false,
}: {
  card: CollectibleCardData;
  /** Sous le nom : mes chiffres pour cette carte (deux au plus) */
  stats?: CardStat[];
  /** Le contenu du dos, une fois la carte découverte : on la touche pour la retourner */
  back?: React.ReactNode;
  /** En bas de la tranche : l'année */
  edition?: string;
  /** La carte arrive de dos et se retourne à ce moment (ms) */
  flipAt?: number;
  /** Le tampon du personnage, posé sur le coin */
  stamp?: number;
  /** Quand il tombe ; par défaut, une fois la carte remplie */
  stampDelay?: number;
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

  const flip = () => {
    if (!back || !shown) return;
    buzz(Haptics.ImpactFeedbackStyle.Light);
    const next = !onBack;
    setOnBack(next);
    turn.value = reduced ? (next ? 2 : 1) : withTiming(next ? 2 : 1, { duration: 700, easing: Easing.bezier(0.65, 0, 0.35, 1) });
  };

  // Un peu soulevée au milieu du geste, comme une carte qu'on retourne
  const backStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      { rotateY: `${turn.value * 180}deg` },
      { scale: interpolate(turn.value % 1, [0, 0.5, 1], [1, 1.06, 1]) },
    ],
  }));
  const frontStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      { rotateY: `${turn.value * 180 - 180}deg` },
      { scale: interpolate(turn.value % 1, [0, 0.5, 1], [1, 1.06, 1]) },
    ],
  }));
  // Le tampon est posé sur la face : il s'efface quand on la retourne
  const stampStyle = useAnimatedStyle(() => ({ opacity: interpolate(turn.value, [1, 1.25], [1, 0], 'clamp') }));

  const withBack = flips || !!back;
  return (
    <View style={styles.place}>
      {!reduced && SPARKS.map((s, i) => <Twinkle key={i} x={s.x} y={s.y} size={s.size} delay={g + 200 + s.d} />)}
      <Animated.View entering={still ? undefined : rise(0, 800)}>
        <Pressable
          onPress={flip}
          disabled={!back || !shown}
          accessibilityRole={back ? 'button' : undefined}
          accessibilityLabel={back ? (onBack ? 'Retourner la carte côté profil' : 'Retourner la carte, voir mes chiffres') : undefined}
        >
          <Animated.View style={[styles.face, frontStyle]}>
            <CardFront card={card} stats={stats} edition={edition} delay={g} sheen={!reduced} />
          </Animated.View>
          {withBack && (
            <Animated.View style={[styles.backPlace, styles.face, backStyle]} pointerEvents="none">
              {shown && back ? (
                <Shell card={card} side="left" edition={edition} sheen={!reduced}>
                  {back}
                </Shell>
              ) : (
                <Closed />
              )}
            </Animated.View>
          )}
        </Pressable>
      </Animated.View>
      {stamp !== undefined && (
        <Animated.View style={[styles.stamp, stampStyle]} pointerEvents="none">
          <Animated.View entering={slam(stampDelay ?? g + 1600)}>
            <Image source={stamp} style={styles.stampImage} contentFit="contain" accessibilityLabel={`Tampon : ${card.name}`} />
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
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
  eyes: {
    position: 'absolute',
    top: 18,
  },
  vertical: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    transform: [{ rotate: '90deg' }],
  },
  spineLead: {
    fontFamily: fonts.display,
    fontSize: 17,
    letterSpacing: -0.4,
    color: INK,
  },
  spineAccent: {
    fontFamily: fonts.accent,
    fontSize: 17 * ACCENT_SCALE * 1.3,
    letterSpacing: 0,
    color: INK,
  },
  strip: {
    justifyContent: 'space-between',
  },
  stripText: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 10,
    letterSpacing: 1.4,
    color: INK,
  },
  medal: {
    position: 'absolute',
    left: 20,
    top: 20,
    width: 212,
    height: 212,
    borderRadius: 106,
    overflow: 'hidden',
    padding: 5,
  },
  paper: {
    flex: 1,
    borderRadius: 101,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  art: {
    width: 170,
    height: 170,
  },
  frontFoot: {
    position: 'absolute',
    left: 20,
    right: NARROW + 20,
    bottom: 22,
  },
  name: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.9,
    color: CREAM,
  },
  rule: {
    marginTop: 12,
  },
  statRow: {
    marginTop: 14,
    flexDirection: 'row',
    gap: 12,
  },
  stat: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  statLabel: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 9.5,
    lineHeight: 13,
    letterSpacing: 1.3,
    color: SOFT,
  },
  statValue: {
    marginTop: 4,
    fontFamily: fonts.display,
    letterSpacing: -0.8,
    color: CREAM,
  },
  stamp: {
    position: 'absolute',
    left: STAMP.left,
    top: STAMP.top,
    width: STAMP.size,
    height: STAMP.size,
    transform: [{ rotate: '-11deg' }],
  },
  stampImage: {
    width: STAMP.size,
    height: STAMP.size,
  },
});
