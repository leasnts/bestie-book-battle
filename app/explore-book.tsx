/**
 * Route /explore-book — la fiche d'un livre de l'onglet Explorer, en sheet natif.
 * Une fiche d'information : les actions sont là, discrètes, pas un gros bouton.
 *
 *    ┌──────────────────────── ░▒▒░──┐
 *    │ ┌────┐ Fourth Wing      ░(↗)▒ │  ← partager, sur un lavis de la couverture
 *    │ │cov │ Rebecca Yarros         │
 *    │ │    │ 518 p. · 2023          │
 *    │ └────┘                         │
 *    │ [  ♥   ] [   ▶    ] [  ✓   ] │  ← trois gros boutons, icône sur le mot ;
 *    │ [Envie ] [  Lire  ] [  Lu  ] │    Envie et Lu en rouge une fois activés
 *    │ Passer toutes les épreuves…⌄  │  ← résumé, 9 lignes, toucher pour déplier
 *    │ (◉) Rebecca Yarros         ›  │
 *    │     29 livres                 │
 *    └───────────────────────────────┘
 *
 * Les actions, selon où en est le livre dans ma bibliothèque :
 * - **Envie** ♥ : mes envies, première étagère de l'onglet (rouge si gardé).
 * - **Lu** ✓ : pas dans ma bibliothèque → l'y range directement dans « Lus »
 *   (sans changer le livre de l'accueil) ; commencé → ma page passe à la
 *   dernière, posée comme une page de départ (ni pages du jour, ni série, ni
 *   notif). Un livre lu quitte mes envies. Le décocher demande confirmation ;
 *   ma page revient à la dernière vraiment lue (historique), sinon à 0.
 * - **Lire** ▶ : le livre va sur l'accueil à la page 0, sans question (ni
 *   page de départ ni date de fin) ; déjà dans ma PAL, il y passe. En cours →
 *   **Reprendre**, lu → **Voir** : il revient sur l'accueil.
 * - **Partager** ↗ : le partage iOS.
 * - La ligne de l'autrice ouvre ses livres par-dessus la fiche (`/explore-author`).
 *
 * Pas de note ni d'avis (pas de fiche produit, DESIGN.md). Le livre vient du
 * store (`selectedBook`).
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import { BookOpenIcon, CheckIcon, ChevronDownIcon, ChevronRightIcon, ChevronUpIcon, HeartIcon, PlayIcon, ShareIcon } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Share, StyleSheet, Text, View } from 'react-native';
import Button3D from '../components/Button3D';
import { AccentUnit } from '../components/ui/AccentWord';
import BookCover, { COVER_RATIO } from '../components/ui/BookCover';
import WatercolorCorner, { WATERCOLOR_OVERFLOW_RIGHT, WATERCOLOR_OVERFLOW_TOP } from '../components/ui/WatercolorCorner';
import { AuthorAvatar, type ExploreAuthor } from '../components/ui/ExploreAuthors';
import GlassButton from '../components/ui/GlassButton';
import PressableScale from '../components/ui/PressableScale';
import SheetPage, { SHEET_GUTTER } from '../components/ui/SheetPage';
import authorsCatalog from '../constants/exploreAuthors.json';
import { fetchAuthorBooks, fetchEditions, fetchSummary } from '../services/bookApi';
import { getUserHistory } from '../services/supabase/database';
import { supabase } from '../supabaseConfig';
import { createReading, settleMyReading } from '../services/onboarding';
import { useAuthStore } from '../stores/authStore';
import { useExploreStore } from '../stores/exploreStore';
import { useProjectStore } from '../stores/projectStore';
import { colors, fonts, ROUND_BUTTON_SIZE, spacing } from '../utils/constants';
import { extractCoverPalette } from '../utils/coverPalette';
import { feel } from '../utils/feel';
import { readingOf } from '../utils/library';
import { oops } from '../utils/notice';
import { compactText } from '../utils/normalizeText';
import { coverWash, NEUTRAL_WASH, type WashTints } from '../utils/watercolor';
import BalancedText from '../components/ui/BalancedText';

/** La couverture de la carte : un peu plus grande que celle de l'accueil (54), pas le sujet */
const COVER_W = 84;
const AUTHOR_AVATAR = 44;
const FACTS_SIZE = 14;
/** Du haut de l'en-tête collant (sous la poignée) au haut de la carte */
const WASH_ABOVE_HERO = 26;
/** Le résumé replié : assez pour donner envie, pas une page de texte */
const SUMMARY_LINES = 9;

const AUTHORS = authorsCatalog.authors as ExploreAuthor[];


export default function ExploreBookRoute() {
  const router = useRouter();
  // Posée sur la bibliothèque (une envie) : un retour, et fermer = tout fermer
  const { from } = useLocalSearchParams<{ from?: string }>();
  const book = useExploreStore((state) => state.selectedBook);
  const isFavorite = useExploreStore(
    (state) => !!book && state.favorites.some((f) => f.id === book.id),
  );
  const toggleFavorite = useExploreStore((state) => state.toggleFavorite);
  const challenges = useProjectStore((state) => state.challenges);
  const setActiveChallenge = useProjectStore((state) => state.setActiveChallenge);
  const myProgress = useProjectStore((state) => state.myProgress);
  const userId = useAuthStore((state) => state.user?.id ?? null);

  // Les résultats de recherche n'ont pas de pages : celles de l'édition la plus récente
  const [editionPages, setEditionPages] = useState<number | null>(null);
  useEffect(() => {
    setEditionPages(null);
    if (!book || book.pageCount) return;
    let cancelled = false;
    fetchEditions(book).then((editions) => {
      if (!cancelled) setEditionPages(editions[0]?.pageCount ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [book]);
  const pageCount = book?.pageCount ?? editionPages;

  // Le lavis du coin, sous le bouton partager, prend les couleurs de la couverture :
  // l'écran parle de CE livre (sans rien de coloré dessous, le verre ne se voit pas)
  const [wash, setWash] = useState<WashTints>(NEUTRAL_WASH);
  useEffect(() => {
    setWash(NEUTRAL_WASH);
    if (!book?.coverUrl) return;
    let cancelled = false;
    extractCoverPalette(book.coverUrl)
      .then((palette) => {
        if (!cancelled) setWash(coverWash(palette));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [book?.coverUrl]);

  // La première autrice : sa photo si elle est dans les auteur·ices d'Explorer
  const author = useMemo<ExploreAuthor | null>(() => {
    const name = book?.author?.split(',')[0].trim();
    if (!name) return null;
    const key = compactText(name);
    return AUTHORS.find((a) => compactText(a.name) === key) ?? { name, photoUrl: null };
  }, [book?.author]);

  // Le résumé, et combien de livres a l'autrice : deux recherches en ligne,
  // la fiche s'affiche sans les attendre
  const [summary, setSummary] = useState<string | null>(book?.description ?? null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [summaryLong, setSummaryLong] = useState(false);
  useEffect(() => {
    setSummary(book?.description ?? null);
    setSummaryOpen(false);
    if (!book) return;
    let cancelled = false;
    fetchSummary(book)
      .then((text) => !cancelled && setSummary(text))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [book]);

  const [authorCount, setAuthorCount] = useState<number | null>(null);
  useEffect(() => {
    setAuthorCount(null);
    if (!author) return;
    let cancelled = false;
    fetchAuthorBooks(author.name)
      .then((books) => !cancelled && setAuthorCount(books.length))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [author]);

  // Déjà dans ma bibliothèque ? Alors on l'ouvre au lieu d'en relancer un
  const inLibrary = useMemo(() => {
    if (!book) return null;
    const title = compactText(book.title);
    return challenges.find((c) => compactText(c.book_title) === title) ?? null;
  }, [book, challenges]);

  // Où j'en suis de ce livre : pas dans ma bibliothèque, non lu (PAL), en cours, lu
  const reading = inLibrary ? readingOf(myProgress[inLibrary.id]) : null;
  // « Lu » s'allume tout de suite : la base répond 2-3 s plus tard, et sans
  // retour on croyait que rien ne se passait (Lea, 2026-11-11)
  const [readOverride, setReadOverride] = useState<boolean | null>(null);
  useEffect(() => setReadOverride(null), [book?.id]);
  const isRead = readOverride ?? reading?.state === 'done';
  const [marking, setMarking] = useState(false);

  // Fermer la fiche, et la bibliothèque dessous si on vient d'elle
  const closeSheets = useCallback(() => {
    if (from) router.dismissAll();
    else router.back();
  }, [from, router]);

  // Lire : le livre va sur l'accueil, à la page 0, sans aucune question
  // (ni page de départ ni date de fin : Lea, 2026-11-11). Déjà là : il y revient.
  const [starting, setStarting] = useState(false);
  const handleRead = useCallback(async () => {
    if (!book || starting) return;
    if (inLibrary) {
      setActiveChallenge(inLibrary);
      closeSheets();
      router.navigate('/(tabs)');
      return;
    }
    if (!userId) return;
    setStarting(true);
    try {
      const challenge = await createReading(
        userId,
        { title: book.title, author: book.author, pages: pageCount ?? 0, cover: book.coverUrl, publisher: book.publisher },
        null,
      );
      await settleMyReading(challenge.id, userId, { format: 'papier', start: 0 });
      // createReading l'a déjà mis sur l'accueil
      useProjectStore.getState().loadMyProgress(userId);
      feel('valider');
      closeSheets();
      router.navigate('/(tabs)');
    } catch (error) {
      oops('Pas pu le commencer', error, { retry: handleRead });
    } finally {
      setStarting(false);
    }
  }, [book, starting, inLibrary, userId, pageCount, setActiveChallenge, router, closeSheets]);

  // Décocher « Lu » : une confirmation native (comme « Quitter le livre »).
  // Ma page revient à la dernière vraiment lue avant (l'historique), ou à 0 :
  // il repasse dans « En cours » ou « Non lus », jamais hors de ma bibliothèque.
  const confirmUnread = useCallback(async () => {
    if (!book || !userId || !inLibrary) return;
    let history: Awaited<ReturnType<typeof getUserHistory>> = [];
    try {
      history = await getUserHistory(inLibrary.id, userId);
    } catch (error) {
      oops('Pas pu le retirer des lus', error);
      return;
    }
    const total = inLibrary.total_pages;
    const before = history.find((h) => h.page_number < total)?.page_number ?? 0;

    Alert.alert('Retirer des lus ?', before > 0 ? `Ta page revient à ${before}` : 'Il repasse dans tes non lus', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Retirer',
        style: 'destructive',
        onPress: async () => {
          setReadOverride(false);
          try {
            // Posée comme une page de départ : pas d'historique ni de notif
            const { error } = await supabase.rpc('set_start_position', { p_challenge_id: inLibrary.id, p_page: before });
            if (error) throw error;
            const store = useProjectStore.getState();
            await Promise.all([store.loadUserChallenges(userId), store.loadMyProgress(userId)]);
          } catch (error) {
            setReadOverride(null);
            oops('Pas pu le retirer des lus', error);
          }
        },
      },
    ]);
  }, [book, userId, inLibrary]);

  const handleDone = useCallback(async () => {
    if (!book || !userId || marking) return;
    if (isRead) {
      confirmUnread();
      return;
    }
    setMarking(true);
    setReadOverride(true);
    feel('fini');
    // Lu, ce n'est plus une envie : il change d'état, il quitte l'étagère
    const explore = useExploreStore.getState();
    if (explore.favorites.some((f) => f.id === book.id)) explore.toggleFavorite(book);
    try {
      const store = useProjectStore.getState();
      if (inLibrary) {
        // Commencé ou dans ma PAL : ma page passe à la dernière de MON édition,
        // posée comme une page de départ : ni pages « lues aujourd'hui », ni
        // série, ni notif au groupe
        const mine = store.myProgress[inLibrary.id];
        const total =
          mine && mine.progress_percentage > 0
            ? Math.round((mine.current_page * 100) / mine.progress_percentage)
            : mine && mine.format !== 'papier'
              ? 100
              : inLibrary.total_pages;
        const { error } = await supabase.rpc('set_start_position', { p_challenge_id: inLibrary.id, p_page: total });
        if (error) throw error;
      } else {
        // Lu avant chapi : rangé dans « Lus », sans prendre la place du livre de l'accueil
        const previous = store.activeChallenge;
        const challenge = await createReading(
          userId,
          { title: book.title, author: book.author, pages: pageCount ?? 0, cover: book.coverUrl, publisher: book.publisher },
          null,
        );
        await settleMyReading(challenge.id, userId, { format: 'papier', start: challenge.total_pages });
        store.setActiveChallenge(previous);
      }
      await store.loadMyProgress(userId);
    } catch (error) {
      setReadOverride(null);
      oops('Pas pu le marquer lu', error, { retry: handleDone });
    } finally {
      setMarking(false);
    }
  }, [book, userId, isRead, marking, inLibrary, pageCount, confirmUnread]);

  const handleShare = useCallback(async () => {
    if (!book) return;
    try {
      await Share.share({
        message: `« ${book.title} »${book.author ? ` de ${book.author}` : ''} : on le lit ensemble ?`,
      });
    } catch {
      // partage annulé
    }
  }, [book]);

  // Ses livres, dans un sheet posé sur la fiche : le retour ramène à ce livre
  const handleAuthor = useCallback(() => {
    if (!author) return;
    router.push({ pathname: '/explore-author', params: { name: author.name } });
  }, [author, router]);


  if (!book) return null;

  const year = book.publishedDate?.slice(0, 4);
  // Le mot dit ce qui va se passer : commencer (nouveau, ou dans ma PAL),
  // reprendre (en cours), voir (déjà lu : il revient sur l'accueil)
  const readLabel =
    !inLibrary || reading?.state === 'unread' ? 'Lire' : reading?.state === 'reading' ? 'Reprendre' : 'Voir';

  return (
    <SheetPage
      title=""
      onBack={from ? () => router.back() : undefined}
      actions={<GlassButton icon={ShareIcon} onPress={handleShare} accessibilityLabel="Partager" />}
    >
      {/* Comme la carte du livre de l'accueil : la couverture à gauche ; à
          droite le titre, l'autrice, les repères, puis les trois actions.
          Remontée à hauteur du bouton partager, qui est seul dans l'en-tête */}
      <View style={styles.hero}>
        {/* Le lavis, rendu AVANT la carte : le titre passe par-dessus, le
            bouton en verre de l'en-tête aussi. Recalé sur le coin du sheet */}
        <WatercolorCorner tints={wash} style={styles.wash} />
        <View style={styles.cover}>
          <BookCover coverUrl={book.coverUrl} outlined />
        </View>
        <View style={styles.heroTexts}>
          <BalancedText style={styles.title} numberOfLines={3} accessibilityRole="header">
            {book.title}
          </BalancedText>
          {!!book.author && (
            <Text style={styles.heroAuthor} numberOfLines={1}>
              {book.author}
            </Text>
          )}
          {(!!pageCount || !!year) && (
            <Text style={styles.facts} accessibilityLabel={[pageCount && `${pageCount} pages`, year].filter(Boolean).join(', ')}>
              {!!pageCount && (
                <>
                  {pageCount}
                  <AccentUnit size={FACTS_SIZE} color={colors.textSecondary}>{' p.'}</AccentUnit>
                </>
              )}
              {!!pageCount && !!year && '  ·  '}
              {year}
            </Text>
          )}

        </View>
      </View>

      {/* Trois gros boutons qui se partagent la largeur, icône et mot dedans,
          tous en papier ; la lecture au centre. Icône et mot de la même couleur :
          encre au repos, crème une fois activé. Envie et Lu sont des bascules :
          activés, ils passent en rouge (on voit l'état d'un coup d'œil) */}
      <View style={styles.actions}>
        <Button3D
          variant={isFavorite ? 'accent' : 'secondary'}
          stacked
          iconComponent={
            <HeartIcon
              size={22}
              color={isFavorite ? colors.white : colors.textPrimary}
              fill={isFavorite ? colors.white : 'transparent'}
              strokeWidth={2.25}
            />
          }
          onPress={() => toggleFavorite(book)}
          accessibilityLabel="Envie"
          selected={isFavorite}
          style={styles.action}
        >
          Envie
        </Button3D>
        <Button3D
          variant="secondary"
          stacked
          iconComponent={
            readLabel === 'Lire' ? (
              <PlayIcon size={22} color={colors.textPrimary} strokeWidth={2.25} />
            ) : (
              <BookOpenIcon size={22} color={colors.textPrimary} strokeWidth={2.25} />
            )
          }
          onPress={handleRead}
          accessibilityLabel={readLabel === 'Lire' ? 'Commencer la lecture' : `${readLabel}, sur l’accueil`}
          style={styles.action}
        >
          {readLabel}
        </Button3D>
        <Button3D
          variant={isRead ? 'accent' : 'secondary'}
          stacked
          iconComponent={<CheckIcon size={22} color={isRead ? colors.white : colors.textPrimary} strokeWidth={2.5} />}
          onPress={handleDone}
          accessibilityLabel="Lu"
          selected={isRead}
          style={styles.action}
        >
          Lu
        </Button3D>
      </View>

      {!!summary && (
        <PressableScale
          onPress={() => summaryLong && setSummaryOpen((open) => !open)}
          style={styles.summaryBox}
          accessibilityRole={summaryLong ? 'button' : undefined}
          accessibilityHint={summaryLong ? (summaryOpen ? 'Replier le résumé' : 'Lire tout le résumé') : undefined}
        >
          <Text style={styles.summary} numberOfLines={summaryOpen ? undefined : SUMMARY_LINES}>
            {summary}
          </Text>
          {/* Le résumé entier, invisible et sans limite : on compte ses lignes
              pour ne montrer « Voir plus » que s'il est vraiment coupé */}
          <Text
            style={[styles.summary, styles.measure]}
            onTextLayout={(e) => setSummaryLong(e.nativeEvent.lines.length > SUMMARY_LINES)}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            pointerEvents="none"
          >
            {summary}
          </Text>
          {/* Le mot et sa flèche : on voit que ça se déplie */}
          {summaryLong && (
            <View style={styles.moreRow} importantForAccessibility="no-hide-descendants">
              <Text style={styles.more}>{summaryOpen ? 'Voir moins' : 'Voir plus'}</Text>
              {summaryOpen ? (
                <ChevronUpIcon size={18} color={colors.textPrimary} strokeWidth={2.5} />
              ) : (
                <ChevronDownIcon size={18} color={colors.textPrimary} strokeWidth={2.5} />
              )}
            </View>
          )}
        </PressableScale>
      )}

      {author && (
        <PressableScale
          onPress={handleAuthor}
          style={styles.author}
          accessibilityRole="button"
          accessibilityLabel={authorCount ? `${author.name}, ${authorCount} livres` : author.name}
          accessibilityHint="Voir ses livres"
        >
          <AuthorAvatar author={author} size={AUTHOR_AVATAR} />
          <View style={styles.authorTexts}>
            <Text style={styles.authorName} numberOfLines={1}>
              {author.name}
            </Text>
            {authorCount !== null && authorCount > 1 && (
              <Text style={styles.authorCount}>{authorCount} livres</Text>
            )}
          </View>
          <ChevronRightIcon size={20} color={colors.textTertiary} strokeWidth={2.25} />
        </PressableScale>
      )}
    </SheetPage>
  );
}

const styles = StyleSheet.create({
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    // Le haut de la carte au niveau du bouton partager (en-tête : 44 + 12)
    marginTop: -(ROUND_BUTTON_SIZE + spacing.md),
  },
  // Là où le posait l'en-tête : coin haut droit du sheet, au-dessus du bouton
  wash: {
    top: -(WATERCOLOR_OVERFLOW_TOP + WASH_ABOVE_HERO),
    right: -(SHEET_GUTTER + WATERCOLOR_OVERFLOW_RIGHT),
  },
  cover: {
    width: COVER_W,
    aspectRatio: COVER_RATIO,
  },
  heroTexts: {
    flex: 1,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 27,
    color: colors.textPrimary,
    // Ne passe jamais sous le bouton partager
    paddingRight: ROUND_BUTTON_SIZE + spacing.sm,
  },
  heroAuthor: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.textTertiary,
    marginTop: 2,
  },
  facts: {
    fontFamily: fonts.bodySemiBold,
    fontSize: FACTS_SIZE,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing['2xl'],
  },
  action: {
    flex: 1,
  },
  summaryBox: {
    marginTop: spacing['2xl'],
  },
  summary: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
  },
  // Hors du flux, à la largeur du résumé
  measure: {
    position: 'absolute',
    left: 0,
    right: 0,
    opacity: 0,
  },
  moreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  more: {
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textPrimary,
  },
  author: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing['2xl'],
  },
  authorTexts: {
    flex: 1,
    gap: 2,
  },
  authorName: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: colors.textPrimary,
  },
  authorCount: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.textTertiary,
  },
});
