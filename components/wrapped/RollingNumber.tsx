/**
 * Le gros chiffre du récap (#258) qui roule : chaque chiffre tourne sur son
 * petit tambour, de 0 jusqu'à sa valeur, et s'arrête net, sans rebond. Le
 * dernier chiffre fait un tour de plus et s'arrête un peu après les autres,
 * comme un compteur mécanique (« spinning counter » de transitions.dev,
 * Lea, 2026-12-04). Les chiffres d'à côté passent en fondu au-dessus et
 * au-dessous de la fenêtre, pour qu'on sente le tambour.
 */

import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { EASE } from './parts';

const DIGITS = Array.from({ length: 20 }, (_, i) => i % 10);
/** Le temps du tour du premier chiffre, puis chaque suivant en plus */
const ROLL = 1100;
const NEXT = 160;

function Drum({
  digit,
  index,
  count,
  delay,
  style,
  line,
}: {
  digit: number;
  index: number;
  count: number;
  delay: number;
  style: TextStyle;
  line: number;
}) {
  const reduced = useReducedMotion();
  // Le dernier chiffre fait un tour complet en plus
  const target = index === count - 1 && count > 1 ? digit + 10 : digit;
  const pos = useSharedValue(reduced ? target : 0);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (reduced) return;
    pos.value = withDelay(delay + index * 60, withTiming(target, { duration: ROLL + index * NEXT, easing: EASE }));
  }, [delay, index, target, pos, reduced]);
  const strip = useAnimatedStyle(() => ({ transform: [{ translateY: -pos.value * line }] }));
  return (
    <View style={{ width, height: line }}>
      {/* Le chiffre final, invisible : il donne sa largeur à la colonne */}
      <Text style={[style, styles.ghost]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {digit}
      </Text>
      <View style={styles.window}>
        <Animated.View style={[styles.strip, strip]}>
          {DIGITS.map((d, i) => (
            <Cell key={i} i={i} pos={pos} line={line} style={style}>
              {d}
            </Cell>
          ))}
        </Animated.View>
      </View>
    </View>
  );
}

/** Une case du tambour : nette au centre de la fenêtre, effacée en s'en éloignant */
function Cell({ i, pos, line, style, children }: { i: number; pos: SharedValue<number>; line: number; style: TextStyle; children: number }) {
  const a = useAnimatedStyle(() => {
    const d = Math.abs(i - pos.value);
    return { opacity: interpolate(d, [0, 0.6, 1], [1, 0.25, 0], 'clamp'), transform: [{ scale: interpolate(d, [0, 1], [1, 0.8], 'clamp') }] };
  });
  return (
    <Animated.Text style={[style, styles.cell, { height: line }, a]}>{children}</Animated.Text>
  );
}

export default function RollingNumber({ value, delay = 0, style, line }: { value: number; delay?: number; style: TextStyle; line: number }) {
  const digits = String(Math.max(0, Math.round(value))).split('').map(Number);
  return (
    <View style={styles.row} accessible accessibilityLabel={String(value)}>
      {digits.map((d, i) => (
        <Drum key={`${digits.length}-${i}`} digit={d} index={i} count={digits.length} delay={delay} style={style} line={line} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
  },
  ghost: {
    position: 'absolute',
    opacity: 0,
  },
  // La fenêtre déborde sur les côtés : un 8 plus large que le chiffre final
  // n'est pas coupé en passant ; elle coupe seulement en haut et en bas
  window: {
    position: 'absolute',
    left: -40,
    right: -40,
    top: 0,
    height: '100%',
    overflow: 'hidden',
    alignItems: 'center',
  },
  strip: {
    alignItems: 'center',
  },
  cell: {
    textAlign: 'center',
  },
});
