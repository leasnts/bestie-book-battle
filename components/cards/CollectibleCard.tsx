/**
 * CollectibleCard — une carte à collectionner (#261), façon carte à jouer
 * mais en matières chapi : un cadre de papier irisé, une tranche comme un dos
 * de livre, une aquarelle dans un médaillon, un fond étoilé.
 *
 *   ┌──────────────────────┬──┐
 *   │ PROFIL DE LECTURE    │C │  la série
 *   │        ( 🌙 )        │H │  l'aquarelle, dans son médaillon
 *   │ La chouette          │A │  le nom
 *   │ ·················    │P │
 *   │ TOI                  │I │  à moi : le chiffre qui m'a valu la carte
 *   │ 83 %                 │  │    en gros, et ce qu'il compte dessous
 *   │ de tes pages…        │  │
 *   │ Lit quand tout…      │N°│  le portrait, pareil pour tout le monde
 *   └──────────────────────┴──┘
 *
 * Une seule version par carte (Lea, 2026-12-03), le cadre irisé pour toutes.
 *
 * `flipAt` : la carte arrive de dos (les yeux de chapi) et se retourne.
 * `back` : ce qu'il y a au dos une fois découverte (le récap : mes chiffres) ;
 * on touche la carte pour la retourner, et encore pour revenir.
 * `stamp` : le tampon du personnage se pose sur le coin.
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
import Svg, { Circle, Line } from 'react-native-svg';
import { buzz } from '../../utils/feel';
import { fonts, lowki } from '../../utils/constants';
import { cardNumber, type CardTone, type CollectibleCardData } from '../../utils/cards';
import { StitchBorder } from '../ui/Stitch';
import { CREAM, EASE, Logo, rise, slam } from '../wrapped/parts';

export const CARD = { width: 326, height: 470 };
/** Le tampon dépasse de la carte en bas à droite */
export const STAMP = { size: 150, left: 214, top: 432 };

const RADIUS = 26;
const FRAME = 7;
const SPINE = 30;
/** L'intérieur de la carte, entre le cadre et la tranche */
export const CARD_INSIDE = { width: CARD.width - FRAME - SPINE, height: CARD.height - FRAME * 2 };

/** Le papier irisé de la pochette : beurre, rose, crème, sable */
const HOLO = ['#F5E6A8', '#E3A4A9', '#FBF3EA', lowki.beige.light, '#F5E6A8', '#E5B096'] as const;
/** Le fond : la couleur en haut, presque noir en bas, comme un ciel de nuit */
const INSIDE: Record<CardTone, readonly [string, string, string]> = {
  chocolate: [lowki.chocolate.light, '#2a1813', '#1f120e'],
  red: [lowki.red.light, lowki.red.dark, '#5e1824'],
};
const SOFT = 'rgba(251,243,234,0.72)';

/** Une couture de points ronds, jamais des tirets */
function Dots({ width }: { width: number }) {
  return (
    <Svg width={width} height={4}>
      <Line x1={2} y1={2} x2={width - 2} y2={2} stroke="rgba(251,243,234,0.45)" strokeWidth={2} strokeLinecap="round" strokeDasharray="0 6" />
    </Svg>
  );
}

/** Un ciel de petits points crème et beurre, toujours le même */
function Starfield() {
  const dots = useMemo(() => {
    // Un hasard fixe : les mêmes étoiles à chaque fois, sans alignement
    const rand = (n: number) => {
      const v = Math.sin(n * 12.9898) * 43758.5453;
      return v - Math.floor(v);
    };
    const out: { x: number; y: number; r: number; c: string }[] = [];
    for (let k = 0; k < 90; k++) {
      out.push({
        x: rand(k + 1) * CARD_INSIDE.width,
        y: rand(k + 101) * CARD_INSIDE.height,
        r: 0.5 + (k % 3) * 0.3,
        c: k % 3 === 0 ? 'rgba(245,230,168,0.5)' : 'rgba(251,243,234,0.45)',
      });
    }
    return out;
  }, []);
  return (
    <Svg width={CARD_INSIDE.width} height={CARD_INSIDE.height} style={StyleSheet.absoluteFill} pointerEvents="none">
      {dots.map((d, i) => (
        <Circle key={i} cx={d.x} cy={d.y} r={d.r} fill={d.c} />
      ))}
    </Svg>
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
        colors={['rgba(255,246,220,0)', 'rgba(255,240,230,0.26)', 'rgba(255,246,220,0)']}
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

/** Le cadre irisé, la tranche, le fond étoilé : la même carte des deux côtés */
function Shell({ card, children, sheen }: { card: CollectibleCardData; children: React.ReactNode; sheen: boolean }) {
  return (
    <View style={styles.card}>
      <LinearGradient colors={HOLO} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.inner}>
        <LinearGradient colors={INSIDE[card.tone]} locations={[0, 0.7, 1]} start={{ x: 0.3, y: 0 }} end={{ x: 0.7, y: 1 }} style={StyleSheet.absoluteFill} />
        <Starfield />
        {children}
      </View>
      {/* La tranche, comme un dos de livre */}
      <View style={styles.spine}>
        <Text style={[styles.spineText, styles.spineTop]} numberOfLines={1}>
          CHAPI
        </Text>
        <Text style={[styles.spineText, styles.spineBottom]} numberOfLines={1}>
          {cardNumber(card)}
        </Text>
      </View>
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
        <StitchBorder radius={RADIUS - FRAME} inset={10} color="rgba(255,246,236,0.4)" />
        <Logo height={44} />
      </View>
    </View>
  );
}

function CardFront({ card, mine, delay, sheen }: { card: CollectibleCardData; mine?: { value: string; label: string }; delay: number; sheen: boolean }) {
  return (
    <Shell card={card} sheen={sheen}>
      {/* Une lueur beurre derrière le médaillon */}
      <LinearGradient colors={['rgba(245,230,168,0.18)', 'rgba(245,230,168,0)']} style={styles.glow} />
      <Text style={styles.kicker}>{card.series.label.toUpperCase()}</Text>

      <Animated.View entering={rise(delay, 800)} style={styles.medal}>
        <LinearGradient colors={HOLO} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={styles.paper}>
          <LinearGradient colors={['#fffaf3', '#eadccd', '#d9c6ae']} locations={[0, 0.7, 1]} style={StyleSheet.absoluteFill} />
          <Image source={card.art} style={styles.art} contentFit="contain" accessibilityLabel={card.name} />
        </View>
      </Animated.View>

      <Animated.Text entering={FadeIn.duration(600).delay(delay + 300).easing(EASE)} style={styles.name} numberOfLines={1} adjustsFontSizeToFit>
        {card.name}
      </Animated.Text>
      <Animated.View entering={FadeIn.duration(600).delay(delay + 450).easing(EASE)} style={styles.dots}>
        <Dots width={CARD_INSIDE.width - 40} />
      </Animated.View>
      {mine && (
        <Animated.View entering={rise(delay + 600)} style={styles.mine}>
          <Text style={styles.mineKey}>TOI</Text>
          <Text style={styles.mineValue} numberOfLines={1} adjustsFontSizeToFit>
            {mine.value}
          </Text>
          <Text style={styles.mineLabel} numberOfLines={2}>
            {mine.label}
          </Text>
        </Animated.View>
      )}
      <Animated.Text entering={rise(delay + 800)} style={[styles.about, mine && styles.aboutBeside]}>
        {card.about}
      </Animated.Text>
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
  mine,
  back,
  flipAt,
  stamp,
  stampDelay,
  still = false,
}: {
  card: CollectibleCardData;
  /** Ce qui me vaut la carte : le chiffre en gros, et ce qu'il compte */
  mine?: { value: string; label: string };
  /** Le dos, une fois la carte découverte : on la touche pour la retourner */
  back?: React.ReactNode;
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
            <CardFront card={card} mine={mine} delay={g} sheen={!reduced} />
          </Animated.View>
          {withBack && (
            <Animated.View style={[styles.backPlace, styles.face, backStyle]} pointerEvents="none">
              {shown && back ? (
                <Shell card={card} sheen={!reduced}>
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
    left: FRAME,
    right: FRAME,
    top: FRAME,
    bottom: FRAME,
    borderRadius: RADIUS - FRAME,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    position: 'absolute',
    left: FRAME,
    top: FRAME,
    bottom: FRAME,
    right: SPINE,
    borderTopLeftRadius: RADIUS - FRAME,
    borderBottomLeftRadius: RADIUS - FRAME,
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
    overflow: 'hidden',
    paddingHorizontal: 20,
  },
  glow: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 240,
  },
  sheen: {
    position: 'absolute',
    top: -120,
    left: 0,
    width: 120,
    height: CARD.height + 240,
  },
  kicker: {
    marginTop: 18,
    fontFamily: fonts.bodyExtraBold,
    fontSize: 10,
    letterSpacing: 1.8,
    color: SOFT,
  },
  medal: {
    alignSelf: 'center',
    marginTop: 12,
    width: 160,
    height: 160,
    borderRadius: 80,
    overflow: 'hidden',
    padding: 5,
  },
  paper: {
    flex: 1,
    borderRadius: 75,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  art: {
    width: 130,
    height: 130,
  },
  name: {
    marginTop: 14,
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.7,
    color: CREAM,
  },
  dots: {
    marginTop: 6,
  },
  mine: {
    marginTop: 12,
  },
  mineKey: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 10,
    letterSpacing: 1.6,
    color: lowki.butter.light,
  },
  mineValue: {
    marginTop: 4,
    fontFamily: fonts.display,
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -0.8,
    color: CREAM,
  },
  mineLabel: {
    marginTop: 2,
    fontFamily: fonts.bodyBold,
    fontSize: 12.5,
    lineHeight: 17,
    color: 'rgba(251,243,234,0.8)',
  },
  about: {
    position: 'absolute',
    left: 20,
    right: 18,
    bottom: 18,
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 17,
    color: SOFT,
  },
  /** Le tampon se pose en bas à droite : le portrait lui laisse la place */
  aboutBeside: {
    right: 78,
  },
  spine: {
    position: 'absolute',
    right: 0,
    top: FRAME,
    bottom: FRAME,
    width: SPINE,
  },
  spineText: {
    position: 'absolute',
    width: 140,
    left: SPINE / 2 - 70,
    textAlign: 'center',
    fontFamily: fonts.display,
    fontSize: 10,
    letterSpacing: 2,
    color: lowki.chocolate.dark,
    transform: [{ rotate: '90deg' }],
  },
  spineTop: {
    top: 70 - 8,
  },
  spineBottom: {
    bottom: 70 - 8,
    fontFamily: fonts.bodyExtraBold,
    letterSpacing: 1.4,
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
