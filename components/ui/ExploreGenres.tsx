/**
 * Composant ExploreGenres
 *
 * Les genres de l'onglet Explorer, en dernier (Lea, 2026-12-02) : une grille à
 * deux colonnes de cartes larges, qui s'empilent sans défiler de côté. Sur le
 * même papier aquarelle que l'en-tête du profil (rouge, chocolat, un peu de
 * beurre), nom en blanc comme le prénom (Lea, 2026-10-27). L'aquarelle est UNE
 * bande (scripts/generate-genre-wash.py) : chaque carte en montre sa tranche,
 * les deux cartes d'une ligne se suivent et se lisent comme une seule peinture.
 *
 *    Genres
 *    ┌────────────────┐ ┌────────────────┐
 *    │Contempo        │ │Thriller        │
 *    │                │ │                │
 *    │▐▌▐▌▐▌        ☕│ │▐▌▐▌▐▌        ◎│   ← trois couvertures du genre,
 *    └────────────────┘ └────────────────┘     en éventail, pour donner envie
 *
 * L'illustration (aquarelle de Lea, assets/images/genres) est teintée en blanc,
 * très légère, grande et coupée par le bord, comme le mot en filigrane des notes.
 *
 * Essayés et rejetés : cadres en verre, une paire Lowki par carte (texte
 * dépareillé ou illisible en ton sur ton), couture en pointillés, grille de
 * quatre colonnes (« moche »), rangée qui défile de côté (remplacée le 2026-12-02).
 *
 * Toucher un genre ouvre tous ses livres (l'écran Explorer passe en liste).
 */

import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { BookSearchResult } from '../../types/bookSearch';
import { borderRadius, colors, creamAlpha, dropShadow, fontSize, fonts, spacing } from '../../utils/constants';
import { CoverImage } from './BookCover';
import PressableScale from './PressableScale';

const SIDE = spacing.lg;
const GAP = spacing.sm;
/** Deux cartes par ligne ; assez haute pour le nom en haut et les couvertures en bas */
const TILE_H = 100;
const RADIUS = borderRadius.md;
const ILLUSTRATION = 96;
/** Les couvertures d'inspiration : petites, pour ne pas voler la vedette au nom */
const COVER_W = 42;
const COVER_H = Math.round(COVER_W * 1.4);
const COVER_STEP = 26;
const COVERS = 3;
/** L'éventail : la première penche à gauche, la dernière à droite */
const COVER_TILT = [-8, 0, 8];
/** Elles sortent par le bas de la carte, coupées au tiers (Lea, 2026-12-02) */
const COVER_BLEED = Math.round(COVER_H / 3);

const WASH = require('../../assets/images/watercolor/genres-wash.jpg');
/** La bande d'aquarelle couvre 14 cartes ; au-delà, on repart du début */
const WASH_CARDS = 14;

export interface ExploreGenre {
  key: string;
  label: string;
  books: BookSearchResult[];
}

/** L'illustration de chaque genre */
const ILLUSTRATIONS: Record<string, number> = {
  contemporary: require('../../assets/images/genres/contemporary.png'),
  thriller: require('../../assets/images/genres/thriller.png'),
  fantasy: require('../../assets/images/genres/fantasy.png'),
  'feel-good': require('../../assets/images/genres/feel-good.png'),
  'science-fiction': require('../../assets/images/genres/science-fiction.png'),
  romance: require('../../assets/images/genres/romance.png'),
  historical: require('../../assets/images/genres/historical.png'),
  classics: require('../../assets/images/genres/classics.png'),
  horror: require('../../assets/images/genres/horror.png'),
  'young-adult': require('../../assets/images/genres/young-adult.png'),
  comics: require('../../assets/images/genres/comics.png'),
  romantasy: require('../../assets/images/genres/romantasy.png'),
  'self-help': require('../../assets/images/genres/self-help.png'),
  nonfiction: require('../../assets/images/genres/nonfiction.png'),
};

interface ExploreGenresProps {
  genres: ExploreGenre[];
  onSelect: (genre: ExploreGenre) => void;
}

export default function ExploreGenres({ genres, onSelect }: ExploreGenresProps) {
  const { width } = useWindowDimensions();
  const tileW = Math.floor((width - SIDE * 2 - GAP) / 2);

  return (
    <View style={styles.section}>
      <Text style={styles.title} accessibilityRole="header">
        Genres
      </Text>

      <View style={styles.grid}>
        {genres.map((genre, index) => {
          const illustration = ILLUSTRATIONS[genre.key];
          const covers = genre.books.filter((book) => !!book.coverUrl).slice(0, COVERS);
          return (
            <PressableScale
              key={genre.key}
              style={[styles.tile, { width: tileW }]}
              pressedScale={0.97}
              onPress={() => onSelect(genre)}
              accessibilityRole="button"
              accessibilityLabel={genre.label}
              accessibilityHint="Voir les livres de ce genre"
            >
              {/* Sa tranche de la bande : décalée d'autant de cartes qu'il y en a avant elle */}
              <Image
                source={WASH}
                style={[
                  styles.wash,
                  { width: WASH_CARDS * (tileW + GAP), left: -(index % WASH_CARDS) * (tileW + GAP) },
                ]}
                contentFit="fill"
              />
              {illustration && (
                <Image
                  source={illustration}
                  style={styles.illustration}
                  contentFit="contain"
                  tintColor={creamAlpha(1)}
                  pointerEvents="none"
                />
              )}
              <Text style={styles.label} numberOfLines={2}>
                {genre.label}
              </Text>
              <View style={styles.covers} pointerEvents="none">
                {covers.map((book, i) => (
                  <CoverImage
                    key={book.id ?? i}
                    uri={book.coverUrl!}
                    style={[
                      styles.cover,
                      { left: i * COVER_STEP, zIndex: i, transform: [{ rotate: `${COVER_TILT[i]}deg` }] },
                    ]}
                  />
                ))}
              </View>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  title: {
    paddingHorizontal: SIDE,
    fontFamily: fonts.display,
    fontSize: fontSize.md,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  grid: {
    paddingHorizontal: SIDE,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
  },
  // Même taille pour tous : un nom trop long passe à la ligne, jamais en plus petit
  tile: {
    height: TILE_H,
    borderRadius: RADIUS,
    overflow: 'hidden',
    padding: spacing.md,
  },
  wash: {
    position: 'absolute',
    top: 0,
    height: TILE_H,
  },
  // Déborde en bas à droite, penchée : la section la coupe
  illustration: {
    position: 'absolute',
    right: -14,
    bottom: -22,
    width: ILLUSTRATION,
    height: ILLUSTRATION,
    transform: [{ rotate: '-10deg' }],
    opacity: 0.22,
  },
  label: {
    fontFamily: fonts.bodyBold,
    fontSize: 14,
    lineHeight: 18,
    color: colors.white,
  },
  // En bas à gauche, un peu de travers, coupées par le bas de la carte
  covers: {
    position: 'absolute',
    left: spacing.md,
    bottom: -COVER_BLEED,
    width: COVER_STEP * (COVERS - 1) + COVER_W,
    height: COVER_H,
  },
  cover: {
    position: 'absolute',
    bottom: 0,
    width: COVER_W,
    height: COVER_H,
    borderRadius: 3,
    boxShadow: dropShadow(2, 4, 0.3),
  },
});
