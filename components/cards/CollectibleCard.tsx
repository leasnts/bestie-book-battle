/**
 * CollectibleCard — une carte à collectionner (#261), façon carte à jouer
 * mais en matières chapi : un cadre doré irisé, une tranche comme un dos de
 * livre, une aquarelle dans un médaillon de papier.
 *
 *   ┌──────────────────────┬──┐
 *   │ PROFIL DE LECTURE    │C │  la série
 *   │        ( 🌙 )        │H │  l'aquarelle, dans son médaillon
 *   │ La chouette          │A │  le nom
 *   │ ·················    │P │
 *   │ TOI 83 % de tes…     │I │  à moi : ce qui m'a valu la carte (optionnel)
 *   │ Lit quand tout…      │N°│  le portrait, pareil pour tout le monde
 *   └──────────────────────┴──┘
 *
 * Le dos est le même pour toutes les cartes (les yeux de chapi), comme un jeu.
 * `flipAt` : la carte arrive de dos et se retourne. `stampDelay` : le tampon
 * du personnage se pose sur le coin (le récap).
 */

import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import { Sparkle } from 'lucide-react-native';
import { fonts, lowki } from '../../utils/constants';
import { cardNumber, RARITY_LABEL, type CollectibleCardData, type Rarity } from '../../utils/cards';
import { StitchBorder } from '../ui/Stitch';
import { CREAM, EASE, Logo, rise, slam } from '../wrapped/parts';

export const CARD = { width: 326, height: 470 };
/** Le tampon dépasse de la carte en bas à droite */
export const STAMP = { size: 150, left: 214, top: 432 };

const RADIUS = 26;
const FRAME = 7;
const SPINE = 30;

/** Le cadre : de l'or en papier, beurre → sable → beurre */
const FOIL = [lowki.butter.light, '#EBD3A2', lowki.beige.light, '#F3DFA0', lowki.butter.dark] as const;
/** La basique : un cadre de papier crème, sans or */
const PAPER = ['#FFFAF3', '#F1E6D6', '#E6D6C2'] as const;
/** La rare : le papier irisé de la pochette, beurre, rose, crème, sable */
const HOLO = ['#F5E6A8', '#E9B9B4', '#FBF3EA', lowki.beige.light, '#F5E6A8'] as const;
/** Crème → or → irisé : on voit de loin quelle version on a */
const FRAME_OF: Record<Rarity, readonly [string, string, ...string[]]> = { basique: PAPER, doree: FOIL, rare: HOLO };
const STARS: Record<Rarity, number> = { basique: 1, doree: 2, rare: 3 };
const INSIDE = {
  chocolate: [lowki.chocolate.light, '#2a1813', '#1f120e'] as const,
  red: [lowki.red.light, lowki.red.dark, '#5e1824'] as const,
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

/** Le même dos pour toutes les cartes */
function CardBack() {
  return (
    <View style={styles.card}>
      <LinearGradient colors={FOIL} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={[styles.backInner]}>
        <LinearGradient colors={INSIDE.chocolate} style={StyleSheet.absoluteFill} />
        <StitchBorder radius={RADIUS - FRAME} inset={10} color="rgba(255,246,236,0.4)" />
        <Logo height={44} />
      </View>
    </View>
  );
}

/** La rare : un reflet doré qui passe sur toute la carte, en boucle */
function Sheen() {
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withRepeat(withDelay(900, withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.quad) })), -1, false);
  }, [x]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: -220 + x.value * (CARD.width + 440) }, { rotate: '20deg' }],
  }));
  return (
    <Animated.View style={[styles.sheen, style]} pointerEvents="none">
      <LinearGradient
        colors={['rgba(255,246,220,0)', 'rgba(255,246,220,0.32)', 'rgba(255,246,220,0)']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

/** La rare : des étincelles qui scintillent autour du médaillon */
function Twinkle({ x, y, size, delay }: { x: number; y: number; size: number; delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(
      delay,
      withRepeat(withSequence(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), withTiming(0.35, { duration: 1100, easing: Easing.inOut(Easing.quad) })), -1, false),
    );
  }, [delay, t]);
  const style = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ scale: 0.6 + t.value * 0.4 }, { rotate: `${t.value * 20}deg` }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: y }, style]} pointerEvents="none">
      <Sparkle size={size} color={lowki.butter.light} fill={lowki.butter.light} />
    </Animated.View>
  );
}

function CardFront({ card, mine, delay }: { card: CollectibleCardData; mine?: string; delay: number }) {
  const inner = INSIDE[card.tone];
  const frame = FRAME_OF[card.rarity];
  const rare = card.rarity === 'rare';
  const reduced = useReducedMotion();
  return (
    <View style={styles.card}>
      <LinearGradient colors={frame} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />

      <View style={styles.inner}>
        <LinearGradient colors={inner} style={StyleSheet.absoluteFill} />
        {rare && (
          // Une lueur beurre derrière le médaillon
          <LinearGradient colors={['rgba(245,230,168,0.28)', 'rgba(245,230,168,0)']} style={styles.glow} />
        )}
        <View style={styles.kickerRow}>
          <Text style={styles.kicker}>{card.series.label.toUpperCase()}</Text>
          <View style={styles.stars} accessible accessibilityLabel={`Version ${RARITY_LABEL[card.rarity]}`}>
            {Array.from({ length: 3 }, (_, i) => (
              <Sparkle
                key={i}
                size={11}
                color={i < STARS[card.rarity] ? lowki.butter.light : 'rgba(251,243,234,0.25)'}
                fill={i < STARS[card.rarity] ? lowki.butter.light : 'transparent'}
              />
            ))}
          </View>
        </View>

        <Animated.View entering={rise(delay, 800)} style={styles.medal}>
          <LinearGradient colors={frame} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <View style={styles.paper}>
            <LinearGradient colors={rare ? ['#FFF6D8', '#EBD3A2'] : ['#fffaf3', '#e6d6c2']} style={StyleSheet.absoluteFill} />
            <Image source={card.art} style={styles.art} contentFit="contain" accessibilityLabel={card.name} />
          </View>
        </Animated.View>
        {rare && !reduced && (
          <>
            <Twinkle x={40} y={60} size={18} delay={delay + 200} />
            <Twinkle x={218} y={48} size={14} delay={delay + 700} />
            <Twinkle x={226} y={170} size={20} delay={delay + 400} />
            <Twinkle x={30} y={180} size={12} delay={delay + 1000} />
          </>
        )}

        <Animated.Text entering={FadeIn.duration(600).delay(delay + 300).easing(EASE)} style={styles.name} numberOfLines={1}>
          {card.name}
        </Animated.Text>
        <Animated.View entering={FadeIn.duration(600).delay(delay + 450).easing(EASE)} style={styles.dots}>
          <Dots width={CARD.width - FRAME - SPINE - 44} />
        </Animated.View>
        {mine && (
          <Animated.View entering={rise(delay + 600)} style={styles.mine}>
            <Text style={styles.mineLabel}>TOI</Text>
            <Text style={styles.mineLine}>{mine}</Text>
          </Animated.View>
        )}
        <Animated.Text entering={rise(delay + 800)} style={styles.about}>
          {card.about}
        </Animated.Text>
      </View>

      {/* La tranche, comme un dos de livre */}
      <View style={styles.spine}>
        <Text style={[styles.spineText, styles.spineTop]} numberOfLines={1}>
          {rare ? 'RARE' : 'CHAPI'}
        </Text>
        <Text style={[styles.spineText, styles.spineBottom]} numberOfLines={1}>
          {cardNumber(card)}
        </Text>
      </View>
      {rare && !reduced && <Sheen />}
    </View>
  );
}

export default function CollectibleCard({
  card,
  mine,
  flipAt,
  stamp,
  stampDelay,
  still = false,
}: {
  card: CollectibleCardData;
  /** Ce qui me vaut la carte, en une ligne (« 83 % de tes pages… ») */
  mine?: string;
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
  const turn = useSharedValue(flips ? 0 : 1);
  useEffect(() => {
    if (!flips) return;
    turn.value = withDelay(flipAt, withTiming(1, { duration: FLIP, easing: Easing.bezier(0.65, 0, 0.35, 1) }));
  }, [flips, flipAt, turn]);
  // Un peu soulevée au milieu du geste, comme une carte qu'on retourne
  const backStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1200 }, { rotateY: `${turn.value * 180}deg` }, { scale: interpolate(turn.value, [0, 0.5, 1], [1, 1.08, 1]) }],
  }));
  const frontStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1200 }, { rotateY: `${turn.value * 180 - 180}deg` }, { scale: interpolate(turn.value, [0, 0.5, 1], [1, 1.08, 1]) }],
  }));

  return (
    <View style={styles.place}>
      <Animated.View entering={still ? undefined : rise(0, 800)}>
        <Animated.View style={[styles.face, frontStyle]}>
          <CardFront card={card} mine={mine} delay={g} />
        </Animated.View>
        {flips && (
          <Animated.View style={[styles.backPlace, styles.face, backStyle]} pointerEvents="none">
            <CardBack />
          </Animated.View>
        )}
      </Animated.View>
      {stamp !== undefined && (
        <View style={styles.stamp} pointerEvents="none">
          <Animated.View entering={slam(stampDelay ?? g + 1600)}>
            <Image source={stamp} style={styles.stampImage} contentFit="contain" accessibilityLabel={`Tampon : ${card.name}`} />
          </Animated.View>
        </View>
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
    boxShadow: '0 24px 50px rgba(0,0,0,0.4)',
  },
  face: {
    backfaceVisibility: 'hidden',
  },
  backPlace: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  backInner: {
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
  kickerRow: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stars: {
    flexDirection: 'row',
    gap: 3,
  },
  glow: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 260,
  },
  sheen: {
    position: 'absolute',
    top: -120,
    left: 0,
    width: 120,
    height: CARD.height + 240,
  },
  kicker: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 10,
    letterSpacing: 1.8,
    color: SOFT,
  },
  medal: {
    alignSelf: 'center',
    marginTop: 14,
    width: 164,
    height: 164,
    borderRadius: 82,
    overflow: 'hidden',
    padding: 5,
  },
  paper: {
    flex: 1,
    borderRadius: 77,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  art: {
    width: 128,
    height: 128,
  },
  name: {
    marginTop: 18,
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.8,
    color: CREAM,
  },
  dots: {
    marginTop: 8,
  },
  mine: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  mineLabel: {
    marginTop: 3,
    fontFamily: fonts.bodyExtraBold,
    fontSize: 10,
    letterSpacing: 1.4,
    color: lowki.butter.light,
  },
  mineLine: {
    flex: 1,
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    lineHeight: 20,
    color: CREAM,
  },
  about: {
    position: 'absolute',
    left: 20,
    right: 18,
    bottom: 18,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: SOFT,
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
