/**
 * BalancedText — un titre qui passe sur plusieurs lignes en lignes de longueur
 * égale, coupées au bon endroit (Lea, 2026-12-04) :
 *
 *    Une vie comme une        →      Une vie comme
 *    autre                           une autre
 *
 * Le `text-wrap: balance` du web, pour React Native : on laisse iOS couper une
 * première fois (invisible), on lit ses lignes, puis on recoupe au plus égal
 * avec des retours à la ligne. Les coupures restent naturelles
 * (utils/lineBreaks : jamais un mot seul, « une autre » ensemble).
 *
 * Pour tout titre de livre (ou autre texte libre) affiché en grand.
 */

import React, { useMemo, useState } from 'react';
import { Text, type TextLayoutEvent, type TextProps } from 'react-native';
import { balanceLines, keepLinesTogether } from '../../utils/lineBreaks';

export default function BalancedText({ children, style, onTextLayout, numberOfLines, ...rest }: TextProps & { children: string }) {
  const glued = useMemo(() => keepLinesTogether(children), [children]);
  /** Le titre recoupé, pour ce texte-là ; pas encore mesuré : il attend invisible, coupé par iOS */
  const [balanced, setBalanced] = useState<{ for: string; text: string } | null>(null);
  const shown = balanced?.for === children ? balanced.text : null;
  const setShown = (text: string) => setBalanced({ for: children, text });

  return (
    <Text
      {...rest}
      // Mesuré sans limite de lignes : sinon iOS ne compte que les lignes visibles
      numberOfLines={shown === null ? undefined : numberOfLines}
      style={[style, shown === null && { opacity: 0 }]}
      onTextLayout={(e) => {
        onTextLayout?.(e);
        if (shown !== null) return;
        const lines: TextLayoutEvent['nativeEvent']['lines'] = e.nativeEvent.lines;
        // Une ligne, ou trop long pour la limite : iOS coupe et finit en « … », on n'y touche pas
        if (lines.length < 2 || (numberOfLines && lines.length > numberOfLines)) return setShown(children);
        const chars = lines.reduce((n, l) => n + l.text.length, 0);
        const width = lines.reduce((w, l) => w + l.width, 0);
        // La plus longue ligne d'iOS tenait : aucune ligne recoupée ne doit la dépasser
        const maxWidth = Math.max(...lines.map((l) => l.width));
        const args = [lines.length, width / chars, maxWidth] as const;
        setShown(balanceLines(glued, ...args));
      }}
    >
      {shown ?? children}
    </Text>
  );
}
