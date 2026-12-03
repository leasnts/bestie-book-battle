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

import * as Haptics from 'expo-haptics';
import { ChevronsRight } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  FadeOut,
  interpolate,
  runOnJS,
  SensorType,
  type SharedValue,
  useAnimatedSensor,
  useFrameCallback,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { ClipPath, Defs, FeGaussianBlur, Filter, G, Line, LinearGradient as SvgGradient, Path, Rect, Stop } from 'react-native-svg';
import { buzz } from '../../utils/feel';
import { fonts, lowki } from '../../utils/constants';
import type { WrappedStats } from '../../utils/wrapped';
import { STITCH } from '../ui/NoteSticker';
import { ACCENT_SCALE, accentHeadroom } from '../ui/AccentWord';
import { LOGO_EYES_PATH } from '../brand/logoEyesPath';
import ProfileCard, { CARD, STAMP } from './ProfileCard';
import { EASE, INK, rise } from './parts';

const PACK = { width: 350, height: 480 };
/** Le haut de la pochette (sous la bande), dans le repère de la carte */
const OPEN = 120;
const STRIP = 44;
/** Où la carte attend dans la pochette */
const INSIDE = OPEN + 10;

/** Le papier irisé : beurre, rose, crème, sable */
const FOIL = ['#F5E6A8', '#E9B9B4', '#FBF3EA', lowki.beige.light, '#F5E6A8'] as const;

/** Quand la carte se retourne, compté depuis l'ouverture */
export const FLIP_AFTER_OPEN = 1500;

const TITLE = 38;

const FALL = Easing.bezier(0.55, 0, 0.75, 0.2);

/** Les deux demi-cercles découpés de chaque côté, là où ça se déchire */
const NOTCH = 12;
const W = PACK.width;
const H = PACK.height;

/** La bande : coins ronds en haut, un quart de trou en bas de chaque côté */
const STRIP_PATH = `M10 0H${W - 10}A10 10 0 0 1 ${W} 10V${STRIP - NOTCH}A${NOTCH} ${NOTCH} 0 0 0 ${W - NOTCH} ${STRIP}H${NOTCH}A${NOTCH} ${NOTCH} 0 0 0 0 ${STRIP - NOTCH}V10A10 10 0 0 1 10 0Z`;
/** Le corps : l'autre quart de trou en haut de chaque côté, coins ronds en bas */
const BODY_PATH = `M${NOTCH} 0H${W - NOTCH}A${NOTCH} ${NOTCH} 0 0 0 ${W} ${NOTCH}V${H - 14}A14 14 0 0 1 ${W - 14} ${H}H14A14 14 0 0 1 0 ${H - 14}V${NOTCH}A${NOTCH} ${NOTCH} 0 0 0 ${NOTCH} 0Z`;

/** La couture qui fait tout le tour, à SEAM du bord, et suit les découpes */
const SEAM = 11;
const SEAM_W = 2.4;
const SEAM_COLOR = 'rgba(72,43,36,0.42)';
const SEAM_DASH = `0 ${(2.8 * SEAM_W) / STITCH.width}`;
/** Le cercle de la découpe, agrandi de la couture */
const SR = NOTCH + SEAM;
/** Où la couture des côtés rejoint celle de la découpe */
const SJ = Math.sqrt(SR * SR - SEAM * SEAM);
const STRIP_SEAM = `M${SR} ${STRIP}A${SR} ${SR} 0 0 0 ${SEAM} ${STRIP - SJ}V${SEAM + 4}A4 4 0 0 1 ${SEAM + 4} ${SEAM}H${W - SEAM - 4}A4 4 0 0 1 ${W - SEAM} ${SEAM + 4}V${STRIP - SJ}A${SR} ${SR} 0 0 0 ${W - SR} ${STRIP}`;
const BODY_SEAM = `M${W - SR} 0A${SR} ${SR} 0 0 0 ${W - SEAM} ${SJ}V${H - SEAM - 4}A4 4 0 0 1 ${W - SEAM - 4} ${H - SEAM}H${SEAM + 4}A4 4 0 0 1 ${SEAM} ${H - SEAM - 4}V${SJ}A${SR} ${SR} 0 0 0 ${SR} 0`;
/** La ligne brodée de la déchirure, d'une découpe à l'autre */
const TEAR_SEAM = `M${SR} 3H${W - SR}`;

function Seam({ d }: { d: string }) {
  return <Path d={d} fill="none" stroke={SEAM_COLOR} strokeWidth={SEAM_W} strokeDasharray={SEAM_DASH} strokeLinecap="round" />;
}

/** Les yeux de chapi, énormes et à peine là, en fond */
const EYES_W = 470;
const EYES_K = EYES_W / 1051;
const EYES_T = `translate(${W / 2 - EYES_W / 2 - 75 * EYES_K} ${H * 0.5 - (815 * EYES_K) / 2 - 192 * EYES_K}) scale(${EYES_K})`;

const AnimatedRect = Animated.createAnimatedComponent(Rect);

function Foil({ id }: { id: string }) {
  return (
    <SvgGradient id={id} x1="0" y1="0" x2="1" y2="1">
      {FOIL.map((c, i) => (
        <Stop key={i} offset={i / (FOIL.length - 1)} stopColor={c} />
      ))}
    </SvgGradient>
  );
}

/** La bande du haut, sertie comme une vraie pochette */
function Strip() {
  const n = Math.floor(W / 6);
  return (
    <Svg width={W} height={STRIP}>
      <Defs>
        <Foil id="foilStrip" />
      </Defs>
      <Path d={STRIP_PATH} fill="url(#foilStrip)" />
      {Array.from({ length: n }, (_, i) => (
        <Line key={i} x1={3 + i * 6} y1={0} x2={3 + i * 6} y2={6} stroke="rgba(72,43,36,0.16)" strokeWidth={1.4} />
      ))}
      <Seam d={STRIP_SEAM} />
    </Svg>
  );
}

/** Le corps : papier irisé, les yeux en fond, le reflet qui passe en boucle */
function Body({ tiltX }: { tiltX: SharedValue<number> }) {
  const reduced = useReducedMotion();
  const x = useSharedValue(-1);
  useEffect(() => {
    if (reduced) return;
    x.value = withRepeat(withDelay(600, withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.quad) })), -1, false);
  }, [reduced, x]);
  // Le reflet glisse aussi quand on penche le téléphone
  const sheen = useAnimatedProps(() => ({ x: -160 + (x.value + 1) * 0.5 * (W + 320) + tiltX.value * 9 }));
  return (
    <Svg width={W} height={H}>
      <Defs>
        <Foil id="foilBody" />
        <SvgGradient id="sheen" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#fff" stopOpacity={0} />
          <Stop offset="0.5" stopColor="#fff" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#fff" stopOpacity={0} />
        </SvgGradient>
        <ClipPath id="bodyClip">
          <Path d={BODY_PATH} />
        </ClipPath>
      </Defs>
      <Path d={BODY_PATH} fill="url(#foilBody)" />
      <Seam d={BODY_SEAM} />
      <Seam d={TEAR_SEAM} />
      <G clipPath="url(#bodyClip)">
        <Path d={LOGO_EYES_PATH} transform={EYES_T} fill={INK} opacity={0.04} />
        {!reduced && (
          <G transform={`rotate(18 ${W / 2} ${H / 2})`}>
            <AnimatedRect animatedProps={sheen} y={-120} width={110} height={H + 240} fill="url(#sheen)" />
          </G>
        )}
      </G>
    </Svg>
  );
}

/** L'ombre douce sous la pochette, qui suit ses découpes */
function Shadow() {
  const pad = 50;
  return (
    <Svg width={W + pad * 2} height={H + pad * 2} style={styles.shadow} pointerEvents="none">
      <Defs>
        <Filter id="packShadow" x="-20%" y="-20%" width="140%" height="140%">
          <FeGaussianBlur stdDeviation={16} />
        </Filter>
      </Defs>
      <Path d={BODY_PATH} transform={`translate(${pad} ${pad + 22})`} fill="rgba(0,0,0,0.4)" filter="url(#packShadow)" />
    </Svg>
  );
}

export default function CardPack({
  stats,
  onOpen,
}: {
  stats: WrappedStats;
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
  // Fermée, la pochette se pose au centre de l'écran, « Glisse pour ouvrir »
  // tout en bas ; en s'ouvrant, la carte regagne sa place sous le titre
  const { height: screenH } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const dy = useSharedValue(0);
  const [hintTop, setHintTop] = useState<number | null>(null);
  const stage = React.useRef<React.ComponentRef<typeof View>>(null);
  const place = (_: LayoutChangeEvent) => {
    stage.current?.measureInWindow((_x: number, y: number) => {
      dy.value = screenH / 2 - (y + OPEN - STRIP + (PACK.height + STRIP) / 2);
      setHintTop(screenH - Math.max(bottom, 16) - 28 - y);
    });
  };
  const group = useAnimatedStyle(() => {
    const closed = 1 - out.value;
    return {
      opacity: enter.value,
      transform: [{ translateY: (1 - enter.value) * 120 + dy.value * closed }],
    };
  });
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
  // La pochette suit le téléphone qu'on penche, comme une vraie dans la main.
  // La position de départ sert de repère, et le repère suit tout doucement :
  // posée de travers, elle se remet droite d'elle-même.
  const reduced = useReducedMotion();
  const sensor = useAnimatedSensor(SensorType.ROTATION, { interval: 'auto' });
  const base = useSharedValue<{ pitch: number; roll: number } | null>(null);
  const tiltX = useSharedValue(0);
  const tiltY = useSharedValue(0);
  useFrameCallback(() => {
    if (reduced) return;
    const { pitch, roll } = sensor.sensor.value;
    if (!base.value) {
      base.value = { pitch, roll };
      return;
    }
    const b = base.value;
    base.value = { pitch: b.pitch + (pitch - b.pitch) * 0.01, roll: b.roll + (roll - b.roll) * 0.01 };
    const deg = 180 / Math.PI;
    const clamp = (v: number) => Math.max(-14, Math.min(14, v));
    // Lissé : ça suit sans trembler
    tiltX.value += (clamp((roll - b.roll) * deg * 0.6) - tiltX.value) * 0.15;
    tiltY.value += (clamp((pitch - b.pitch) * deg * 0.6) - tiltY.value) * 0.15;
  });
  const pack = useAnimatedStyle(() => {
    const held = 1 - drop.value;
    return {
      opacity: interpolate(drop.value, [0, 0.6, 1], [1, 1, 0]),
      transform: [
        { perspective: 1000 },
        { translateY: drop.value * 640 },
        { rotateY: `${tiltX.value * held}deg` },
        { rotateX: `${-tiltY.value * held}deg` },
        { rotate: `${drop.value * 4}deg` },
      ],
    };
  });

  return (
    <View ref={stage} style={styles.stage} onLayout={place}>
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
              <Strip />
            </Animated.View>
            <View style={styles.body}>
              <Shadow />
              <Body tiltX={tiltX} />
              <View style={styles.front} pointerEvents="none">
                <Text style={[styles.title, accentHeadroom(TITLE)]}>
                  {'Ton profil\nde '}
                  <Text style={styles.accent}>lecture</Text>
                </Text>
              </View>
            </View>
          </Animated.View>
        </GestureDetector>
        </Animated.View>

      {!open && hintTop !== null && (
        <Animated.View entering={rise(1300)} exiting={FadeOut.duration(250)} style={[styles.hint, { top: hintTop }]} pointerEvents="none">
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
  },
  strip: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: STRIP,
    transformOrigin: 'left bottom',
  },
  body: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: STRIP,
    bottom: 0,
  },
  front: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  shadow: {
    position: 'absolute',
    left: -50,
    top: -50,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: TITLE,
    lineHeight: 46,
    letterSpacing: -1,
    textAlign: 'center',
    color: INK,
  },
  accent: {
    fontFamily: fonts.accent,
    fontSize: TITLE * ACCENT_SCALE,
    letterSpacing: 0,
  },
  hint: {
    position: 'absolute',
    left: 0,
    right: 0,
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

