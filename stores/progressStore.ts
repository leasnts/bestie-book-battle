/**
 * Store Zustand pour la progression de lecture avec Supabase
 * 
 * Fonctionnalités :
 * - Charger les progressions d'un challenge
 * - Mettre à jour la progression d'un utilisateur
 * - S'abonner aux mises à jour en temps réel
 * - Calculer les classements et statistiques
 * 
 * Ce store gère toutes les progressions et l'historique de lecture.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  UserProgress,
  ParticipantWithProgress,
  ProgressHistory,
} from '../types/supabase';
import {
  getChallengeProgress,
  getUserProgress,
  updateUserProgress,
  getChallengeParticipants,
  getUserHistory,
  getChallengeHistory,
  getUserHistoryByDateRange,
} from '../services/supabase/database';
import {
  subscribeToChallengeProgress,
  subscribeToChallengeHistory,
  unsubscribeChannel,
} from '../services/supabase/realtime';
import { saveMyEdition as saveMyEditionDb, type MyEditionInput } from '../services/myEdition';
import { useProjectStore } from './projectStore';

/**
 * Interface du store de progression
 */
interface ProgressStore {
  // État
  progressList: UserProgress[]; // Liste des progressions du challenge actuel
  participants: ParticipantWithProgress[]; // Participants avec classement, livre affiché
  /**
   * Les participants de chaque livre déjà vu : changer de livre les affiche
   * tout de suite (puis la requête les rafraîchit), au lieu de garder un
   * instant ceux du livre précédent.
   */
  byChallenge: Record<string, ParticipantWithProgress[]>;
  currentUserProgress: UserProgress | null; // Progression de l'utilisateur actuel
  history: ProgressHistory[]; // Historique de lecture
  isLoading: boolean;
  error: string | null;
  _hasHydrated: boolean; // true quand le persist middleware a fini de lire AsyncStorage

  // Actions - Chargement
  loadChallengeProgress: (challengeId: string) => Promise<void>;
  loadUserProgress: (challengeId: string, userId: string) => Promise<void>;
  loadUserHistory: (challengeId: string, userId: string) => Promise<void>;
  loadChallengeHistory: (challengeId: string) => Promise<void>;
  loadUserHistoryByDateRange: (
    challengeId: string,
    userId: string,
    startDate: string,
    endDate: string
  ) => Promise<void>;

  // Actions - Mise à jour
  updateProgress: (
    challengeId: string,
    userId: string,
    newPage: number
  ) => Promise<UserProgress>;
  /** Mes pages, ma couverture, mon éditeur : mon édition du livre */
  saveMyEdition: (
    challengeId: string,
    userId: string,
    edition: MyEditionInput
  ) => Promise<UserProgress>;

  // Actions - Subscriptions temps réel
  subscribeToProgress: (
    challengeId: string,
  ) => () => void;
  subscribeToHistory: (challengeId: string) => () => void;
  unsubscribeAll: () => void;

  /** Affiche tout de suite ce qu'on sait du livre (appelé au changement de livre) */
  showChallenge: (challengeId: string) => void;

  // Actions - Helpers
  getUserProgressById: (userId: string) => UserProgress | undefined;
  clearProgress: () => void;
  setError: (error: string | null) => void;
}

/**
 * Store de progression Supabase
 * 
 * Gère toutes les progressions de lecture et leur affichage.
 */
export const useProgressStore = create<ProgressStore>()(
  persist(
  (set, get) => ({
  // ===== État initial =====
  progressList: [],
  participants: [],
  byChallenge: {},
  currentUserProgress: null,
  history: [],
  isLoading: false,
  error: null,
  _hasHydrated: false,

  showChallenge: (challengeId) => {
    const participants = get().byChallenge[challengeId] ?? [];
    set({ participants, progressList: participants.map((p) => p.progress) });
  },

  // ===== Action : Charger les progressions d'un challenge =====
  /**
   * Charger toutes les progressions d'un challenge
   * 
   * Charge les progressions et les participants avec leur classement.
   * 
   * @param challengeId - L'ID du challenge
   */
  loadChallengeProgress: async (challengeId) => {
    set({ isLoading: true, error: null });
    try {
      const participants = await getChallengeParticipants(challengeId);
      putParticipants(challengeId, participants);
      set({ isLoading: false });
    } catch (error: any) {
      console.error('Load challenge progress error:', error);
      set({ error: error.message, isLoading: false });
    }
  },

  // ===== Action : Charger la progression d'un utilisateur =====
  /**
   * Charger la progression d'un utilisateur spécifique
   * 
   * @param challengeId - L'ID du challenge
   * @param userId - L'ID de l'utilisateur
   */
  loadUserProgress: async (challengeId, userId) => {
    set({ isLoading: true, error: null });
    try {
      const progress = await getUserProgress(challengeId, userId);
      set({
        currentUserProgress: progress,
        isLoading: false,
      });
    } catch (error: any) {
      console.error('Load user progress error:', error);
      set({ error: error.message, isLoading: false });
    }
  },

  // ===== Action : Charger l'historique d'un utilisateur =====
  /**
   * Charger l'historique de lecture d'un utilisateur
   * 
   * @param challengeId - L'ID du challenge
   * @param userId - L'ID de l'utilisateur
   */
  loadUserHistory: async (challengeId, userId) => {
    set({ isLoading: true, error: null });
    try {
      const history = await getUserHistory(challengeId, userId);
      set({ history, isLoading: false });
    } catch (error: any) {
      console.error('Load user history error:', error);
      set({ error: error.message, isLoading: false });
    }
  },

  // ===== Action : Charger l'historique complet d'un challenge =====
  /**
   * Charger l'historique complet d'un challenge (tous les utilisateurs)
   * 
   * @param challengeId - L'ID du challenge
   */
  loadChallengeHistory: async (challengeId) => {
    set({ isLoading: true, error: null });
    try {
      const history = await getChallengeHistory(challengeId);
      set({ history, isLoading: false });
    } catch (error: any) {
      console.error('Load challenge history error:', error);
      set({ error: error.message, isLoading: false });
    }
  },

  // ===== Action : Charger l'historique par période =====
  /**
   * Charger l'historique d'un utilisateur sur une période
   * 
   * @param challengeId - L'ID du challenge
   * @param userId - L'ID de l'utilisateur
   * @param startDate - Date de début (YYYY-MM-DD)
   * @param endDate - Date de fin (YYYY-MM-DD)
   */
  loadUserHistoryByDateRange: async (challengeId, userId, startDate, endDate) => {
    set({ isLoading: true, error: null });
    try {
      const history = await getUserHistoryByDateRange(
        challengeId,
        userId,
        startDate,
        endDate
      );
      set({ history, isLoading: false });
    } catch (error: any) {
      console.error('Load user history by date range error:', error);
      set({ error: error.message, isLoading: false });
    }
  },

  // ===== Action : Mettre à jour la progression =====
  /**
   * Mettre à jour la progression d'un utilisateur
   * 
   * Met à jour le nombre de pages lues.
   * Déclenche automatiquement (via triggers SQL) :
   * - Le calcul du pourcentage
   * - La mise à jour du streak
   * - L'ajout d'une entrée dans l'historique
   * - La mise à jour des statistiques du challenge
   * 
   * @param challengeId - L'ID du challenge
   * @param userId - L'ID de l'utilisateur
   * @param newPage - Le nouveau numéro de page
   * @returns La progression mise à jour
   */
  updateProgress: async (challengeId, userId, newPage) => {
    set({ isLoading: true, error: null });
    try {
      const updatedProgress = await updateUserProgress(
        challengeId,
        userId,
        newPage
      );

      // Mettre à jour la progression dans la liste
      set((state) => ({
        progressList: state.progressList.map((p) =>
          p.user_id === userId && p.challenge_id === challengeId
            ? updatedProgress
            : p
        ),
        currentUserProgress:
          state.currentUserProgress?.user_id === userId
            ? updatedProgress
            : state.currentUserProgress,
        isLoading: false,
      }));

      // Recharger les participants pour mettre à jour le classement
      putParticipants(challengeId, await getChallengeParticipants(challengeId));

      return updatedProgress;
    } catch (error: any) {
      console.error('Update progress error:', error);
      set({ error: error.message, isLoading: false });
      throw error;
    }
  },

  // ===== Action : Enregistrer mon édition (pages, couverture, éditeur) =====
  saveMyEdition: async (challengeId, userId, edition) => {
    try {
      const updatedProgress = await saveMyEditionDb(challengeId, userId, edition);
      const isMine = (p: UserProgress | null) =>
        p?.user_id === userId && p.challenge_id === challengeId;

      set((state) => ({
        progressList: state.progressList.map((p) => (isMine(p) ? updatedProgress : p)),
        currentUserProgress: isMine(state.currentUserProgress)
          ? updatedProgress
          : state.currentUserProgress,
      }));
      // La bibliothèque et l'accueil lisent ma couverture dans ce cache
      useProjectStore
        .getState()
        .patchMyProgressLocally(challengeId, { cover_url: updatedProgress.cover_url });

      // Recharger les participants : les pages changent le classement
      if (edition.totalPages !== undefined) {
        putParticipants(challengeId, await getChallengeParticipants(challengeId));
      }

      return updatedProgress;
    } catch (error: any) {
      console.error('Save my edition error:', error);
      throw error;
    }
  },

  // ===== Action : S'abonner aux progressions =====
  /**
   * S'abonner aux mises à jour de progression en temps réel
   * 
   * Écoute tous les changements de progression du challenge.
   * Met à jour automatiquement le store quand quelqu'un lit.
   * (Les notifs, elles, partent du serveur : scripts/notifications.sql.)
   * 
   * @param challengeId - L'ID du challenge
   * @returns Fonction pour se désabonner
   */
  subscribeToProgress: (challengeId) => {
    const unsubscribe = subscribeToChallengeProgress(
      challengeId,
      async (progress, event, oldProgress) => {
        if (event === 'UPDATE' || event === 'INSERT') {
          // Mettre à jour la progression dans la liste
          set((state) => {
            const exists = state.progressList.some(
              (p) => p.user_id === progress.user_id
            );

            return {
              progressList: exists
                ? state.progressList.map((p) =>
                    p.user_id === progress.user_id ? progress : p
                  )
                : [...state.progressList, progress],
            };
          });

          // Recharger les participants pour mettre à jour le classement
          try {
            putParticipants(challengeId, await getChallengeParticipants(challengeId));
          } catch (error) {
            console.error('Failed to reload participants:', error);
          }
        } else if (event === 'DELETE') {
          // Retirer la progression de la liste
          set((state) => ({
            progressList: state.progressList.filter(
              (p) => p.user_id !== progress.user_id
            ),
          }));
        }
      }
    );

    return unsubscribe;
  },

  // ===== Action : S'abonner à l'historique =====
  /**
   * S'abonner aux nouvelles entrées d'historique en temps réel
   * 
   * Écoute toutes les nouvelles lectures ajoutées.
   * Met à jour automatiquement le store.
   * 
   * @param challengeId - L'ID du challenge
   * @returns Fonction pour se désabonner
   */
  subscribeToHistory: (challengeId) => {
    const unsubscribe = subscribeToChallengeHistory(
      challengeId,
      (entry) => {
        // Ajouter la nouvelle entrée au début de l'historique
        set((state) => ({
          history: [entry, ...state.history],
        }));
      }
    );

    return unsubscribe;
  },

  // ===== Action : Se désabonner de tout =====
  /**
   * Se désabonner de toutes les subscriptions actives
   * 
   * Utile lors du changement de page ou de la déconnexion.
   */
  unsubscribeAll: () => {
    // Les channels sont gérés par le service realtime
  },

  // ===== Helper : Obtenir la progression d'un utilisateur =====
  /**
   * Obtenir la progression d'un utilisateur depuis la liste
   * 
   * @param userId - L'ID de l'utilisateur
   * @returns La progression, ou undefined si non trouvée
   */
  getUserProgressById: (userId) => {
    const { progressList } = get();
    return progressList.find((p) => p.user_id === userId);
  },

  // ===== Action : Réinitialiser =====
  /**
   * Réinitialiser le store
   * 
   * Efface toutes les progressions et l'historique.
   */
  clearProgress: () => {
    set({
      progressList: [],
      participants: [],
      byChallenge: {},
      currentUserProgress: null,
      history: [],
      error: null,
    });
  },

  // ===== Action : Définir une erreur =====
  /**
   * Définir une erreur manuellement
   * 
   * @param error - Le message d'erreur, ou null pour effacer
   */
  setError: (error) => {
    set({ error });
  },
  }),
  {
    name: 'bbb-progress-store',
    storage: createJSONStorage(() => AsyncStorage),
    // On ne persiste QUE les données d'affichage (leaderboard instantané au lancement).
    // history, isLoading, error sont éphémères.
    partialize: (state) => ({
      progressList: state.progressList,
      participants: state.participants,
      byChallenge: state.byChallenge,
      currentUserProgress: state.currentUserProgress,
    }),
    onRehydrateStorage: () => {
      return () => {
        useProgressStore.setState({ _hasHydrated: true });
      };
    },
  }
  )
);

/**
 * Range les participants d'un livre. Ils ne s'affichent que si ce livre est
 * toujours celui de l'accueil : une réponse lente d'un livre quitté entre-temps
 * n'écrase plus celui qu'on regarde.
 */
function putParticipants(challengeId: string, participants: ParticipantWithProgress[]) {
  const activeId = useProjectStore.getState().activeChallenge?.id;
  useProgressStore.setState((state) => {
    const byChallenge = { ...state.byChallenge, [challengeId]: participants };
    if (activeId && activeId !== challengeId) return { byChallenge };
    return { byChallenge, participants, progressList: participants.map((p) => p.progress) };
  });
}

// Changer de livre : ses participants connus s'affichent dans le même rendu
useProjectStore.subscribe((state, prev) => {
  const id = state.activeChallenge?.id;
  if (id && id !== prev.activeChallenge?.id) useProgressStore.getState().showChallenge(id);
});
