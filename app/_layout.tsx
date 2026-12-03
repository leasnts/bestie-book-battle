/**
 * Layout racine de l'application
 * 
 * Ce fichier configure :
 * - Le thème React Native Paper
 * - L'initialisation de l'authentification Supabase
 * - La structure de navigation principale
 * 
 * C'est le point d'entrée de toute la navigation de l'app.
 */

// import StorybookUIRoot from '../.rnstorybook/index';
const SHOW_STORYBOOK = false;

import { Stack, useRouter, useSegments } from 'expo-router';
import { useClubStore } from '../stores/clubStore';
import { useExploreStore } from '../stores/exploreStore';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View, Linking } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { MD3LightTheme, PaperProvider } from 'react-native-paper';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { usePushNotifications } from '../hooks/usePushNotifications';
import { useAuthStore } from '../stores/authStore';
import { useProjectStore } from '../stores/projectStore';
import { colors } from '../utils/constants';
import { prepareFeel } from '../utils/feel';
import { supabase } from '../supabaseConfig';
import AnimatedSplash from '../components/AnimatedSplash';
import { useSplashStore } from '../stores/splashStore';
import { firstStep } from '../utils/onboardingFlow';
import { sheetScreenOptions } from '../components/ui/SheetHeader';
import NoticeHost from '../components/ui/NoticeHost';
import { useFonts } from 'expo-font';

// Désactivé : expo-splash-screen provoque des erreurs "No native splash screen
// registered" quand on ouvre une Modal (nouveau view controller iOS). L'app
// utilise AnimatedSplash custom, donc on laisse le splash natif se cacher
// automatiquement au chargement.

// Configuration du thème React Native Paper
// On personnalise les couleurs pour correspondre à notre design system
const theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: colors.dark900,
    primaryContainer: colors.bgLight,
    secondary: colors.textSecondary,
    secondaryContainer: colors.bgSecondary,
    background: colors.white,
    surface: colors.white,
    surfaceVariant: colors.bgLight,
    error: colors.error,
  },
};

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary
} from 'expo-router';
import { useShallow } from 'zustand/react/shallow';

export const unstable_settings = {
  // Définit la route initiale
  initialRouteName: '(tabs)',
};

export default function RootLayout() {
  // if (SHOW_STORYBOOK) {
  //   return <StorybookUIRoot />;
  // }


  // Sur le web, on n'utilise pas GestureHandlerRootView car il n'est pas compatible
  // On utilise un View simple à la place
  const RootWrapper = Platform.OS === 'web' ? View : GestureHandlerRootView;

  return (
    <RootWrapper style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PaperProvider theme={theme}>
          <RootLayoutNav />
          <NoticeHost />
          <StatusBar style="dark" />
        </PaperProvider>
      </SafeAreaProvider>
    </RootWrapper>
  );
}

/**
 * Composant de navigation principal
 * 
 * Gère la logique de redirection:
 * - Si pas de projet → Onboarding
 * - Si projet → écran principal (tabs)
 */
function RootLayoutNav() {
  const { user, isInitialized, initialize: initAuth, pendingUserData } = useAuthStore(
    useShallow((s) => ({
      user: s.user,
      isInitialized: s.isInitialized,
      initialize: s.initialize,
      pendingUserData: s.pendingUserData,
    })),
  );
  const { challenges, loadUserChallenges, _hasHydrated } = useProjectStore(
    useShallow((s) => ({
      challenges: s.challenges,
      loadUserChallenges: s.loadUserChallenges,
      _hasHydrated: s._hasHydrated,
    })),
  );
  const router = useRouter();
  const segments = useSegments();
  const [isMounted, setIsMounted] = useState(false);
  const [showSplash, setShowSplash] = useState(true);

  /*
    Polices chargées au runtime, et non embarquées dans le binaire.

    Le config plugin expo-font est censé les copier dans le projet natif au
    prebuild. Ça n'a jamais eu lieu : l'Info.plist déclare bien les neuf
    fichiers, mais aucun .ttf n'existe dans ios/ ni dans le .app — d'où les
    « FontParser could not open filePath » au lancement, et une app qui tournait
    en San Francisco au lieu des polices de la marque.

    Rejouer un prebuild détruirait la cible widget bbbWidgetExtension, ajoutée à
    la main dans Xcode et qu'aucun config plugin ne recrée. On charge donc les
    polices depuis JavaScript : zéro intervention sur le projet natif, et le
    widget lui-même n'utilise que les polices système.

    Seules les graisses réellement employées sont chargées, depuis assets/fonts :
    nos instances statiques de Martian Grotesk et Welcome Valentines (voir
    `fonts` dans utils/constants.ts). Les clés ci-dessous sont les noms utilisés
    dans les styles.
  */
  const [fontsLoaded] = useFonts({
    MartianGroteskWide_700Bold: require('../assets/fonts/MartianGroteskWide_700Bold.ttf'),
    MartianGroteskWide_800ExtraBold: require('../assets/fonts/MartianGroteskWide_800ExtraBold.ttf'),
    MartianGroteskWide_900Black: require('../assets/fonts/MartianGroteskWide_900Black.ttf'),
    MartianGrotesk_400Regular: require('../assets/fonts/MartianGrotesk_400Regular.ttf'),
    MartianGrotesk_500Medium: require('../assets/fonts/MartianGrotesk_500Medium.ttf'),
    MartianGrotesk_600SemiBold: require('../assets/fonts/MartianGrotesk_600SemiBold.ttf'),
    MartianGrotesk_700Bold: require('../assets/fonts/MartianGrotesk_700Bold.ttf'),
    MartianGrotesk_800ExtraBold: require('../assets/fonts/MartianGrotesk_800ExtraBold.ttf'),
    WelcomeValentines_400Regular: require('../assets/fonts/WelcomeValentines_400Regular.ttf'),
  });


  // Sons de l'app : mode ambiance (muets en silencieux) et fichiers chargés d'avance
  useEffect(() => {
    prepareFeel();
  }, []);

  // Initialise l'auth
  useEffect(() => {
    const unsubAuth = initAuth();
    setIsMounted(true);
    return () => {
      unsubAuth();
    };
  }, [initAuth]);

  // Single source of truth pour le chargement des challenges.
  // On attend que le persist middleware ait fini de lire AsyncStorage (_hasHydrated)
  // pour ne pas flasher un spinner alors que les données en cache arrivent.
  // authStore.initialize() ne charge plus les challenges — c'est fait ici uniquement.
  useEffect(() => {
    if (user?.id && _hasHydrated) {
      loadUserChallenges(user.id);
      useClubStore.getState().loadMyClubs(user.id);
      useExploreStore.getState().loadWishes(user.id);
    }
  }, [user?.id, _hasHydrated, loadUserChallenges]);

  // Gérer les deep links pour l'authentification
  useEffect(() => {
    // Écouter les deep links
    const handleDeepLink = async (event: { url: string }) => {
      const url = event.url;

      // Vérifier si c'est un lien d'authentification
      if (url.includes('auth/callback')) {
        try {
          // Extraire les params de l'URL
          const urlObj = new URL(url.replace('bestie-book-battle://', 'http://'));
          const fragment = urlObj.hash.substring(1); // Retire le #
          const params = new URLSearchParams(fragment);
          
          const access_token = params.get('access_token');
          const refresh_token = params.get('refresh_token');

          if (access_token && refresh_token) {
            // Établir la session avec Supabase
            await supabase.auth.setSession({
              access_token,
              refresh_token,
            });
          }
        } catch (error) {
          console.error('Erreur lors du traitement du deep link:', error);
        }
      }
    };

    // Écouter les nouveaux liens
    const subscription = Linking.addEventListener('url', handleDeepLink);

    // Vérifier s'il y a déjà un lien au démarrage
    Linking.getInitialURL().then((url) => {
      if (url) {
        handleDeepLink({ url });
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  // Redirection Logic - Protège les routes selon l'état d'authentification
  useEffect(() => {
    if (!isMounted || !isInitialized) return;

    const inAuthGroup = segments[0] === 'auth';
    const inOnboarding = segments[0] === 'onboarding';
    // Un lien d'invitation s'ouvre aussi sans compte (app/join/[code].tsx)
    const inJoinLink = segments[0] === 'join';

    // Si pas d'utilisateur connecté et pas déjà sur les pages d'auth → rediriger
    if (!user && !inAuthGroup && !inOnboarding && !inJoinLink) {
      if (pendingUserData) {
        // Onboarding interrompu (ex: app tuée en plein milieu) : pendingUserData a
        // été restauré depuis AsyncStorage, on reprend après la connexion
        router.replace(firstStep('create'));
      } else {
        router.replace('/auth/login');
      }
    }
  }, [user, isInitialized, challenges, segments, isMounted, router, pendingUserData]);

  // Les notifs (#178) : adresse du téléphone, silence app ouverte, toucher = bon écran.
  // La fenêtre d'iOS n'est jamais demandée ici : c'est l'écran onboarding/notifications.
  usePushNotifications();

  // Callback quand le splash screen se termine
  const handleSplashFinish = () => {
    setShowSplash(false);
    useSplashStore.getState().setSplashGone();
  };

  // L'app se monte SOUS le splash, dès que l'auth et les polices sont prêtes :
  // le splash s'efface sur un écran déjà en place. On attend isInitialized pour
  // éviter le flash "nouvel utilisateur" (photo par défaut, pas de prénom,
  // empty state) quand checkSession est lent.
  const appReady = isInitialized && fontsLoaded;

  return (
    <View style={styles.root}>
      {(appReady || !showSplash) && (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Onglets : lecture en cours, explorer, profil (barre native iOS 26) */}
      <Stack.Screen
        name="(tabs)"
        options={{ headerShown: false }}
      />

      {/* Routes projet (stack) */}
      <Stack.Screen
        name="project"
        options={{
          headerShown: false,
          animation: 'slide_from_right',
        }}
      />

      {/* Page Activité — glisse depuis la droite (comportement Stack standard) */}
      {/* Le gesture natif iOS (bord gauche → glisse droite) fonctionne automatiquement */}
      <Stack.Screen
        name="activity"
        options={{
          headerShown: false,
          animation: 'slide_from_right',
        }}
      />

      {/*
        Sheets iOS natifs. `formSheet` délègue la présentation à UIKit : la
        poignée, les paliers de hauteur, le glissement pour fermer et
        l'assombrissement du fond viennent du système, pas de notre code.
        Un seul type de sheet : l'en-tête et les marges viennent de SheetPage
        (components/ui/SheetPage.tsx), titre ferré à gauche, jamais centré.
      */}
      <Stack.Screen name="leaderboard" options={sheetScreenOptions()} />

      {/* Le carnet, depuis l'accueil : une page entière qui glisse depuis la droite */}
      <Stack.Screen
        name="carnet"
        options={{
          headerShown: false,
          animation: 'slide_from_right',
        }}
      />

      {/* Trier et filtrer le carnet — posés sur le carnet */}
      <Stack.Screen name="carnet-sort" options={sheetScreenOptions()} />
      <Stack.Screen name="carnet-filter" options={sheetScreenOptions([0.75, 0.95])} />

      {/* Le carnet en sheet (fiche du livre, lien profond) — haut d'emblée */}
      <Stack.Screen name="notes" options={sheetScreenOptions([0.95])} />

      {/* Écrire une note — ouvert par le bouton post-it */}

      {/* Toutes les réactions d'une note — ouvert par « … » */}
      <Stack.Screen name="reactions/[id]" options={sheetScreenOptions([0.6, 0.95])} />
      {/* Signaler une note, bloquer quelqu'un (#234) — posé sur les réactions */}
      <Stack.Screen name="report" options={sheetScreenOptions()} />
      {/* Les personnes bloquées — depuis les réglages */}
      <Stack.Screen name="blocked" options={sheetScreenOptions()} />
      <Stack.Screen name="emoji-note" options={sheetScreenOptions([0.6, 0.95])} />

      {/* Journal d'une personne — posé sur le classement */}
      <Stack.Screen name="participant/[id]" options={sheetScreenOptions()} />

      {/* Fiche du livre — fin, caps, club */}
      <Stack.Screen name="book" options={sheetScreenOptions()} />

      {/* Fiche d'un livre de l'onglet Explorer — lancer une lecture, envie, partage */}
      <Stack.Screen name="explore-book" options={sheetScreenOptions()} />
      <Stack.Screen name="explore-author" options={sheetScreenOptions()} />

      {/* Les formulaires de la fiche du livre : ils se posent dessus */}
      <Stack.Screen name="end-date" options={sheetScreenOptions()} />
      <Stack.Screen name="cap" options={sheetScreenOptions()} />
      <Stack.Screen name="edit-book" options={sheetScreenOptions()} />

      {/* Les formulaires du profil */}
      <Stack.Screen name="edit-profile" options={sheetScreenOptions()} />
      <Stack.Screen name="settings" options={sheetScreenOptions()} />
      <Stack.Screen name="settings-notifications" options={sheetScreenOptions()} />
      <Stack.Screen name="settings-legal" options={sheetScreenOptions()} />
      <Stack.Screen name="invite" options={sheetScreenOptions()} />

      {/* Recherche d'un livre (onboarding) : haute d'emblée, le clavier et les résultats */}
      <Stack.Screen name="book-search" options={sheetScreenOptions([0.95])} />

      {/* Ma série : la semaine (gélule de l'accueil), le marque-page d'un jour manqué, le palier */}
      <Stack.Screen name="streak" options={sheetScreenOptions()} />
      <Stack.Screen name="streak-save" options={sheetScreenOptions()} />
      <Stack.Screen name="streak-goal" options={sheetScreenOptions()} />

      {/* Clubs (#238) : la page d'un club en plein écran ; créer / modifier,
          inviter, choisir un club, code, aperçu avant de rejoindre en sheets */}
      <Stack.Screen name="club" options={{ headerShown: false }} />
      <Stack.Screen name="club-edit" options={sheetScreenOptions()} />
      <Stack.Screen name="club-invite" options={sheetScreenOptions()} />
      <Stack.Screen name="club-pick" options={sheetScreenOptions()} />
      <Stack.Screen name="club-feed" options={sheetScreenOptions([0.95])} />
      <Stack.Screen name="club-code" options={sheetScreenOptions()} />
      <Stack.Screen name="club-join/[code]" options={sheetScreenOptions()} />

      {/* Le récap de fin de livre (#258) : une story plein écran, fermée par la croix */}
      <Stack.Screen
        name="wrapped"
        options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }}
      />

      {/* Bibliothèque : toutes mes lectures, sur des étagères, à la hauteur des étagères */}
      <Stack.Screen name="library" options={sheetScreenOptions()} />

      {/* Garde les routes d'auth mais cachées (pour éviter les erreurs) */}
      <Stack.Screen
        name="auth"
        options={{
          headerShown: false,
        }}
      />

    </Stack>
      )}
      {showSplash && (
        <View style={StyleSheet.absoluteFill}>
          {/* Personne de connecté : relais sans fondu vers l'écran de connexion */}
          <AnimatedSplash onFinish={handleSplashFinish} waitFor={appReady} handoff={!user && !pendingUserData} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});

