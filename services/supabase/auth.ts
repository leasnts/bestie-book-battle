/**
 * Service d'authentification Supabase
 * 
 * Gère toutes les opérations d'authentification :
 * - Apple Sign In
 * - Email : un code à 6 chiffres reçu par mail, sans mot de passe
 * - Gestion de session
 * - Création/mise à jour du profil utilisateur
 * - Déconnexion
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import { supabase } from '../../supabaseConfig';
import { User, UserInsert, UserUpdate } from '../../types/supabase';
import { withTimeout } from '../../utils/withTimeout';

/** Le dernier jeton de notification donné au serveur (services/notifications.ts) */
export const PUSH_TOKEN_SENT_KEY = 'push-token-sent';

/** Ce téléphone ne reçoit plus les notifs de ce compte */
async function forgetPushToken(): Promise<void> {
  await AsyncStorage.removeItem(PUSH_TOKEN_SENT_KEY);
  const { error } = await supabase.rpc('forget_my_push_token');
  if (error) throw error;
}

/**
 * Résultat de l'authentification Apple
 * 
 * Contient toutes les infos nécessaires pour savoir si c'est un
 * nouvel utilisateur ou un utilisateur existant, et pour créer
 * le profil plus tard (pendant l'onboarding) si besoin.
 * 
 * - isNewUser : true si aucun profil n'existe dans notre table users
 * - user : le profil complet si l'utilisateur existe, null sinon
 * - authId : l'ID Supabase Auth (toujours présent après authentification)
 * - appleUserId : l'ID Apple unique de l'utilisateur (null pour une connexion par email)
 * - email : l'email (attention : Apple ne le donne qu'au PREMIER sign-in !)
 * - firstName / lastName : idem, uniquement au premier sign-in
 */
export interface AppleSignInResult {
  isNewUser: boolean;
  user: User | null;
  authId: string;
  appleUserId: string | null;
  email: string;
  firstName: string | null;
  lastName: string | null;
}

/**
 * Connecter un utilisateur avec Apple Sign In
 * 
 * Flow SÉPARÉ en 2 étapes (auth ≠ création de profil) :
 * 1. Obtenir le token d'identité d'Apple
 * 2. Authentifier avec Supabase (crée un user dans Supabase Auth, PAS dans notre table)
 * 3. Vérifier si un profil existe dans notre table users
 * 4. Retourner le résultat avec isNewUser pour que l'écran de login décide
 *    → utilisateur existant = redirection vers la home
 *    → nouvel utilisateur = redirection vers l'onboarding
 * 
 * @returns Un objet AppleSignInResult avec isNewUser et les données Apple
 */
export async function signInWithApple(): Promise<AppleSignInResult> {
  try {
    // Étape 1 : Demander les credentials Apple
    // Apple donne le email et fullName UNIQUEMENT au premier sign-in !
    // C'est pour ça qu'on les capture ici et on les passe à l'onboarding
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });

    if (!credential.identityToken) {
      throw new Error('Aucun token d\'identité reçu d\'Apple');
    }

    // Étape 2 : Authentifier avec Supabase
    // Ceci crée un utilisateur dans Supabase Auth (table auth.users)
    // mais PAS dans notre table "users" personnalisée
    const { data: authData, error: authError } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: credential.identityToken,
    });

    if (authError || !authData.user) {
      throw authError || new Error('Échec de l\'authentification');
    }

    // Étape 3 : Vérifier si un profil existe dans notre table users
    // On utilise .maybeSingle() au lieu de .single() pour éviter l'erreur PGRST116
    // quand il n'y a aucun résultat (nouveau user).
    // On vérifie l'erreur explicitement : si la requête échoue (réseau, RLS…),
    // on lève une exception plutôt que de traiter l'utilisateur comme "nouveau"
    // par erreur, ce qui déclencherait l'onboarding à tort.
    const { data: existingProfile, error: profileQueryError } = await supabase
      .from('users')
      .select('*')
      .eq('id', authData.user.id)
      .maybeSingle();

    if (profileQueryError) {
      throw new Error(`Impossible de vérifier le profil utilisateur : ${profileQueryError.message}`);
    }

    // Si le profil existe, mettre à jour last_login_at
    if (existingProfile) {
      const { data: updatedUser } = await supabase
        .from('users')
        .update({ last_login_at: new Date().toISOString() })
        .eq('id', authData.user.id)
        .select()
        .single();

      return {
        isNewUser: false,
        user: updatedUser || existingProfile,
        authId: authData.user.id,
        appleUserId: credential.user,
        email: authData.user.email || credential.email || '',
        firstName: credential.fullName?.givenName || null,
        lastName: credential.fullName?.familyName || null,
      };
    }

    // Nouveau user : pas de profil, on retourne les données pour l'onboarding
    return {
      isNewUser: true,
      user: null,
      authId: authData.user.id,
      appleUserId: credential.user,
      email: authData.user.email || credential.email || '',
      firstName: credential.fullName?.givenName || null,
      lastName: credential.fullName?.familyName || null,
    };
  } catch (error: any) {
    // ERR_CANCELED = l'utilisateur a volontairement annulé la modale Apple
    // Ce n'est pas une erreur applicative, on re-throw sans logger
    if (error.code === 'ERR_CANCELED') {
      throw error;
    }
    console.error('Erreur lors du sign in avec Apple:', error);
    throw error;
  }
}

/**
 * Connexion par email, étape 1 : Supabase envoie un code à 6 chiffres.
 * Le même appel sert à l'inscription : le compte est créé s'il n'existe pas.
 * (Modèle du mail et longueur du code : réglages Auth du projet Supabase.)
 */
export async function sendEmailCode(email: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true },
  });
  if (error) throw error;
}

/**
 * Connexion par email, étape 2 : vérifier le code. Comme pour Apple, on dit
 * ensuite si un profil existe déjà dans notre table users (isNewUser).
 */
export async function verifyEmailCode(email: string, code: string): Promise<AppleSignInResult> {
  const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
  if (error || !data.user) {
    throw error || new Error('Échec de la vérification du code');
  }

  const { data: existingProfile, error: profileQueryError } = await supabase
    .from('users')
    .select('*')
    .eq('id', data.user.id)
    .maybeSingle();

  if (profileQueryError) {
    throw new Error(`Impossible de vérifier le profil utilisateur : ${profileQueryError.message}`);
  }

  if (existingProfile) {
    const { data: updatedUser } = await supabase
      .from('users')
      .update({ last_login_at: new Date().toISOString() })
      .eq('id', data.user.id)
      .select()
      .single();

    return {
      isNewUser: false,
      user: updatedUser || existingProfile,
      authId: data.user.id,
      appleUserId: null,
      email,
      firstName: null,
      lastName: null,
    };
  }

  // Nouveau compte : le prénom est demandé juste après le code
  return {
    isNewUser: true,
    user: null,
    authId: data.user.id,
    appleUserId: null,
    email,
    firstName: null,
    lastName: null,
  };
}

/**
 * Créer ou mettre à jour le profil utilisateur dans la table users
 * 
 * Cette fonction est appelée après l'authentification pour s'assurer que
 * le profil existe dans notre base de données.
 * 
 * Si l'utilisateur existe déjà :
 * - Met à jour last_login_at
 * - Conserve les autres données
 * 
 * Si l'utilisateur n'existe pas :
 * - Crée un nouveau profil avec les données fournies
 * 
 * @param userData - Les données de l'utilisateur à créer ou mettre à jour
 * @returns Le profil utilisateur complet
 */
export async function createOrUpdateUserProfile(
  userData: Partial<UserInsert> & { id: string }
): Promise<User> {
  try {
    // Vérifier si l'utilisateur existe déjà
    // .maybeSingle() retourne null proprement si aucun résultat,
    // contrairement à .single() qui lève une erreur PGRST116
    const { data: existingUser, error: fetchError } = await supabase
      .from('users')
      .select('*')
      .eq('id', userData.id)
      .maybeSingle();
    // Lecture ratée (réseau) : surtout ne pas tenter de recréer un profil existant
    if (fetchError) throw fetchError;

    const now = new Date().toISOString();

    if (existingUser) {
      // L'utilisateur existe : mettre à jour last_login_at
      const { data: updatedUser, error: updateError } = await supabase
        .from('users')
        .update({ last_login_at: now })
        .eq('id', userData.id)
        .select()
        .single();

      if (updateError) throw updateError;
      return updatedUser;
    } else {
      // L'utilisateur n'existe pas : le créer
      // L'email et l'identifiant Apple restent dans le compte de connexion
      // (auth.users) : la table users est lue par les membres d'un groupe
      const newUser: UserInsert = {
        id: userData.id,
        first_name: userData.first_name!,
        last_name: userData.last_name,
        last_login_at: now,
      };

      const { data: createdUser, error: createError } = await supabase
        .from('users')
        .insert(newUser)
        .select()
        .single();

      if (createError) throw createError;
      return createdUser;
    }
  } catch (error: any) {
    console.error('Erreur lors de la création/mise à jour du profil:', error);
    throw error;
  }
}

/**
 * Obtenir l'utilisateur actuellement connecté
 * 
 * Récupère à la fois :
 * - L'utilisateur Supabase Auth (session)
 * - Le profil complet depuis la table users
 * 
 * @returns L'utilisateur avec son profil complet, ou null si non connecté
 */
export async function getCurrentUser(): Promise<User | null> {
  try {
    const result = await withTimeout(getCurrentUserInternal(), 5000);
    return result;
  } catch (error) {
    console.error('getCurrentUser failed or timed out:', error);
    return null;
  }
}

async function getCurrentUserInternal(): Promise<User | null> {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();

  if (sessionError || !session?.user) {
    return null;
  }

  const { data: userProfile, error: profileError } = await supabase
    .from('users')
    .select('*')
    .eq('id', session.user.id)
    .maybeSingle();

  if (profileError) {
    console.error('Erreur lors de la récupération du profil:', profileError);
    return null;
  }

  return userProfile;
}

// withTimeout est importé depuis utils/withTimeout.ts

/**
 * Mettre à jour le profil utilisateur
 * 
 * Permet de modifier les informations du profil :
 * - Nom et prénom
 * - Photo de profil
 * - Token de notification
 * - Préférences de notification
 * 
 * @param userId - L'ID de l'utilisateur
 * @param updates - Les champs à mettre à jour
 * @returns Le profil mis à jour
 */
export async function updateUserProfile(
  userId: string,
  updates: UserUpdate
): Promise<User> {
  try {
    const { data, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (error: any) {
    console.error('Erreur lors de la mise à jour du profil:', error);
    throw error;
  }
}

/**
 * Déconnecter l'utilisateur
 * 
 * Supprime la session Supabase et nettoie le stockage local.
 * L'utilisateur devra se reconnecter pour accéder à l'application.
 * 
 * On utilise scope: 'local' pour React Native/Expo car le scope par défaut (global)
 * peut provoquer AuthSessionMissingError quand la session côté serveur est déjà invalide.
 */
export async function signOut(): Promise<void> {
  try {
    // Ce téléphone ne reçoit plus les notifs de ce compte (sans bloquer la déconnexion)
    await forgetPushToken().catch((e) => console.warn('[notifs] oubli du jeton', e));
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) throw error;
  } catch (error: any) {
    console.error('Erreur lors de la déconnexion:', error);
    throw error;
  }
}

/**
 * Écouter les changements d'état d'authentification
 * 
 * Permet de réagir en temps réel aux événements :
 * - SIGNED_IN : l'utilisateur vient de se connecter
 * - SIGNED_OUT : l'utilisateur vient de se déconnecter
 * - TOKEN_REFRESHED : le token a été renouvelé
 * - USER_UPDATED : le profil a été mis à jour
 * 
 * @param callback - Fonction appelée à chaque changement d'état
 * @returns Une fonction pour annuler l'écoute
 */
export function subscribeToAuthChanges(
  callback: (user: User | null) => void
): () => void {
  const { data: { subscription } } = supabase.auth.onAuthStateChange(
    (event, session) => {
      if (event === 'INITIAL_SESSION') return;

      // JAMAIS d'appel Supabase attendu directement dans ce rappel : supabase-js
      // l'attend en gardant son verrou d'auth, et la requête ci-dessous attend ce
      // même verrou → blocage jusqu'au délai (session « expirée » au lancement,
      // déconnexion). On sort du rappel d'abord (recommandation Supabase).
      setTimeout(() => handleAuthChange(session, callback), 0);
    }
  );

  return () => {
    subscription.unsubscribe();
  };
}

async function handleAuthChange(
  session: Session | null,
  callback: (user: User | null) => void,
) {
  if (session?.user) {
    try {
      const { data: userProfile, error } = await withTimeout(
        supabase
          .from('users')
          .select('*')
          .eq('id', session.user.id)
          .maybeSingle(),
        8000
      );

      if (error) {
        console.warn('Auth change: profile fetch failed, ignoring', error.message);
        return;
      }
      callback(userProfile ?? null);
    } catch {
      // Timeout ou réseau mort — on ignore silencieusement.
      // Le profil sera récupéré au prochain événement auth ou foreground.
      console.warn('Auth change: profile fetch timed out, ignoring');
    }
  } else {
    callback(null);
  }
}

/**
 * Supprimer mon compte, vraiment (#267).
 *
 * L'Edge Function delete-account fait tout côté serveur, dans une transaction :
 * mes clubs et lectures partagés passent au membre suivant, le reste (profil,
 * progression, notes, réactions, envies, fichiers, compte de connexion) est
 * effacé. Puis on oublie la session sur ce téléphone.
 */
export async function deleteUserAccount(): Promise<void> {
  // Compte Apple : Apple redonne un code d'autorisation (Face ID), que le
  // serveur échange pour révoquer le lien avec chapi (App Store 5.1.1(v)).
  // Annuler la feuille Apple annule la suppression : rien n'est effacé.
  let appleAuthorizationCode: string | null = null;
  const { data: session } = await supabase.auth.getUser();
  const isApple = (session.user?.identities ?? []).some((identity) => identity.provider === 'apple');
  if (isApple && (await isAppleAuthAvailable())) {
    const credential = await AppleAuthentication.signInAsync({ requestedScopes: [] });
    appleAuthorizationCode = credential.authorizationCode;
  }

  const { error } = await supabase.functions.invoke('delete-account', {
    method: 'POST',
    body: { appleAuthorizationCode },
  });
  if (error) {
    console.error('Erreur lors de la suppression du compte :', error);
    throw error;
  }
  await AsyncStorage.removeItem(PUSH_TOKEN_SENT_KEY);
  // Le compte n'existe plus : la session locale suffit à effacer
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
}

/**
 * Vérifier si Apple Sign In est disponible sur cet appareil
 * 
 * Apple Sign In nécessite :
 * - iOS 13+ ou macOS 10.15+
 * - Un appareil physique (pas de simulateur pour la production)
 * 
 * @returns true si Apple Sign In est disponible
 */
export async function isAppleAuthAvailable(): Promise<boolean> {
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}
