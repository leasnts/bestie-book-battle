/**
 * Stitch — le fil, seule matière des traits de l'app (#112).
 *
 * Tout trait qui n'est pas un filet plein (un saut dans le classement, le bord
 * d'une zone « ajouter une couverture », une pastille en suspens) est une
 * couture : des points ronds au point des autocollants (`STITCH`), jamais des
 * tirets. Deux formes :
 * - `StitchLine` : une ligne cousue, sur toute la largeur (ou toute la hauteur
 *   en `vertical` : le pli du livre ouvert sur l'iPhone Duo déplié) ;
 * - `StitchBorder` : une couture tout le tour d'une vue, posée par-dessus
 *   (absolue, ne touche pas la mise en page), à la place d'un `borderStyle`.
 */

import React, { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';
import { STICKER_BASE_LARGE, STITCH, stitchColor, stitchInset } from './NoteSticker';

function useSize() {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };
  return [size, onLayout] as const;
}

interface StitchLineProps {
  /** Teinte du fil ; par défaut l'encre pâle des coutures */
  color?: string;
  /** Une couture de haut en bas, sur toute la hauteur */
  vertical?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function StitchLine({ color = stitchColor(true), vertical = false, style }: StitchLineProps) {
  const [{ width, height }, onLayout] = useSize();
  const length = vertical ? height : width;
  const y = STITCH.width / 2;
  return (
    <View
      style={[vertical ? { width: STITCH.width } : { height: STITCH.width }, style]}
      onLayout={onLayout}
      pointerEvents="none"
    >
      {length > 0 && (
        <Svg width={vertical ? STITCH.width : length} height={vertical ? length : STITCH.width}>
          <Line
            x1={y}
            y1={y}
            x2={vertical ? y : length - y}
            y2={vertical ? length - y : y}
            stroke={color}
            strokeWidth={STITCH.width}
            strokeDasharray={STITCH.dash}
            strokeLinecap={STITCH.cap}
          />
        </Svg>
      )}
    </View>
  );
}

interface StitchBorderProps {
  /** L'arrondi de la vue cousue */
  radius?: number;
  /** Écart entre la couture et le bord ; par défaut celui des cadres de l'accueil, 0 = sur le bord */
  inset?: number;
  color?: string;
  /** Épaisseur du point ; par défaut celle des autocollants, l'écart suit */
  weight?: number;
  /** Un coin haut droit plus arrondi que les autres (la carte à collectionner) */
  topRight?: number;
}

export function StitchBorder({
  radius = 0,
  inset = stitchInset(STICKER_BASE_LARGE),
  color = stitchColor(true),
  weight = STITCH.width,
  topRight,
}: StitchBorderProps) {
  const [{ width, height }, onLayout] = useSize();
  // Le fil est centré sur son tracé : on rentre d'un demi-point pour qu'il reste entier
  const i = inset + weight / 2;
  const dash = `0 ${(2.8 * weight) / STITCH.width}`;
  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout} pointerEvents="none">
      {width > 0 && height > 0 && (
        <Svg width={width} height={height}>
          {topRight !== undefined ? (
            <Path
              d={roundedPath(i, i, width - i * 2, height - i * 2, Math.max(radius - i * 0.6, 0), Math.max(topRight - i * 0.6, 0))}
              fill="none"
              stroke={color}
              strokeWidth={weight}
              strokeDasharray={dash}
              strokeLinecap={STITCH.cap}
            />
          ) : (
          <Rect
            x={i}
            y={i}
            width={width - i * 2}
            height={height - i * 2}
            // Même arrondi de couture que les cadres (GlassSection)
            rx={Math.max(radius - i * 0.6, 0)}
            fill="none"
            stroke={color}
            strokeWidth={weight}
            strokeDasharray={dash}
            strokeLinecap={STITCH.cap}
          />
          )}
        </Svg>
      )}
    </View>
  );
}

/** Un rectangle arrondi dont le coin haut droit a son propre arrondi */
function roundedPath(x: number, y: number, w: number, h: number, r: number, tr: number) {
  return [
    `M ${x + r} ${y}`,
    `H ${x + w - tr}`,
    `A ${tr} ${tr} 0 0 1 ${x + w} ${y + tr}`,
    `V ${y + h - r}`,
    `A ${r} ${r} 0 0 1 ${x + w - r} ${y + h}`,
    `H ${x + r}`,
    `A ${r} ${r} 0 0 1 ${x} ${y + h - r}`,
    `V ${y + r}`,
    `A ${r} ${r} 0 0 1 ${x + r} ${y}`,
    'Z',
  ].join(' ');
}
