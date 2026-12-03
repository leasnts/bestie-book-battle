/**
 * CardPack — la pochette de la carte de profil (#258), à la Wrapped 2026 mais
 * en papier : on déchire le haut, la carte sort face cachée, la pochette
 * tombe, puis la carte se retourne.
 *
 *        ╭──────────────╮  ← la bande qu'on arrache (glisser ou toucher)
 *        ├──────────────┤  ← l'ouverture
 *        │  [carte]     │  la carte attend dedans, cachée par le devant
 *        │  chapi       │
 *        │  Carte de    │
 *        │  lecture     │
 *        ╰──────────────╯
 *
 * Tout glisse et se pose, sans rebond (EASE). Une seule chorégraphie après
 * l'ouverture : la bande s'envole → la carte monte hors de la pochette →
 * la pochette tombe → la carte se retourne (ProfileCard, flipAt).
 */

import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { ChevronsRight } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  FadeOut,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import { buzz } from '../../utils/feel';
import { fonts, lowki } from '../../utils/constants';
import type { WrappedStats } from '../../utils/wrapped';
import { CoverImage } from '../ui/BookCover';
import ProfileCard, { CARD, STAMP } from './ProfileCard';
import { EASE, Logo, INK, rise } from './parts';

const PACK = { width: 350, height: 490 };
/** Le haut de la pochette (sous la bande), dans le repère de la carte */
const OPEN = 120;
const STRIP = 44;
/** Où la carte attend dans la pochette */
const INSIDE = OPEN + 10;

/** Le papier irisé : beurre, rose, crème, sable */
const FOIL = ['#F5E6A8', '#E9B9B4', '#FBF3EA', lowki.beige.light, '#F5E6A8'] as const;

/** Quand la carte se retourne, compté depuis l'ouverture */
export const FLIP_AFTER_OPEN = 1500;

const FALL = Easing.bezier(0.55, 0, 0.75, 0.2);

/** Le bord serti du haut, comme une vraie pochette */
function Crimp() {
  const n = Math.floor(PACK.width / 6);
  return (
    <Svg width={PACK.width} height={10} style={styles.crimp}>
      {Array.from({ length: n }, (_, i) => (
        <Line key={i} x1={3 + i * 6} y1={0} x2={3 + i * 6} y2={10} stroke="rgba(72,43,36,0.16)" strokeWidth={1.4} />
      ))}
    </Svg>
  );
}

/** Le reflet qui passe sur le papier, en boucle */
function Sheen() {
  const reduced = useReducedMotion();
  const x = useSharedValue(-1);
  useEffect(() => {
    if (reduced) return;
    x.value = withRepeat(withDelay(600, withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.quad) })), -1, false);
  }, [reduced, x]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value * PACK.width * 0.9 }, { rotate: '18deg' }],
  }));
  if (reduced) return null;
  return (
    <Animated.View style={[styles.sheen, style]} pointerEvents="none">
      <LinearGradient
        colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.5)', 'rgba(255,255,255,0)']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

export default function CardPack({
  stats,
  cover,
  onOpen,
}: {
  stats: WrappedStats;
  cover: string | null;
  onOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);
  /** La bande qu'on tire du doigt, 0 → 1 */
  const pull = useSharedValue(0);
  /** La bande qui s'envole */
  const tear = useSharedValue(0);
  /** La carte qui sort : 0 dans la pochette, 1 dehors */
  const out = useSharedValue(0);
  /** La pochette qui tombe */
  const drop = useSharedValue(0);
  /** La pochette qui arrive à l'écran */
  const enter = useSharedValue(0);

  useEffect(() => {
    enter.value = withDelay(200, withTiming(1, { duration: 1000, easing: EASE }));
  }, [enter]);

  const start = () => {
    if (open) return;
    setOpen(true);
    onOpen?.();
    buzz(Haptics.ImpactFeedbackStyle.Medium);
    tear.value = withTiming(1, { duration: 550, easing: EASE });
    out.value = withDelay(220, withTiming(1, { duration: 900, easing: EASE }));
    drop.value = withDelay(760, withTiming(1, { duration: 820, easing: FALL }));
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-8, 8])
    .onUpdate((e) => {
      if (tear.value > 0) return;
      pull.value = Math.max(0, Math.min(1, e.translationX / 190));
    })
    .onEnd((e) => {
      if (tear.value > 0) return;
      if (pull.value > 0.35 || e.velocityX > 600) runOnJS(start)();
      else pull.value = withTiming(0, { duration: 260, easing: EASE });
    });
  const tap = Gesture.Tap().onEnd(() => {
    runOnJS(start)();
  });
  const gesture = Gesture.Race(pan, tap);

  // Tout le bloc arrive d'en bas
  const group = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: (1 - enter.value) * 120 }],
  }));
  const strip = useAnimatedStyle(() => ({
    opacity: 1 - tear.value,
    transform: [
      { translateX: pull.value * 26 + tear.value * 230 },
      { translateY: -pull.value * 10 - tear.value * 150 },
      { rotate: `${pull.value * 12 + tear.value * 24}deg` },
    ],
  }));
  const card = useAnimatedStyle(() => ({
    transform: [{ translateY: INSIDE * (1 - out.value) }],
  }));
  const pack = useAnimatedStyle(() => ({
    opacity: interpolate(drop.value, [0, 0.6, 1], [1, 1, 0]),
    transform: [{ translateY: drop.value * 640 }, { rotate: `${drop.value * 4}deg` }],
  }));

  return (
    <View style={styles.stage}>
      <Animated.View style={[styles.fill, group]}>
        {open && (
          <Animated.View style={[styles.card, card]}>
            <ProfileCard stats={stats} flipAt={FLIP_AFTER_OPEN} still />
          </Animated.View>
        )}

        <GestureDetector gesture={gesture}>
          <Animated.View
            style={[styles.pack, pack]}
            accessible
            accessibilityRole="button"
            accessibilityLabel="Ouvrir la pochette"
            pointerEvents={open ? 'none' : 'auto'}
          >
            <Animated.View style={[styles.strip, strip]}>
              <LinearGradient colors={FOIL} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
              <Crimp />
            </Animated.View>
            <View style={styles.body}>
              <LinearGradient colors={FOIL} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
              <Sheen />
              {/* L'ombre de l'ouverture, là où la carte attend */}
              <LinearGradient colors={['rgba(72,43,36,0.22)', 'rgba(72,43,36,0)']} style={styles.mouth} />
              <View style={styles.front}>
                <Logo height={26} light={false} />
                <Text style={styles.title}>{'Carte\nde lecture'}</Text>
                <Text style={styles.over}>PROFIL DE LECTURE</Text>
                <Text style={styles.foot}>1 carte</Text>
                {cover && (
                  <View style={styles.cover}>
                    <CoverImage uri={cover} style={styles.coverImage} />
                  </View>
                )}
              </View>
            </View>
          </Animated.View>
        </GestureDetector>
      </Animated.View>

      {!open && (
        <Animated.View entering={rise(1300)} exiting={FadeOut.duration(250)} style={styles.hint} pointerEvents="none">
          <Text style={styles.hintText}>Glisse pour ouvrir</Text>
          <ChevronsRight size={16} color="rgba(251,243,234,0.7)" />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    width: CARD.width,
    height: STAMP.top + STAMP.size,
  },
  fill: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  card: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  pack: {
    position: 'absolute',
    left: (CARD.width - PACK.width) / 2,
    top: OPEN - STRIP,
    width: PACK.width,
    height: PACK.height + STRIP,
    boxShadow: '0 30px 50px rgba(0,0,0,0.45)',
  },
  strip: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: STRIP,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    overflow: 'hidden',
    transformOrigin: 'left bottom',
  },
  crimp: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  body: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: STRIP,
    bottom: 0,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    overflow: 'hidden',
  },
  sheen: {
    position: 'absolute',
    top: -80,
    left: -140,
    width: 110,
    height: PACK.height + 160,
  },
  mouth: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 16,
  },
  front: {
    flex: 1,
    paddingHorizontal: 28,
    paddingTop: 40,
  },
  title: {
    marginTop: 34,
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 42,
    letterSpacing: -1.2,
    color: INK,
  },
  over: {
    marginTop: 16,
    fontFamily: fonts.bodyExtraBold,
    fontSize: 12,
    letterSpacing: 1.6,
    color: INK,
  },
  foot: {
    position: 'absolute',
    left: 28,
    bottom: 30,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: 'rgba(72,43,36,0.7)',
  },
  cover: {
    position: 'absolute',
    right: 30,
    bottom: 30,
    width: 72,
    height: 108,
    borderRadius: 6,
    overflow: 'hidden',
    transform: [{ rotate: '5deg' }],
    boxShadow: '0 8px 16px rgba(72,43,36,0.35)',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  hint: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: OPEN + PACK.height + 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  hintText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: 'rgba(251,243,234,0.7)',
  },
});

