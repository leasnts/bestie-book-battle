/**
 * Les pièces du récap de fin de livre (#258), partagées par ses diapos et ses
 * affiches : les fonds, le chiffre qui monte, le mot fantôme sous le chiffre,
 * le coup de tampon et le logo.
 */

import React, { useEffect, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Easing, FadeInDown, Keyframe, useReducedMotion } from 'react-native-reanimated';
import Svg, { Defs, FeGaussianBlur, Filter, LinearGradient as SvgGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { LOGO_EYES_PATH, LOGO_WORD_PATH, LOGO_WORD_RATIO, LOGO_WORD_VIEWBOX } from '../brand/logoEyesPath';
import { fonts, lowki } from '../../utils/constants';

/** Les fonds des diapos : toujours un dégradé, jamais d'aplat */
export const BG = {
  chocolate: [lowki.chocolate.light, '#2e1b16'] as const,
  red: [lowki.red.light, lowki.red.dark] as const,
  paper: ['#f8f3ea', '#ebe0cf'] as const,
  butter: [lowki.butter.light, lowki.butter.dark] as const,
};

/** L'aquarelle de l'onboarding (rouge, beurre), posée sur le rouge : la fête */
export const WASH = require('../../assets/images/watercolor/login-wash.png');

export const CREAM = '#fbf3ea';
export const INK = '#482b24';
/** Le papier crème des pastilles posées sur un fond foncé */
export const CREAM_FILL = ['#fffaf3', '#eadccd'] as const;

/** Un chiffre qui monte de 0 à `to`, après `delay` ms, en `duration` ms */
export function useCountUp(to: number, delay = 0, duration = 1100) {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(reduced ? to : 0);
  useEffect(() => {
    if (reduced) {
      setValue(to);
      return;
    }
    let frame = 0;
    const start = Date.now() + delay;
    const tick = () => {
      const t = Math.min(1, Math.max(0, (Date.now() - start) / duration));
      setValue(Math.round(to * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, delay, duration, reduced]);
  return value;
}

/**
 * Le mot d'unité écrit à la main, flouté et décalé sous le chiffre
 * (« jours », « pages », « notes ») : lisible, en retrait (Lea, 2026-12-02).
 * Welcome Valentines n'a pas d'accents : des mots sans accent seulement.
 */
export function GhostWord({
  word,
  size,
  color,
  style,
}: {
  word: string;
  size: number;
  color: string;
  style?: StyleProp<ViewStyle>;
}) {
  const blur = Math.max(1.2, size / 70);
  const pad = blur * 4;
  const width = word.length * size * 0.42 + pad * 2;
  const height = size * 1.3 + pad * 2;
  return (
    <View pointerEvents="none" style={[{ position: 'absolute', width, height }, style]}>
      <Svg width={width} height={height}>
        <Defs>
          <Filter id="ghost" x="-20%" y="-20%" width="140%" height="140%">
            <FeGaussianBlur stdDeviation={blur} />
          </Filter>
        </Defs>
        <SvgText
          x={pad}
          y={pad + size}
          fontFamily={fonts.accent}
          fontSize={size}
          fill={color}
          fillOpacity={0.6}
          filter="url(#ghost)"
        >
          {word}
        </SvgText>
      </Svg>
    </View>
  );
}

/**
 * Le mouvement du récap : rien ne rebondit (Lea, 2026-12-03, « Duolingo et
 * Opal ne font pas de bounce »). Ça arrive vite et ça ralentit jusqu'à se
 * poser, sur une seule courbe (ease-out quint) partout.
 */
export const EASE = Easing.bezier(0.22, 1, 0.36, 1);

/**
 * Monte un peu et apparaît. L'échelle de transitions.dev (« texts reveal ») :
 * 12 pt en 500 ms, 40 ms d'écart entre deux lignes (Lea, 2026-12-04)
 */
export const rise = (delay = 0, duration = 500) => FadeInDown.duration(duration).delay(delay).easing(EASE).withInitialValues({ transform: [{ translateY: 12 }] });

/** L'écart entre deux éléments d'une cascade */
export const STAGGER = 40;

/** Apparaît en grandissant un peu, sans dépasser */
export const appear = (delay = 0, from = 0.85, duration = 650) =>
  new Keyframe({
    0: { opacity: 0, transform: [{ scale: from }] },
    100: { opacity: 1, transform: [{ scale: 1 }], easing: EASE },
  })
    .duration(duration)
    .delay(delay);

/** Le coup de tampon : il descend d'un peu plus gros et se pose net, sans rebond */
export const slam = (delay: number) =>
  new Keyframe({
    0: { opacity: 0, transform: [{ scale: 1.6 }] },
    100: { opacity: 1, transform: [{ scale: 1 }], easing: Easing.bezier(0.33, 1, 0.68, 1) },
  })
    .duration(420)
    .delay(delay);

/** Le logo chapi : les yeux puis le mot, en encre `light` (crème) ou chocolat, à demi effacé */
export function Logo({ height = 22, light = true }: { height?: number; light?: boolean }) {
  const [top, bottom] = light ? ['#FFFBF4', '#F1E6D6'] : [lowki.chocolate.light, lowki.chocolate.dark];
  const eyesW = (height * 1051) / 815;
  const wordH = height * 0.72;
  return (
    <View style={styles.logo} pointerEvents="none">
      <Svg width={eyesW} height={height} viewBox="75 192 1051 815">
        <Defs>
          <SvgGradient id="logoInk" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={top} />
            <Stop offset="1" stopColor={bottom} />
          </SvgGradient>
        </Defs>
        <Path d={LOGO_EYES_PATH} fill="url(#logoInk)" />
      </Svg>
      <Svg width={wordH * LOGO_WORD_RATIO} height={wordH} viewBox={LOGO_WORD_VIEWBOX}>
        <Path d={LOGO_WORD_PATH} fill={top} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    opacity: 0.5,
  },
});
