/**
 * BESTIE BOOK BATTLE - Home Page (refonte Figma)
 * 
 * Page d'accueil de l'application : un en-tête et trois blocs.
 *
 * HEADER : bibliothèque (gauche) | PopEyes mascotte (centre)
 *   Les notifications ne sont plus ici : elles vivent dans Profil.
 *   La bibliothèque ouvre /library, la liste de tous tes challenges rangés sur
 *   des étagères : c'est là qu'on change de livre ou qu'on en ajoute un.
 * 1. LE LIVRE EN COURS : couverture, auteur, titre, pages, deadline, progression
 * 2. SÉLECTEUR DE PAGE : scroll pour choisir sa page + boutons annuler/valider
 * 3. TOP 3 : le podium du challenge, plus ta ligne si tu n'y es pas
 * 
 * Le fond est le papier uni (colors.bgApp), sans texture ni dégradé.
 * 
 * Données : tout vient de Supabase via les stores Zustand (authStore, projectStore, progressStore).
 */

import { useClubStore } from '../../stores/clubStore';
import { useExploreStore } from '../../stores/exploreStore';
import ClubAvatar from '../../components/ui/ClubAvatar';
import PressableScale from '../../components/ui/PressableScale';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    AppState,
    StyleSheet,
    Text,
    View,
    useWindowDimensions,
} from 'react-native';
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withSequence,
    withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Button3D from '../../components/Button3D';
import PageTransition from '../../components/PageTransition';
import PopEyes from '../../components/PopEyes';
import BookSection from '../../components/ui/BookSection';
import GlassButton from '../../components/ui/GlassButton';
import StreakPill from '../../components/ui/StreakPill';
import { addDays } from '../../components/ui/StreakDays';
import NoteTile from '../../components/ui/NoteTile';
import PageSection from '../../components/ui/PageSection';
import { StitchLine } from '../../components/ui/Stitch';
import LeaderboardSection from '../../components/ui/LeaderboardSection';
import { getAllUserPages } from '../../services/supabase/database';
import { myCoverUrl } from '../../services/myEdition';
import { updateWidgetData } from '../../utils/widget';
import { buildCaps, clubAverage } from '../../utils/track';
import { useLeaderboardParticipants } from '../../hooks/useLeaderboardParticipants';
import { useAuthStore } from '../../stores/authStore';
import { useGoalStore } from '../../stores/goalStore';
import { useProgressStore } from '../../stores/progressStore';
import { useAnnotationStore } from '../../stores/annotationStore';
import { useProjectStore } from '../../stores/projectStore';
import { colors, fonts, ROUND_BUTTON_SIZE, shadowAlpha, spacing, SPREAD_MIN_WIDTH, dropShadow } from '../../utils/constants';
import { feel, type FeelName } from '../../utils/feel';
import { oops } from '../../utils/notice';
import { dayString } from '../../utils/streak';
import { useMyStreak } from '../../hooks/useMyStreak';
import { useTabBarInset } from '../../components/ui/GlassTabBar';
import { BookOpenIcon, CirclePlusIcon, LibraryBigIcon } from 'lucide-react-native';
import { startAdding } from '../../utils/onboardingFlow';
import { useShallow } from 'zustand/react/shallow';


/**
 * Résout la source d'un avatar utilisateur.
 * - URL http(s) → { uri: url } avec cache busting si updatedAt fourni
 * - Ref locale connue → require()
 * - Sinon → fallback image BBB par défaut
 *
 * Le cache busting (?v=timestamp) force expo-image à recharger l'image
 * au lieu d'afficher une version en cache quand la photo a changé.
 */
/** Le sheet des paliers de série s'ouvre seul une fois par jour au plus, tous livres confondus */
const STREAK_GOAL_DAY_KEY = 'streakGoalShownDay';
/** Une série finie depuis plus longtemps ne propose plus rien */
const BROKEN_RECENT_DAYS = 7;

export default function HomeScreen() {
  const router = useRouter();
  useEffect(() => { const t = setTimeout(() => router.push({ pathname: "/wrapped", params: { id: "2490d493-c429-42d8-9d82-4de4e49894ca", demo: "1", start: "1" } } as never), 1500); return () => clearTimeout(t); }, []); // TEMP-DEBUG-HOME
  const insets = useSafeAreaInsets();
  // Place réservée sous le contenu pour la barre d'onglets flottante
  const tabBarInset = useTabBarInset();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  // iPhone Duo déplié : l'écran presque carré devient un livre ouvert. Page de
  // gauche le livre et « Ma page », page de droite le classement et le carnet
  // (étirés : en carrés, ils mangeaient tout l'écran)
  const spread = windowWidth >= SPREAD_MIN_WIDTH;
  // Petits écrans : l'accueil doit tenir sans défiler (règle de Lea)
  // - sous 830 pt (SE, mini) : chiffre de page plus petit ;
  // - sous 700 pt (SE) : classement réduit au 1er et à moi.
  // Le Duo déplié est bas (669 pt) mais chaque page a toute la hauteur
  const compactPage = !spread && windowHeight < 830;
  // Taille du chiffre de page : petite sur SE/mini, plus grosse sur les grands
  // écrans où il reste de la place (17 Pro, Pro Max)
  const pickerFontSize = spread ? 100 : windowHeight < 830 ? 60 : windowHeight < 900 ? 100 : 108;
  const compactLeaderboard = !spread && windowHeight < 700;
  // SE : marges resserrées aussi (entre les cadres et dans les cadres)
  const compactSpacing = compactLeaderboard;
  // Espace entre les cadres : serré sur SE, plus aéré sur les grands écrans
  const frameGap = { paddingTop: compactSpacing ? spacing.sm : compactPage ? spacing.md : spacing.lg };
  const { user } = useAuthStore(useShallow((s) => ({ user: s.user })));

  // ===== Stores Supabase =====
  const {
    challenges,
    activeChallenge,
    setLastProgressChallengeId,
    loadUserChallenges,
    challengesLoading,
    _hasHydrated,
  } = useProjectStore(
    useShallow((s) => ({
      challenges: s.challenges,
      activeChallenge: s.activeChallenge,
      setLastProgressChallengeId: s.setLastProgressChallengeId,
      loadUserChallenges: s.loadUserChallenges,
      challengesLoading: s.challengesLoading,
      _hasHydrated: s._hasHydrated,
    })),
  );
  const cachedMyProgress = useProjectStore((s) =>
    s.activeChallenge ? s.myProgress[s.activeChallenge.id] : undefined,
  );
  const loadAnnotations = useAnnotationStore((s) => s.loadAnnotations);
  const revealAfterSave = useAnnotationStore((s) => s.revealAfterSave);
  const notesChallengeId = useAnnotationStore((s) => s.challengeId);
  const notes = useAnnotationStore((s) => s.notes);
  const notesAhead = useAnnotationStore((s) => s.ahead);
  const readNoteIds = useAnnotationStore((s) => s.readIds);
  const revealedNoteIds = useAnnotationStore((s) => s.revealedIds);

  const {
    loadChallengeProgress,
    updateProgress,
    getUserProgressById,
    participants,
  } = useProgressStore(
    useShallow((s) => ({
      loadChallengeProgress: s.loadChallengeProgress,
      updateProgress: s.updateProgress,
      getUserProgressById: s.getUserProgressById,
      participants: s.participants,
    })),
  );

  const {
    secondaryGoal,
    history: goalHistory,
    loadActiveGoals,
    loadGoalHistory,
  } = useGoalStore(
    useShallow((s) => ({
      secondaryGoal: s.secondaryGoal,
      history: s.history,
      loadActiveGoals: s.loadActiveGoals,
      loadGoalHistory: s.loadGoalHistory,
    })),
  );


  // ===== État local =====
  const [currentPageInput, setCurrentPageInput] = useState(0);

  // Cache des pages sauvegardées par challenge.
  // Quand on switch de challenge, les données du store sont rechargées (async).
  // Sans ce cache, le picker afficherait 0 pendant le chargement.
  // Avec le cache, on affiche immédiatement la dernière page connue.
  const savedPagesByChallenge = useRef<Record<string, number>>({});

  // Pré-charge les pages de TOUS les challenges au montage (1 requête légère).
  // Comme ça quand on switch de challenge, le cache a déjà la bonne page.
  useEffect(() => {
    if (user?.id) {
      getAllUserPages(user.id).then((pages) => {
        savedPagesByChallenge.current = { ...savedPagesByChallenge.current, ...pages };
      });
    }
  }, [user?.id]);

  // Modals

  // Toast "feuille qui tombe" — affiche "+12" et descend doucement
  const [deltaText, setDeltaText] = useState('');
  const leafY = useSharedValue(0);
  const leafX = useSharedValue(0);
  const leafOpacity = useSharedValue(0);
  const leafRotate = useSharedValue(0);

  // Style animé : combine la descente (Y), le balancement (X),
  // la rotation et l'opacité en un seul transform fluide.
  const leafAnimStyle = useAnimatedStyle(() => ({
    opacity: leafOpacity.value,
    transform: [
      { translateY: leafY.value },
      { translateX: leafX.value },
      { rotate: `${leafRotate.value}deg` },
    ],
  }));

  // Plus de glissement depuis les bords : le bord droit ouvrait Activité, mais
  // il chevauchait le sélecteur de page, maintenant posé dans un cadre plus
  // étroit. La cloche de l'en-tête suffit.

  // ===== Chargement des données au montage =====
  // loadUserChallenges est déjà appelé par _layout.tsx via useEffect [user?.id].
  // Pas besoin de le refaire ici.
  useEffect(() => {
    if (activeChallenge?.id) {
      Promise.all([
        loadChallengeProgress(activeChallenge.id),
        loadActiveGoals(activeChallenge.id),
        loadGoalHistory(activeChallenge.id),
        // Le carnet : les notes débloquées changent à chaque page enregistrée
        loadAnnotations(activeChallenge.id, user?.id),
      ]);
    }
  }, [activeChallenge?.id]);

  // ===== Refresh silencieux au retour du foreground =====
  // Comme Instagram : on refresh TOUJOURS quand l'app revient au premier plan.
  // Le cache est déjà affiché (pas de spinner), les données fraîches le remplacent
  // silencieusement. La protection dans loadUserChallenges empêche l'écrasement
  // du cache par des résultats vides (token expiré + RLS).
  // On refresh aussi la progression + objectifs pour voir les updates des amis.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && user?.id) {
        loadUserChallenges(user.id);
        useClubStore.getState().loadMyClubs(user.id);
        useExploreStore.getState().loadWishes(user.id);
        const challengeId = useProjectStore.getState().activeChallenge?.id;
        if (challengeId) {
          loadChallengeProgress(challengeId);
          loadActiveGoals(challengeId);
          loadGoalHistory(challengeId);
          loadAnnotations(challengeId, user.id);
        }
      }
    });
    return () => sub.remove();
  }, [user?.id, loadUserChallenges, loadChallengeProgress, loadActiveGoals, loadGoalHistory]);

  // ===== Données dérivées =====
  // totalPages du challenge = édition de référence (pour widget, goals, etc.)
  const challengeTotalPages = activeChallenge?.total_pages || 100;

  // IMPORTANT : on vérifie que les participants correspondent bien au challenge actif.
  // Sans ce guard, quand on switch de livre, participants contient encore les données
  // de l'ancien challenge pendant un cycle de rendu (le temps que loadChallengeProgress
  // recharge les nouvelles données), ce qui provoque des données croisées
  // (ex: current_page de l'ancien livre divisé par totalPages du nouveau → % faux).
  const participantsMatchChallenge = participants.length > 0 &&
    participants[0].progress.challenge_id === activeChallenge?.id;

  const myProgress = participantsMatchChallenge && user
    ? getUserProgressById(user.id)
    : undefined;

  // totalPages du user = son édition personnelle (pour le picker et l'affichage)
  const totalPages = myProgress?.total_pages ?? challengeTotalPages;
  // Liseuse ou audio : j'avance en %, mon édition fait 100
  const inPercent = ((myProgress ?? cachedMyProgress)?.format ?? 'papier') !== 'papier';

  // Quand on a les bonnes données, on met en cache la page par challenge
  if (myProgress && activeChallenge?.id) {
    savedPagesByChallenge.current[activeChallenge.id] = myProgress.current_page;
  }

  // lastSavedPage : données fraîches si dispo, sinon cache du dernier passage
  const lastSavedPage = myProgress?.current_page
    ?? (activeChallenge?.id ? savedPagesByChallenge.current[activeChallenge.id] : undefined)
    ?? 0;

  // Sync le picker avec la page sauvegardée quand le challenge change ou les données arrivent
  useEffect(() => {
    setCurrentPageInput(lastSavedPage);
  }, [lastSavedPage, activeChallenge?.id]);

  // Savoir si l'utilisateur a bougé le scroll
  const hasChanged = currentPageInput !== lastSavedPage;

  // Le club du livre affiché (#238)
  const activeClub = useClubStore((s) => (activeChallenge?.club_id ? s.clubs[activeChallenge.club_id] : undefined));

  // Ma série : la gélule en haut à droite
  const myStreakInfo = useMyStreak();

  // Des jours manqués et assez de marque-pages en poche : on les propose, une fois par jour
  // et par livre, avant que la lecture du jour ne relance la série à 1.
  useEffect(() => {
    const { state, challengeId } = myStreakInfo;
    if (state !== 'missed' || !challengeId) return;
    const key = `streakSaveShown:${challengeId}`;
    const today = dayString(0);
    AsyncStorage.getItem(key)
      .then((shown) => {
        if (shown === today) return;
        AsyncStorage.setItem(key, today).catch(() => {});
        router.push('/streak-save');
      })
      .catch(() => {});
  }, [myStreakInfo.state, myStreakInfo.challengeId]);

  // Ma série est finie (trop de jours manqués pour les marque-pages) : on le dit
  // et on propose de la relancer avec un palier (#236). Palier atteint : on
  // propose le suivant. La série est par livre, mais le sheet ne s'ouvre seul
  // qu'UNE fois par jour, tous livres confondus (sinon il revient à chaque
  // changement de livre ou de club), et seulement pour une série finie depuis
  // moins d'une semaine (un vieux livre abandonné n'a rien à relancer).
  useEffect(() => {
    const { broken, challengeId, lastStreakDate, goal, days, state } = myStreakInfo;
    if (!challengeId || !lastStreakDate) return;
    const lastRead = lastStreakDate.split('T')[0];
    const reached = !!goal && days >= goal && (state === 'active' || state === 'atRisk');
    const recentlyBroken = broken && lastRead >= dayString(BROKEN_RECENT_DAYS);
    if (!recentlyBroken && !reached) return;
    // Une série se reconnaît à son premier jour
    const key = `streakGoalShown:${challengeId}`;
    const mark = broken ? `broken:${lastRead}` : `reached:${goal}:${addDays(lastRead, 1 - days)}`;
    const today = dayString(0);
    AsyncStorage.multiGet([key, STREAK_GOAL_DAY_KEY])
      .then(([[, shown], [, shownDay]]) => {
        if (shown === mark || shownDay === today) return;
        AsyncStorage.multiSet([[key, mark], [STREAK_GOAL_DAY_KEY, today]]).catch(() => {});
        router.push(reached ? `/streak-goal?reached=${goal}` : '/streak-goal');
      })
      .catch(() => {});
  }, [myStreakInfo.broken, myStreakInfo.challengeId, myStreakInfo.lastStreakDate, myStreakInfo.goal, myStreakInfo.days, myStreakInfo.state]);

  // Progression moyenne du groupe (basée sur les pourcentages individuels)
  const averagePercentage = participantsMatchChallenge
    ? Math.round(
        participants.reduce((acc, p) => acc + (p.percentage || 0), 0) / participants.length
      )
    : 0;

  // ===== Callback quand l'utilisateur scrolle le picker de pages =====
  const handlePageChange = useCallback((page: number) => {
    setCurrentPageInput(page);
  }, []);

  // ===== Enregistrer la progression (bouton check ✓) =====
  // Après la sauvegarde :
  // 1. Toast "feuille" affiche "+12" et descend doucement vers le bas
  // 2. Le compteur roulant et la barre animée du classement se déclenchent
  const handleSave = async () => {
    if (!hasChanged || !activeChallenge || !user) return;

    // Capture le delta AVANT la sauvegarde (après, lastSavedPage va changer)
    const previousPage = lastSavedPage;
    const delta = currentPageInput - previousPage;
    // Mon rang et mon % avant : pour savoir si je passe devant quelqu'un ou un cap
    const meBefore = participants.find((p) => p.progress.user_id === user.id);

    try {
      await updateProgress(activeChallenge.id, user.id, currentPageInput);
      setLastProgressChallengeId(activeChallenge.id);

      const meAfter = useProgressStore
        .getState()
        .participants.find((p) => p.progress.user_id === user.id);
      const moment = saveMoment(meBefore, meAfter, previousPage);
      feel(moment);
      // La dernière page vient de tomber : le récap de fin de livre (#258)
      if (moment === 'fini') {
        const finishedId = activeChallenge.id;
        setTimeout(() => router.push({ pathname: '/wrapped', params: { id: finishedId } }), 900);
      }

      // Ma progression a bougé : le serveur ouvre les notes que je viens de
      // dépasser. Elles arrivent en post-it pendant que la feuille tombe.
      revealAfterSave(activeChallenge.id, user.id, { from: previousPage, to: currentPageInput });

      // Lance le toast "feuille qui tombe" avec le delta
      if (delta !== 0) {
        setDeltaText(delta > 0 ? `+${delta}` : `${delta}`);

        // ── Opacité : apparaît vite, reste visible, puis s'efface doucement ──
        // 0→1 (150ms) → maintien 1.3s → 1→0 (1s)
        leafOpacity.value = withSequence(
          withTiming(0, { duration: 50 }),
          withTiming(1, { duration: 150 }),
          withDelay(1300, withTiming(0, { duration: 1000 })),
        );

        // ── Chute verticale : descend ~130px avec décélération ──
        // Easing.out(quad) = rapide au début, ralentit à la fin
        // → la feuille "arrive doucement au sol"
        leafY.value = withSequence(
          withTiming(0, { duration: 50 }),
          withTiming(130, { duration: 2500, easing: Easing.out(Easing.quad) }),
        );

        // ── Balancement latéral (le vent) : amplitude décroissante ──
        // 0 → +14 → -10 → +6 → 0 = oscillation qui se calme
        leafX.value = withSequence(
          withTiming(0, { duration: 50 }),
          withTiming(14, { duration: 650 }),
          withTiming(-10, { duration: 750 }),
          withTiming(6, { duration: 600 }),
          withTiming(0, { duration: 500 }),
        );

        // ── Rotation qui suit le balancement ──
        // Inclinaison légère dans le sens du mouvement latéral
        leafRotate.value = withSequence(
          withTiming(0, { duration: 50 }),
          withTiming(5, { duration: 650 }),
          withTiming(-3, { duration: 750 }),
          withTiming(2, { duration: 600 }),
          withTiming(0, { duration: 500 }),
        );
      }
    } catch (error) {
      console.error('Erreur lors de la sauvegarde:', error);
      // La dernière version de handleSave : la page a pu bouger depuis l'échec
      oops('Page pas enregistrée', error, { retry: () => saveRef.current() });
    }
  };
  const saveRef = useRef(handleSave);
  saveRef.current = handleSave;

  /**
   * Le moment à faire sentir après l'enregistrement : le plus fort l'emporte,
   * un seul son. Livre fini > passer devant quelqu'un > cap atteint > page posée.
   */
  const saveMoment = (
    before: { rank: number; percentage: number } | undefined,
    after: { rank: number; percentage: number } | undefined,
    previousPage: number,
  ): FeelName => {
    if (previousPage < totalPages && currentPageInput >= totalPages) return 'fini';
    if (before && after && participants.length > 1 && after.rank < before.rank) return 'depasser';
    if (
      before &&
      after &&
      caps.some((c) => c.state === 'current' && before.percentage < c.percent && after.percentage >= c.percent)
    )
      return 'objectif';
    return 'valider';
  };

  // ===== Annuler le changement (bouton undo ↩) =====
  const handleUndo = useCallback(() => {
    setCurrentPageInput(lastSavedPage);
  }, [lastSavedPage]);

  // ===== Le carnet, pour son carré du bento =====
  // Tant que le carnet chargé est celui d'un autre livre, le carré reste neutre
  const notesMatchChallenge = notesChallengeId === activeChallenge?.id;
  const revealedNotes = useMemo(
    () =>
      notesMatchChallenge
        ? notes.filter((note) => revealedNoteIds.includes(note.id) && !readNoteIds.includes(note.id))
        : [],
    [notesMatchChallenge, notes, revealedNoteIds, readNoteIds],
  );
  // À la une : la première des nouvelles, sinon la note la plus récente
  const featuredNote = useMemo(() => {
    if (!notesMatchChallenge) return null;
    if (revealedNotes.length > 0) return revealedNotes[0];
    return notes.reduce<(typeof notes)[number] | null>(
      (latest, note) => (!latest || note.created_at > latest.created_at ? note : latest),
      null,
    );
  }, [notesMatchChallenge, notes, revealedNotes]);
  // À feuilleter sur le carré : la une, puis les autres, de la plus récente à la plus ancienne
  const tileNotes = useMemo(() => {
    if (!featuredNote) return [];
    const rest = notes
      .filter((note) => note.id !== featuredNote.id && !revealedNotes.includes(note))
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    const fresh = revealedNotes.length > 0 ? revealedNotes : [featuredNote];
    return [...fresh, ...rest];
  }, [featuredNote, notes, revealedNotes]);

  // ===== Membres du club, pour le cadre Classement =====
  // Même hook que le classement complet : mêmes prénoms, mêmes photos, mêmes %.
  const { participants: leaderboardParticipants, myUserId } = useLeaderboardParticipants();
  // Les autres sur ma règle : où elles en sont, en % (leur édition n'est pas la mienne)
  const clubPins = useMemo(
    () => leaderboardParticipants.filter((p) => p.id !== myUserId),
    [leaderboardParticipants, myUserId],
  );

  // Seul dans le livre : pas de classement, le carnet prend toute la largeur
  const alone = participantsMatchChallenge && participants.length === 1;

  // ===== La piste du livre =====
  const myPercent = leaderboardParticipants.find((p) => p.id === myUserId)?.percentage ?? 0;
  // L'édition de référence du challenge : c'est en elle que les caps sont posés
  const caps = buildCaps([secondaryGoal, ...goalHistory], activeChallenge?.total_pages ?? 0);



  // ===== Mise à jour automatique du widget iOS =====
  useEffect(() => {
    if (!activeChallenge || !participantsMatchChallenge) return;

    const sorted = [...participants].sort(
      (a, b) => b.percentage - a.percentage
    );
    const top1 = sorted[0];
    const top2 = sorted.length > 1 ? sorted[1] : null;

    // Utiliser les pourcentages individuels (chaque participant a son propre total_pages)
    const avgProgress = participants.reduce(
      (acc, p) => acc + (p.percentage || 0), 0
    ) / (participants.length * 100);

    updateWidgetData({
      totalPages: challengeTotalPages,
      averageProgress: Math.min(avgProgress, 1),
      participant1Name: top1.user.first_name || 'Joueur 1',
      participant1Page: top1.progress.current_page,
      participant2Name: top2?.user.first_name ?? null,
      participant2Page: top2?.progress.current_page ?? null,
      lastUpdated: new Date().toISOString(),
    });
  }, [participants, activeChallenge?.id, totalPages]);

  return (
    <PageTransition>
    {/* La pastille de l'heure du Duo déplié prend le bord droit (insets.right) */}
    <View style={[styles.container, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      {/* ═══════════ HEADER ═══════════ */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        {/* Bibliothèque — toutes mes lectures, sur des étagères. Le même rond en
            verre que le « + » de la barre d'onglets */}
        <View style={[styles.headerSide, styles.headerSideStart]}>
          <GlassButton
            icon={LibraryBigIcon}
            onPress={() => router.push('/library')}
            accessibilityLabel="Mes lectures"
          />
          {/* Le book club du livre affiché (#238) : sa photo, collée à la bibliothèque.
              Toucher = ce book club dans l'onglet Clubs. Hors club, rien. */}
          {activeClub && (
            <PressableScale
              style={styles.clubButton}
              pressedScale={0.92}
              onPress={() => {
                useClubStore.getState().selectClub(activeClub.id);
                router.navigate('/(tabs)/clubs');
              }}
              accessibilityRole="button"
              accessibilityLabel={`Book club ${activeClub.name}`}
              accessibilityHint="Ouvre le book club"
            >
              <ClubAvatar club={activeClub} size={ROUND_BUTTON_SIZE} />
            </PressableScale>
          )}
        </View>

        {/* PopEyes mascotte — décoratif */}
        <PopEyes size="small" vector />

        {/* Ma série, en miroir de la bibliothèque. Les deux côtés partagent la
            largeur : PopEyes reste au centre, quelle que soit la gélule */}
        <View style={[styles.headerSide, styles.headerSideEnd]}>
          {myStreakInfo.loaded && (
            <StreakPill
              days={myStreakInfo.days}
              state={myStreakInfo.state}
              onPress={() => router.push('/streak')}
            />
          )}
        </View>
      </View>

      {/*
        Les trois cadres. AUCUN défilement sur l'accueil (règle de Lea) : une vue
        fixe, pas de ScrollView. Le livre et le bento gardent leur taille ; « Ma
        page » prend la place qui reste et son chiffre rétrécit pour y tenir, du
        SE au Pro Max, même avec le texte agrandi.
      */}
      <View
        style={[
          styles.frames,
          spread && styles.framesSpread,
          // De l'air au-dessus de la barre d'onglets, sauf sur SE où chaque point compte
          { paddingBottom: tabBarInset + (compactSpacing ? spacing.md : spacing['4xl']) },
        ]}
      >
      {/* Livre ouvert : la page de gauche. Sinon elle s'efface (display contents) */}
      <View style={spread ? styles.spreadPage : styles.noPage}>
      {/* ═══════════ CADRE 1 : LE LIVRE ═══════════ */}
      {activeChallenge && (
        <View style={[styles.bookSection, frameGap]}>
          <BookSection
            challenge={activeChallenge}
            coverUrl={myCoverUrl(activeChallenge, myProgress ?? cachedMyProgress)}
            // La piste du livre : où en est le groupe (Lea, 2026-11-10) ; seule, moi.
            // La moyenne, comme la fiche du livre : le même chiffre partout
            percent={alone || !participantsMatchChallenge ? myPercent : clubAverage(participants.map((p) => p.percentage || 0))}
            group={!alone && participantsMatchChallenge}
            caps={caps}
            // Seule et en % : Ma page dit déjà mon % en grand
            showPercent={!(alone && inPercent)}
            compact={compactSpacing}
            done={myPercent >= 100}
            onPress={() => router.push('/book')}
          />
        </View>
      )}

      {/* ═══════════ CADRE 2 : MA PAGE ═══════════ */}
      {activeChallenge ? (
        <View style={[styles.pageSection, frameGap]}>
          <PageSection
            key={activeChallenge.id}
            currentPage={currentPageInput}
            savedPage={lastSavedPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
            onSave={handleSave}
            onUndo={handleUndo}
            compact={compactSpacing}
            pickerFontSize={pickerFontSize}
            club={clubPins}
            unit={inPercent ? 'percent' : 'pages'}
            // Centré entre le cadre du livre et le bento : l'écart au-dessus
            // (frameGap) moins celui au-dessous (le haut du bento)
            centerBias={spread ? 0 : frameGap.paddingTop - (compactSpacing ? spacing.xs : spacing.md)}
            noteActions
          />
        </View>
      ) : !_hasHydrated || (challenges.length === 0 && challengesLoading) ? (
        /* ═══════════ ÉTAT CHARGEMENT : persist pas encore prêt OU fetch en cours sans cache ═══════════ */
        <View style={styles.emptyStateContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.emptyStateSubtitle, { marginTop: 16 }]}>
            Chargement de tes projets…
          </Text>
        </View>
      ) : (
        /* ═══════════ ÉTAT VIDE : AUCUN PROJET (chargement confirmé, vraiment vide) ═══════════ */
        <View style={styles.emptyStateContainer}>
          <BookOpenIcon size={80} color={colors.border} style={{ marginBottom: 24 }} />
          <Text style={styles.emptyStateTitle}>Aucun projet de lecture</Text>
          <Text style={styles.emptyStateSubtitle}>
            Crée un projet ou rejoins celui de tes amis pour commencer
          </Text>

          <View style={styles.emptyStateButtons}>
            <Button3D
              onPress={() => router.push(startAdding())}
              variant="primary"
              icon={CirclePlusIcon}
              iconPosition="left"
              style={{ width: '100%' }}
            >
              Créer un projet
            </Button3D>

            <Button3D
              onPress={() => router.push(startAdding(true))}
              variant="secondary"
              style={{ width: '100%' }}
            >
              Rejoindre un projet
            </Button3D>
          </View>
        </View>
      )}

      </View>

      {/* Le pli du livre ouvert, cousu */}
      {spread && activeChallenge && <StitchLine vertical style={styles.fold} />}

      {/* ═══════════ CADRE 3 : LE BENTO — CLASSEMENT ET CARNET ═══════════
        Deux carrés côte à côte : où je me situe dans le club, et la note à la une.
        Seul dans le livre, pas de classement : le carnet en une bande pleine largeur.
        Livre ouvert : la page de droite, l'un sous l'autre sur toute la hauteur. */}
      {activeChallenge && (
        <View
          style={[
            styles.bento,
            spread && styles.bentoSpread,
            { paddingTop: spread ? spacing.md : compactSpacing ? spacing.xs : spacing.md },
          ]}
        >
          {!alone && (
            <View style={styles.bentoCell}>
              <LeaderboardSection
                participants={leaderboardParticipants}
                myUserId={myUserId}
                onPress={() => router.push('/leaderboard')}
                compact={compactLeaderboard}
                square
                fill={spread}
              />
            </View>
          )}
          <View style={styles.bentoCell}>
            <NoteTile
              notes={tileNotes}
              myUserId={user?.id}
              freshCount={revealedNotes.length}
              aheadCount={notesMatchChallenge ? notesAhead.length : 0}
              myTotalPages={totalPages}
              wide={alone && !spread}
              fill={spread}
              onPress={() => router.push('/carnet')}
            />
          </View>
        </View>
      )}
      </View>

      {/* ═══════════ TOAST DELTA — FEUILLE QUI TOMBE ═══════════
        Toujours monté dans le DOM mais invisible (opacity: 0 par défaut).
        Quand on sauvegarde, les shared values animent :
        - leafY : descente verticale (0 → 130px)
        - leafX : balancement latéral (vent)
        - leafRotate : légère inclinaison qui suit le mouvement
        - leafOpacity : apparition → maintien → fondu
        pointerEvents none = ne bloque jamais les interactions.
      */}
      <Animated.View style={[styles.deltaToast, leafAnimStyle]} pointerEvents="none">
        <Text style={styles.deltaToastText}>{deltaText}</Text>
      </Animated.View>

    </View>
    </PageTransition>
  );
}

const styles = StyleSheet.create({
  // ===== CONTAINER PRINCIPAL =====
  container: {
    flex: 1,
    backgroundColor: colors.bgApp,
  },

  // Texture de fond semi-transparente

  // ===== HEADER =====
  // En-tête resserré (72 → 56 pt) pour que les trois cadres tiennent sans défiler
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  headerSide: {
    flex: 1,
    flexDirection: 'row',
  },
  headerSideStart: {
    gap: spacing.sm,
  },
  headerSideEnd: {
    justifyContent: 'flex-end',
  },
  // Le rond du club : la taille des boutons ronds, un liseré crème et l'ombre du verre
  clubButton: {
    width: ROUND_BUTTON_SIZE,
    height: ROUND_BUTTON_SIZE,
    borderRadius: ROUND_BUTTON_SIZE / 2,
    borderWidth: 2,
    borderColor: colors.white,
    overflow: 'hidden',
  },
  // La zone qui porte les trois cadres : la hauteur de l'écran, jamais plus
  frames: {
    flex: 1,
  },
  // Livre ouvert : deux pages côte à côte
  framesSpread: {
    flexDirection: 'row',
  },
  // minWidth 0 : sans lui, une page ne descend pas sous la largeur de son contenu
  // et les deux pages n'ont pas la même largeur
  spreadPage: {
    flex: 1,
    minWidth: 0,
  },
  // Hors livre ouvert, la page de gauche n'existe pas : ses cadres restent
  // dans la colonne
  noPage: {
    display: 'contents',
  },
  // La couture du pli, entre les deux pages
  fold: {
    marginTop: spacing.lg,
  },

  // ===== CADRE 1 : LE LIVRE =====
  // Les trois cadres sont espacés de 12 pt, comme sur la maquette : l'accueil
  // doit tenir sans défiler.
  // Au-dessus de « Ma page », qui se glisse dessous
  bookSection: {
    zIndex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },

  // ===== SECTION SÉLECTEUR DE PAGE =====
  // flex: 1 + center pour que le numéro sélectionné soit au milieu de l'écran.
  // Le cadre « Ma page » occupe toute la largeur, comme les deux autres
  // flexGrow : sur les grands écrans, ce cadre prend la place qui reste en bas
  pageSection: {
    // flex 1 + minHeight 0 : prend la place qui reste, et rétrécit s'il en manque
    flex: 1,
    minHeight: 0,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  // ===== LE BENTO (bas) : deux carrés, l'écart des cadres entre eux =====
  bento: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  // Livre ouvert : la page de droite, classement au-dessus du carnet
  bentoSpread: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'column',
  },
  bentoCell: {
    flex: 1,
  },

  // ===== ÉTAT VIDE =====
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyStateTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.textPrimary,
    marginBottom: 12,
    textAlign: 'center',
  },
  emptyStateSubtitle: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 48,
  },
  emptyStateButtons: {
    width: '100%',
    gap: 16,
  },

  // ===== TOAST DELTA — FEUILLE QUI TOMBE =====
  // Positionné juste en dessous de la zone des boutons undo/check (~58% de l'écran).
  // Le translateY de l'animation le fait descendre de 130px vers la section progression.
  deltaToast: {
    position: 'absolute',
    top: '58%',
    alignSelf: 'center',
    backgroundColor: shadowAlpha(0.85),
    paddingHorizontal: 16,
    paddingVertical: 5,
    borderRadius: 9999,
    boxShadow: dropShadow(2, 6, 0.12),
  },
  deltaToastText: {
    fontFamily: fonts.displayBold,
    fontSize: 20,
    color: colors.white,
  },

});
