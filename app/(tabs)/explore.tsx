/**
 * Onglet Explorer — trouver la prochaine lecture du club.
 *
 *    ┌───────────────────────────────┐
 *    │ Explorer                      │
 *    │ ( 🔍 Titre, auteur, saga    ) │
 *    │                               │
 *    │ Nouveautés                    │
 *    │ ▐██▌ ┏━━┓ ▛▀▀▜ ▐██▌ →         │
 *    │ ░░░░░░░░░░░░░░░░░░░░          │
 *    │ Populaire sur les réseaux     │
 *    │ ▐██▌ ┏━━┓ ▛▀▀▜ ▐██▌ →         │
 *    │ ░░░░░░░░░░░░░░░░░░░░          │
 *    │ Auteur·ices                   │
 *    │ (▐█▌) (▐█▌) (▐█▌) (▐█▌) →     │
 *    │ Genres                        │
 *    │ [Contempo    ] [Thriller    ] │
 *    │ [▐▌▐▌▐▌      ] [▐▌▐▌▐▌      ] │
 *    │ …                             │
 *    └───────────────────────────────┘
 *
 * - **Recherche** : titre, auteur ou saga. Taper remplace les étagères par les
 *   résultats au fil de la frappe (Apple Books, repli Open Library ; les
 *   livres des étagères qui correspondent d'abord, sans attendre le réseau).
 * - **Nouveautés** : en premier, parus ces derniers mois et déjà bien lus.
 *   Avec **Populaire sur les réseaux**, renouvelée le 1er du mois sans
 *   republier l'app (Lea, 2026-12-02) : tâche Claude planifiée →
 *   constants/exploreMonthly.json → GitHub Action → table explore_shelves
 *   (scripts/publish-explore-shelves.mjs). La liste intégrée sert de repli.
 * - **Populaire sur les réseaux** : les livres qui tournent en ce moment
 *   (TikTok, Instagram…), sans nommer un réseau en particulier.
 * - **Auteur·ices** : une vingtaine de connu·es du moment, des visages en tête
 *   (Lea, 2026-12-02), initiales intercalées ensuite ; toucher lance la recherche
 *   (constants/exploreAuthors.json, scripts/build-explore-authors.mjs).
 * - **Genres** : en dernier (Lea, 2026-12-02), une grille de cartes aquarelle à
 *   deux colonnes, trois couvertures du genre en bas pour donner envie ;
 *   toucher un genre remplace la page par la liste de ses livres (bouton retour
 *   pour revenir). Rester dans l'onglet évite d'empiler un sheet sous la fiche.
 *
 * Une vingtaine de livres par étagère, une quinzaine par genre : avec huit,
 * on arrivait vite au bout (Lea, 2026-11-11).
 *
 * Tous ces livres sont choisis à la main et figés dans
 * constants/exploreCatalog.json (s'affichent sans réseau ; régénérer avec
 * scripts/build-explore-catalog.mjs).
 *
 * Toucher un livre ouvre sa fiche (route /explore-book, sheet natif) : lancer
 * une lecture, le garder en envie, le partager.
 *
 * Fond papier uni, SANS le dégradé de l'accueil : les étagères
 * s'effacent aux bords en fondu couleur papier, qui ferait une bande claire
 * sur les taches. Titre ferré à gauche, comme tous les titres de l'app.
 */

import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ChevronLeftIcon, CircleXIcon, SearchIcon } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PageTransition from '../../components/PageTransition';
import BookResultRow, { BookResultSkeleton } from '../../components/ui/BookResultRow';
import ExploreAuthors, { type ExploreAuthor } from '../../components/ui/ExploreAuthors';
import ExploreGenres, { type ExploreGenre } from '../../components/ui/ExploreGenres';
import ExploreShelf from '../../components/ui/ExploreShelf';
import GlassButton from '../../components/ui/GlassButton';
import { useTabBarInset } from '../../components/ui/GlassTabBar';
import authorsCatalog from '../../constants/exploreAuthors.json';
import catalog from '../../constants/exploreCatalog.json';
import { useBookSearch } from '../../hooks/useBookSearch';
import { useExploreStore } from '../../stores/exploreStore';
import type { BookSearchResult } from '../../types/bookSearch';
import { borderRadius, colors, fontSize, fonts, shadows, spacing } from '../../utils/constants';


const SHELVES = catalog.shelves as ExploreGenre[];
/**
 * Les tendances sur les réseaux et les nouveautés, hors grille des genres : la
 * liste intégrée ne sert que tant que celle du mois (Supabase) n'est pas arrivée
 */
const BUNDLED_TRENDING = SHELVES.find((shelf) => shelf.key === 'booktok');
const BUNDLED_NEW_RELEASES = SHELVES.find((shelf) => shelf.key === 'new');
/** L'ordre des genres : on varie dès le début, pour parler à tout le monde */
const GENRE_ORDER = [
  'contemporary',
  'thriller',
  'fantasy',
  'feel-good',
  'science-fiction',
  'romance',
  'historical',
  'classics',
  'horror',
  'young-adult',
  'comics',
  'romantasy',
  'self-help',
  'nonfiction',
];
const GENRES = GENRE_ORDER.map((key) => SHELVES.find((shelf) => shelf.key === key)).filter(
  (shelf): shelf is ExploreGenre => !!shelf,
);

const AUTHORS = authorsCatalog.authors as ExploreAuthor[];

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const tabBarInset = useTabBarInset();
  const router = useRouter();
  const { query, setQuery, results, isSearching, error, clearResults } = useBookSearch();
  const openBook = useExploreStore((state) => state.openBook);
  const monthlyShelves = useExploreStore((state) => state.monthlyShelves);
  const loadMonthlyShelves = useExploreStore((state) => state.loadMonthlyShelves);
  const [genre, setGenre] = useState<ExploreGenre | null>(null);

  // Les étagères du mois : la copie du téléphone s'affiche, la nouvelle la remplace en silence
  useEffect(() => {
    loadMonthlyShelves();
  }, [loadMonthlyShelves]);
  const newReleases = monthlyShelves.new ?? BUNDLED_NEW_RELEASES;
  const trending = monthlyShelves.booktok ?? BUNDLED_TRENDING;

  const handleOpen = useCallback(
    (book: BookSearchResult) => {
      Keyboard.dismiss();
      openBook(book);
      router.push('/explore-book');
    },
    [openBook, router],
  );

  const searching = query.trim().length > 0;
  const bottomSpace = tabBarInset + spacing['2xl'];

  return (
    <PageTransition>
      <View style={styles.container}>
        <View style={[styles.header, { paddingTop: insets.top + spacing.lg }]}>
          <Text style={styles.headerTitle} accessibilityRole="header">
            Explorer
          </Text>

          <View style={styles.searchField}>
            <SearchIcon size={18} color={colors.placeholder} />
            <TextInput
              style={styles.searchInput}
              placeholder="Titre, auteur, saga"
              placeholderTextColor={colors.placeholder}
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              returnKeyType="search"
              clearButtonMode="never"
              accessibilityLabel="Chercher un livre"
            />
            {searching && (
              <Pressable
                onPress={clearResults}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Effacer la recherche"
              >
                <CircleXIcon size={18} color={colors.placeholder} />
              </Pressable>
            )}
          </View>
        </View>

        {searching ? (
          <FlatList
            data={results}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <BookResultRow book={item} onPress={() => handleOpen(item)} />}
            ListEmptyComponent={
              isSearching ? (
                <>
                  <BookResultSkeleton />
                  <BookResultSkeleton />
                  <BookResultSkeleton />
                  <BookResultSkeleton />
                </>
              ) : (
                <Text style={styles.emptyText}>{error ?? 'Aucun résultat'}</Text>
              )
            }
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.results, { paddingBottom: bottomSpace }]}
          />
        ) : genre ? (
          <FlatList
            data={genre.books}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <BookResultRow book={item} onPress={() => handleOpen(item)} />}
            ListHeaderComponent={
              <View style={styles.genreHeader}>
                <GlassButton icon={ChevronLeftIcon} onPress={() => setGenre(null)} accessibilityLabel="Retour" />
                <Text style={styles.genreTitle} accessibilityRole="header" numberOfLines={1}>
                  {genre.label}
                </Text>
              </View>
            }
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.results, { paddingBottom: bottomSpace }]}
          />
        ) : (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.shelves, { paddingBottom: bottomSpace }]}
          >
            {newReleases && (
              <ExploreShelf label={newReleases.label} books={newReleases.books} onSelect={handleOpen} />
            )}
            {trending && (
              <ExploreShelf label={trending.label} books={trending.books} onSelect={handleOpen} />
            )}
            <ExploreAuthors authors={AUTHORS} onSelect={setQuery} />
            {/* Les genres en dernier, en grille : on finit l'écran en flânant (Lea, 2026-12-02) */}
            <ExploreGenres genres={GENRES} onSelect={setGenre} />
          </ScrollView>
        )}
      </View>
    </PageTransition>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgApp,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.lg,
  },
  // Ferré à gauche : aucun titre centré dans l'app
  headerTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 28,
    color: colors.textPrimary,
  },
  searchField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 48,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    ...shadows.xs,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
  },
  shelves: {
    paddingTop: spacing.sm,
    gap: spacing['3xl'],
  },
  results: {
    paddingHorizontal: spacing.lg,
  },
  genreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  genreTitle: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: fontSize.md,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  emptyText: {
    paddingTop: spacing['2xl'],
    textAlign: 'center',
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: colors.textTertiary,
  },
});
