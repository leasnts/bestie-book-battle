/**
 * Composant BookCover
 *
 * Une couverture de livre, partagée entre la carte du livre en cours (accueil)
 * et la bibliothèque (sheet « Mes lectures »).
 *
 * La couverture seule, avec une ombre latérale (et un filet fin si
 * `outlined`, pour détacher une couverture claire du fond). Un livre fini
 * n'a plus de fond noir ni de marque-page ✓ (Lea, 2026-12-02).
 *
 * La couverture REMPLIT son parent : c'est le parent qui fixe la taille. Ça
 * permet à l'accueil de l'étirer à la hauteur du texte, et à la bibliothèque
 * de lui donner une taille fixe.
 */

import { Image } from "expo-image";
import React from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import {
  colors,
  creamAlpha,
  inkAlpha,
  shadowAlpha,
  dropShadow,
} from "../../utils/constants";

/** Ratio d'une couverture : 50:70 (largeur:hauteur) */
export const COVER_RATIO = 50 / 70;

// Image par défaut si pas de couverture
const DEFAULT_COVER = require("../../assets/images/random_cover_1.png");

// Le « vrai livre » posé sur chaque couverture (scripts/generate-cover-overlay.py,
// variante pelliculé) : reliure et charnière à gauche, reflet glacé en
// diagonale, bords arrondis. Deux calques : les ombres en noir, la lumière en blanc.
const COVER_SHADE = require("../../assets/images/cover-shade.png");
const COVER_LIGHT = require("../../assets/images/cover-light.png");

/**
 * La finition « vrai livre », à poser par-dessus N'IMPORTE quelle couverture
 * (le parent la rogne à ses coins). Partout où l'app montre une couverture.
 */
export const CoverFinish = () => (
  <>
    <Image
      source={COVER_SHADE}
      style={StyleSheet.absoluteFill}
      contentFit="fill"
      pointerEvents="none"
    />
    <Image
      source={COVER_LIGHT}
      style={StyleSheet.absoluteFill}
      contentFit="fill"
      pointerEvents="none"
    />
  </>
);

/**
 * Une couverture à partir d'une URL, avec sa finition : remplace un simple
 * `<Image>` de couverture. `style` fixe taille et rayon, comme pour l'image.
 */
export function CoverImage({
  uri,
  style,
  transition,
  full,
}: {
  uri: string;
  style?: StyleProp<ViewStyle>;
  transition?: number;
  /** Garder l'image en pleine résolution : pour une couverture agrandie par une transformation */
  full?: boolean;
}) {
  return (
    <View style={[styles.coverImageBox, style]}>
      <Image
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={transition}
        allowDownscaling={!full}
      />
      <CoverFinish />
    </View>
  );
}

/** La couverture + sa finition par-dessus */
const TexturedCover = ({
  coverUrl,
}: {
  coverUrl: string | null | undefined;
}) => (
  <View style={styles.cover}>
    <Image
      source={resolveCoverImage(coverUrl)}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
    />
    <CoverFinish />
  </View>
);

/**
 * Résout la source d'image.
 * Si c'est une URL http(s), on renvoie { uri: url }. Sinon, l'image par défaut.
 */
export const resolveCoverImage = (ref: string | null | undefined) => {
  if (!ref) return DEFAULT_COVER;
  if (ref.startsWith("http://") || ref.startsWith("https://")) {
    return { uri: ref };
  }
  return DEFAULT_COVER;
};

interface BookCoverProps {
  coverUrl: string | null | undefined;
  /** true = filet fin autour d'une couverture non terminée */
  outlined?: boolean;
}

/**
 * Plus de variante « terminé » (fond noir + marque-page ✓) : un livre fini
 * garde sa couverture telle quelle (Lea, 2026-12-02).
 */
export default function BookCover({
  coverUrl,
  outlined = false,
}: BookCoverProps) {
  return (
    <View style={styles.shadow}>
      <TexturedCover coverUrl={coverUrl} />
      {outlined && <View style={styles.outline} pointerEvents="none" />}
    </View>
  );
}

const COVER_SHADOW = {
  boxShadow: dropShadow(0, 3, 0.12, -2),
} as const;

const styles = StyleSheet.create({
  shadow: {
    width: "100%",
    height: "100%",
    borderRadius: 2,
    ...COVER_SHADOW,
  },
  cover: {
    width: "100%",
    height: "100%",
    borderRadius: 2,
    overflow: "hidden",
  },
  coverImageBox: {
    overflow: "hidden",
  },
  // Posé PAR-DESSUS l'image : une bordure sur le conteneur rognerait la couverture
  outline: {
    ...StyleSheet.absoluteFill,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: inkAlpha(0.15),
  },

  // ── Livre terminé ──
  // Fond sombre derrière la couverture — déborde de 3 px de chaque côté
  // React Native n'a pas de `box-shadow: inset` : on simule les ombres internes
  // avec des bordures semi-transparentes (reflet en haut/gauche, ombre en bas/droite)
  // Le marque-page déborde légèrement au-dessus de la couverture
});
