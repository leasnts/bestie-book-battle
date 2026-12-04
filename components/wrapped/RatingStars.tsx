/**
 * RatingStars — la note au quart d'étoile (#258) : on glisse le doigt sur les
 * cinq étoiles (ou on touche), elles se remplissent de rouge au quart près.
 * « Ce qu'on connaît, c'est les étoiles » (Lea) : pas de ronds ni de pastilles.
 */

import React, { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { ClipPath, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { feel } from '../../utils/feel';
import { lowki } from '../../utils/constants';

/** L'étoile de Lucide (star), dans son repère 24 × 24 */
const STAR =
  'M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z';

export const STAR_SIZE = 46;
const GAP = 8;

function Star({
  fill,
  index,
  size = STAR_SIZE,
  empty = 'rgba(72,43,36,0.1)',
  edge = 'rgba(72,43,36,0.35)',
  ink = [lowki.red.light, lowki.red.dark],
}: {
  fill: number;
  index: number | string;
  size?: number;
  empty?: string;
  edge?: string;
  /** Le dégradé de l'étoile pleine */
  ink?: readonly [string, string];
}) {
  const id = `starFill${index}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Defs>
        <LinearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={ink[0]} />
          <Stop offset="1" stopColor={ink[1]} />
        </LinearGradient>
        <ClipPath id={id}>
          <Rect x="2" y="0" width={20 * fill} height="24" />
        </ClipPath>
      </Defs>
      <Path d={STAR} fill={empty} stroke={edge} strokeWidth={1.2} strokeLinejoin="round" />
      {fill > 0 && <Path d={STAR} fill={`url(#${id}g)`} clipPath={`url(#${id})`} />}
    </Svg>
  );
}

export default function RatingStars({
  value,
  onChange,
  light = false,
}: {
  value: number;
  onChange: (v: number) => void;
  /** Sur le rouge du récap : contour crème, étoiles pleines en beurre */
  light?: boolean;
}) {
  const last = useRef(value);

  const set = (x: number) => {
    // L'espace entre deux étoiles compte pour l'étoile de gauche
    const step = STAR_SIZE + GAP;
    const star = Math.floor(x / step);
    const inside = Math.min(1, Math.max(0, (x - star * step) / STAR_SIZE));
    const v = Math.max(0, Math.min(5, star + Math.round(inside * 4) / 4));
    if (v !== last.current) {
      last.current = v;
      feel('tic');
      onChange(v);
    }
  };

  const pan = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onBegin((e) => set(e.x))
    .onChange((e) => set(e.x));

  return (
    <GestureDetector gesture={pan}>
      <View
        style={styles.row}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Ta note, au quart d’étoile"
        accessibilityValue={{ min: 0, max: 5, now: value, text: `${String(value).replace('.', ',')} sur 5` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          const v = e.nativeEvent.actionName === 'increment' ? value + 0.25 : value - 0.25;
          onChange(Math.max(0, Math.min(5, v)));
        }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <Star
            key={i}
            index={i}
            fill={Math.max(0, Math.min(1, value - i))}
            empty={light ? 'rgba(255,246,236,0.16)' : undefined}
            edge={light ? 'rgba(255,246,236,0.6)' : undefined}
            ink={light ? [lowki.butter.light, lowki.butter.dark] : undefined}
          />
        ))}
      </View>
    </GestureDetector>
  );
}

/** Les étoiles d'une note donnée, sans geste : pour les affiches */
export function StaticStars({ value, size, id, light = false }: { value: number; size: number; id: string; light?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: size * 0.14 }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Star
          key={i}
          index={`${id}${i}`}
          size={size}
          fill={Math.max(0, Math.min(1, value - i))}
          empty={light ? 'rgba(255,246,236,0.18)' : undefined}
          edge={light ? 'rgba(255,246,236,0.55)' : undefined}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: GAP,
    alignSelf: 'flex-start',
  },
});
