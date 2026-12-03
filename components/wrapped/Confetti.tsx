/**
 * Confetti — des bouts de papier qui jaillissent d'un point et retombent en
 * tournoyant (la fin d'un livre, #258). Papier, pas paillettes : rectangles et
 * ronds aux tons de la charte, chacun en dégradé.
 *
 * Une seule valeur animée pour tous ; chaque bout calcule sa trajectoire
 * (lancer, gravité, battement) à partir d'elle. « Réduire les animations » :
 * rien ne s'affiche.
 */

import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { lowki } from '../../utils/constants';

const COLORS = [
  [lowki.butter.light, lowki.butter.dark],
  [lowki.red.light, lowki.red.dark],
  ['#fffaf3', '#eadccd'],
  [lowki.beige.light, lowki.beige.dark],
  [lowki.butter.light, lowki.butter.dark],
] as const;

interface Piece {
  vx: number;
  vy: number;
  w: number;
  h: number;
  spin: number;
  flap: number;
  color: (typeof COLORS)[number];
  round: boolean;
}

function Bit({ p, t, x, y }: { p: Piece; t: SharedValue<number>; x: number; y: number }) {
  const style = useAnimatedStyle(() => {
    const k = t.value;
    // Lancé vite, freiné par l'air, puis la gravité reprend la main
    const drag = 1 - Math.pow(1 - k, 3);
    return {
      opacity: k === 0 ? 0 : k > 0.85 ? (1 - k) / 0.15 : 1,
      transform: [
        { translateX: x + p.vx * drag },
        { translateY: y + p.vy * drag + 900 * k * k },
        { rotate: `${p.spin * k}deg` },
        { scaleY: Math.cos(k * p.flap) },
      ],
    };
  });
  return (
    <Animated.View style={[styles.bit, { width: p.w, height: p.h, borderRadius: p.round ? p.w / 2 : 2 }, style]}>
      <LinearGradient colors={p.color} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

export default function Confetti({ x, y, delay = 0, count = 46 }: { x: number; y: number; delay?: number; count?: number }) {
  const reduced = useReducedMotion();
  const t = useSharedValue(0);
  const pieces = useMemo<Piece[]>(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3;
        const speed = 220 + Math.random() * 260;
        const round = i % 4 === 0;
        return {
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          w: round ? 9 : 7 + Math.random() * 4,
          h: round ? 9 : 12 + Math.random() * 8,
          spin: (Math.random() - 0.5) * 900,
          flap: 8 + Math.random() * 14,
          color: COLORS[i % COLORS.length],
          round,
        };
      }),
    [count],
  );

  useEffect(() => {
    if (reduced) return;
    t.value = withDelay(delay, withTiming(1, { duration: 2600, easing: Easing.linear }));
  }, [delay, reduced, t]);

  if (reduced) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {pieces.map((p, i) => (
        <Bit key={i} p={p} t={t} x={x} y={y} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bit: {
    position: 'absolute',
    left: 0,
    top: 0,
    overflow: 'hidden',
  },
});
