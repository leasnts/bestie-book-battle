/**
 * Le fond derrière une carte de profil (#258) : la diapo du récap et
 * l'affiche story partagent le même, pour que la carte s'y retrouve.
 */

import React from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { CARD_LOOKS } from '../../utils/cards';
import type { ProfileKey } from '../../utils/wrapped';

/**
 * De la famille de couleurs de la carte : plus clair qu'elle quand elle est
 * presque noire (la chouette, le phénix), bien plus profond sinon
 */
export const STAGES: Record<ProfileKey, readonly [string, string]> = {
  chouette: ['#6a463b', '#3d2620'],
  chrono: ['#3e0f19', '#1c060b'],
  machine: ['#2a1310', '#120706'],
  fourmi: ['#4a3524', '#241810'],
  couette: ['#4a3a1e', '#21180b'],
  phenix: ['#5e1f22', '#2c0d10'],
};

/** La clarté d'une couleur #rrggbb, de 0 à 1 */
function lum(hex: string) {
  const ch = (i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return 0.2126 * ch(0) + 0.7152 * ch(1) + 0.0722 * ch(2);
}

/** Une carte foncée s'éclaire de son motif (la lune, le cadran), une claire de sa couleur */
export function stageAura(key: ProfileKey): readonly [string, string] {
  const look = CARD_LOOKS[key];
  return [lum(look.body[0]) < 0.45 ? look.motifColor : look.body[0], look.spine[2] ?? look.spine[1]];
}

/** Deux halos flous aux couleurs de la carte : l'un derrière elle, qui la décolle du fond, l'autre en bas */
export function Aura({ tints, size, id = 'aura' }: { tints: readonly [string, string]; size?: { width: number; height: number }; id?: string }) {
  const screen = useWindowDimensions();
  const { width, height } = size ?? screen;
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <RadialGradient id={`${id}A`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={tints[0]} stopOpacity={0.55} />
          <Stop offset="0.5" stopColor={tints[0]} stopOpacity={0.2} />
          <Stop offset="1" stopColor={tints[0]} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id={`${id}B`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={tints[1]} stopOpacity={0.38} />
          <Stop offset="0.5" stopColor={tints[1]} stopOpacity={0.13} />
          <Stop offset="1" stopColor={tints[1]} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={width * 0.42} cy={height * 0.42} r={width * 0.85} fill={`url(#${id}A)`} />
      <Circle cx={width * 0.95} cy={height * 0.82} r={width * 0.7} fill={`url(#${id}B)`} />
    </Svg>
  );
}
