/**
 * Types TypeScript générés depuis le schéma Supabase
 * 
 * Ces types correspondent exactement à la structure de la base de données PostgreSQL.
 * Ils permettent d'avoir l'autocomplétion et la vérification de types lors des requêtes.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

/**
 * Préférences de notification d'un utilisateur
 * Stockées en JSONB dans la base de données
 */
export interface NotificationPreferences {
  /** Le rappel, seulement les jours sans lecture */
  daily_reminder: boolean;
  daily_reminder_time: string; // Format "HH:mm"
  /** Mon groupe : une pote passe devant, le carnet, la veille d'un cap */
  group: boolean;
}

/**
 * Interface pour la base de données Supabase
 * Définit la structure de toutes les tables
 */
export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string; // UUID
          /** Toujours null : l'identifiant Apple vit dans auth.identities */
          apple_user_id: string | null;
          /** Toujours null : l'email vit dans auth.users (cette table est lue par le groupe) */
          email: string | null;
          first_name: string;
          last_name: string | null;
          profile_photo_url: string | null;
          /** Toujours null : le jeton vit dans private.push_tokens (save_my_push_token) */
          notification_token: string | null;
          /** Fuseau du téléphone (« Europe/Paris ») : le serveur y compte jours et nuits */
          timezone: string | null;
          notification_preferences: NotificationPreferences;
          reading_moments: ReadingMoment[]; // Quand je lis, en général : fixe l'heure du rappel
          usual_formats: BookFormat[]; // Mes formats habituels, en général (plusieurs possibles)
          created_at: string; // ISO timestamp
          last_login_at: string | null; // ISO timestamp
          updated_at: string; // ISO timestamp
        };
        Insert: {
          id?: string;
          apple_user_id?: string | null;
          email?: string | null;
          first_name: string;
          last_name?: string | null;
          profile_photo_url?: string | null;
          notification_token?: string | null;
          timezone?: string | null;
          notification_preferences?: NotificationPreferences;
          reading_moments?: ReadingMoment[];
          usual_formats?: BookFormat[];
          created_at?: string;
          last_login_at?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          apple_user_id?: string | null;
          email?: string | null;
          first_name?: string;
          last_name?: string | null;
          profile_photo_url?: string | null;
          notification_token?: string | null;
          timezone?: string | null;
          notification_preferences?: NotificationPreferences;
          reading_moments?: ReadingMoment[];
          usual_formats?: BookFormat[];
          created_at?: string;
          last_login_at?: string | null;
          updated_at?: string;
        };
      };
      challenges: {
        Row: {
          id: string; // UUID
          invite_code: string;
          invite_url: string;
          book_title: string;
          book_author: string | null;
          total_pages: number;
          cover_url: string | null;
          cover_palette: string[] | null; // 0 à 3 couleurs hex de la couverture, null = pas encore calculée
          admin_id: string; // UUID référence users(id)
          status: 'pending' | 'active' | 'completed';
          created_at: string; // ISO timestamp
          started_at: string | null; // ISO timestamp
          target_end_date: string | null; // ISO timestamp
          completed_at: string | null; // ISO timestamp
          average_progress_percentage: number; // Decimal(5,2)
          participant_count: number;
          updated_at: string; // ISO timestamp
          club_id: string | null; // Le club de cette lecture (#238), null = hors club
        };
        Insert: {
          id?: string;
          invite_code?: string;
          invite_url?: string;
          book_title: string;
          book_author?: string | null;
          total_pages: number;
          cover_url?: string | null;
          cover_palette?: string[] | null;
          admin_id: string;
          status?: 'pending' | 'active' | 'completed';
          created_at?: string;
          started_at?: string | null;
          target_end_date?: string | null;
          completed_at?: string | null;
          average_progress_percentage?: number;
          participant_count?: number;
          updated_at?: string;
          club_id?: string | null;
        };
        Update: {
          id?: string;
          invite_code?: string;
          invite_url?: string;
          book_title?: string;
          book_author?: string | null;
          total_pages?: number;
          cover_url?: string | null;
          cover_palette?: string[] | null;
          admin_id?: string;
          status?: 'pending' | 'active' | 'completed';
          created_at?: string;
          started_at?: string | null;
          target_end_date?: string | null;
          completed_at?: string | null;
          average_progress_percentage?: number;
          participant_count?: number;
          updated_at?: string;
          club_id?: string | null;
        };
      };
      challenge_participants: {
        Row: {
          id: string; // UUID
          challenge_id: string; // UUID référence challenges(id)
          user_id: string; // UUID référence users(id)
          joined_at: string; // ISO timestamp
        };
        Insert: {
          id?: string;
          challenge_id: string;
          user_id: string;
          joined_at?: string;
        };
        Update: {
          id?: string;
          challenge_id?: string;
          user_id?: string;
          joined_at?: string;
        };
      };
      user_progress: {
        Row: {
          id: string; // UUID
          challenge_id: string; // UUID référence challenges(id)
          user_id: string; // UUID référence users(id)
          current_page: number;
          progress_percentage: number; // Decimal(5,2)
          streak_count: number;
          last_streak_date: string | null; // Date only (YYYY-MM-DD)
          streak_bonus_dates: string[]; // Jours couverts par un marque-page (YYYY-MM-DD)
          streak_goal: number | null; // Palier de série visé (3, 7, 14…), null = aucun
          total_pages: number | null; // Nombre de pages de l'édition du participant
          cover_url: string | null; // Couverture de son édition, null = celle du bbb
          publisher: string | null; // Éditeur de son édition, si la recherche l'a donné
          format: BookFormat; // Format de CE livre : papier = pages, liseuse/audio = % (total_pages 100)
          pages_per_day: number | null; // Mon rythme visé pour ce livre (pages, ou % en liseuse/audio)
          target_end_date: string | null; // Ma date de fin, calculée depuis le rythme (YYYY-MM-DD)
          last_updated_at: string; // ISO timestamp
          created_at: string; // ISO timestamp
        };
        Insert: {
          id?: string;
          challenge_id: string;
          user_id: string;
          current_page?: number;
          progress_percentage?: number;
          total_pages?: number | null;
          cover_url?: string | null;
          publisher?: string | null;
          format?: BookFormat;
          pages_per_day?: number | null;
          target_end_date?: string | null;
          streak_count?: number;
          last_streak_date?: string | null;
          streak_bonus_dates?: string[];
          streak_goal?: number | null;
          last_updated_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          challenge_id?: string;
          user_id?: string;
          current_page?: number;
          progress_percentage?: number;
          total_pages?: number | null;
          cover_url?: string | null;
          publisher?: string | null;
          format?: BookFormat;
          pages_per_day?: number | null;
          target_end_date?: string | null;
          streak_count?: number;
          last_streak_date?: string | null;
          streak_bonus_dates?: string[];
          streak_goal?: number | null;
          last_updated_at?: string;
          created_at?: string;
        };
      };
      progress_history: {
        Row: {
          id: string; // UUID
          user_progress_id: string; // UUID référence user_progress(id)
          user_id: string; // UUID référence users(id)
          challenge_id: string; // UUID référence challenges(id)
          page_number: number;
          pages_read: number;
          recorded_at: string; // ISO timestamp
          created_date: string; // Date only (YYYY-MM-DD), généré automatiquement
        };
        Insert: {
          id?: string;
          user_progress_id: string;
          user_id: string;
          challenge_id: string;
          page_number: number;
          pages_read: number;
          recorded_at?: string;
          // created_date est généré automatiquement, pas besoin de le fournir
        };
        Update: {
          id?: string;
          user_progress_id?: string;
          user_id?: string;
          challenge_id?: string;
          page_number?: number;
          pages_read?: number;
          recorded_at?: string;
          // created_date est généré automatiquement, pas besoin de le fournir
        };
      };
      annotations: {
        Row: {
          id: string; // UUID
          challenge_id: string;
          user_id: string;
          page: number;                 // la page dans l'édition de l'autrice
          edition_total_pages: number;  // son édition
          position: number;             // 0 → 1, la part du livre : c'est elle qui voyage
          chapter: string | null;       // V3
          quote: string | null;         // V2
          body: string | null;
          audio_path: string | null;
          audio_seconds: number | null;
          audio_levels: number[] | null; // l'onde du vocal : 40 niveaux de 0 à 100
          emoji: string | null;
          category: AnnotationCategory;
          visibility: AnnotationVisibility;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          challenge_id: string;
          user_id: string;
          page: number;
          edition_total_pages: number;
          position: number;
          chapter?: string | null;
          quote?: string | null;
          body?: string | null;
          audio_path?: string | null;
          audio_seconds?: number | null;
          audio_levels?: number[] | null;
          emoji?: string | null;
          category?: AnnotationCategory;
          visibility?: AnnotationVisibility;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          page?: number;
          edition_total_pages?: number;
          position?: number;
          chapter?: string | null;
          quote?: string | null;
          body?: string | null;
          audio_path?: string | null;
          audio_seconds?: number | null;
          audio_levels?: number[] | null;
          emoji?: string | null;
          category?: AnnotationCategory;
          visibility?: AnnotationVisibility;
          updated_at?: string;
        };
      };
      annotation_reactions: {
        Row: {
          annotation_id: string;
          user_id: string;
          emoji: string;
          created_at: string;
        };
        Insert: {
          annotation_id: string;
          user_id: string;
          emoji: string;
          created_at?: string;
        };
        Update: { emoji?: string };
      };
      annotation_reads: {
        Row: {
          annotation_id: string;
          user_id: string;
          read_at: string;
        };
        Insert: {
          annotation_id: string;
          user_id: string;
          read_at?: string;
        };
        Update: { read_at?: string };
      };
      challenge_goals: {
        Row: {
          id: string; // UUID
          challenge_id: string; // UUID référence challenges(id)
          type: 'primary' | 'secondary';
          target_pages: number;
          deadline: string; // ISO timestamp
          created_by: string; // UUID référence users(id)
          status: 'active' | 'completed' | 'failed' | 'archived';
          results: Json | null; // { userId: { achieved: boolean, pages: number } }
          created_at: string; // ISO timestamp
          updated_at: string; // ISO timestamp
        };
        Insert: {
          id?: string;
          challenge_id: string;
          type: 'primary' | 'secondary';
          target_pages: number;
          deadline: string;
          created_by: string;
          status?: 'active' | 'completed' | 'failed' | 'archived';
          results?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          challenge_id?: string;
          type?: 'primary' | 'secondary';
          target_pages?: number;
          deadline?: string;
          created_by?: string;
          status?: 'active' | 'completed' | 'failed' | 'archived';
          results?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      /** Poser un marque-page sur hier pour garder ma série (3 par livre) */
      use_streak_bonus: {
        Args: { p_challenge_id: string };
        Returns: Database['public']['Tables']['user_progress']['Row'][];
      };
      /** Les notes posées plus loin que ma progression : qui et à quelle page, jamais le contenu */
      annotations_ahead: {
        Args: { p_challenge_id: string };
        Returns: {
          id: string;
          user_id: string;
          first_name: string | null;
          profile_photo_url: string | null;
          book_position: number;
          my_page: number;
        }[];
      };
      set_cover_palette: {
        Args: { p_challenge_id: string; p_palette: string[] };
        Returns: undefined;
      };
    };
    Enums: {
      annotation_category: AnnotationCategory;
      annotation_visibility: AnnotationVisibility;
    };
  };
}

/**
 * Les six catégories de notes, imposées à tout le club : un bleu doit vouloir
 * dire la même chose pour tout le monde (leurs noms vivent dans utils/annotations.ts).
 */
export type AnnotationCategory =
  | 'coup_de_coeur'
  | 'spicy'
  | 'larmes'
  | 'mdr'
  | 'theorie'
  | 'a_retenir';

/** « club » : tout le club la découvre en arrivant à la page. « private » : moi seule. */
export type AnnotationVisibility = 'club' | 'private';

/**
 * Types helpers pour faciliter l'utilisation
 */

// Type pour une Row (lecture)
/** Format d'un livre : un livre se lit dans un seul format */
export type BookFormat = 'papier' | 'liseuse' | 'audio';
/** Moments de lecture habituels */
export type ReadingMoment = 'matin' | 'trajets' | 'pause' | 'soir' | 'lit';

export type User = Database['public']['Tables']['users']['Row'];
export type Challenge = Database['public']['Tables']['challenges']['Row'];

/** Un club de lecture (#238) : un groupe qui dure, lecture après lecture */
export interface Club {
  id: string;
  name: string; // 20 caractères au plus
  photo_url: string | null;
  admin_id: string;
  join_mode: 'open' | 'request';
  invite_code: string; // 6 caractères : lien, code, QR
  created_at: string;
}

/** L'aperçu d'un club par son code, avant de le rejoindre */
export interface ClubPreview {
  id: string;
  name: string;
  photo_url: string | null;
  join_mode: 'open' | 'request';
  member_count: number;
  book_title: string | null;
  cover_url: string | null;
  /** Ma place : déjà membre, en attente, ou rien */
  my_status: 'active' | 'pending' | null;
}

/** Un post du fil du club (#246), tel que get_club_feed le donne */
export interface ClubFeedItem {
  kind: 'note' | 'cap' | 'finished' | 'joined' | 'club_done';
  /** Clé stable de l'événement : ses réactions (hors notes) s'y accrochent */
  event_key: string;
  at: string;
  user_id: string | null;
  first_name: string | null;
  profile_photo_url: string | null;
  challenge_id: string | null;
  book_title: string | null;
  cover_url: string | null;
  /** 25, 50, 75 (cap) ou 100 (finished) */
  cap: number | null;
  annotation_id: string | null;
  /** La page d'une note, dans mon édition si je lis le livre */
  page: number | null;
  /** Une note plus loin que ma page, ou d'un livre que je ne lis pas */
  locked: boolean;
  /** Les réactions d'un post qui n'est pas une note (celles d'une note : la note) */
  reactions: { user_id: string; emoji: string; created_at: string }[] | null;
}

/** Un membre d'un club, avec son profil */
export interface ClubMember {
  club_id: string;
  user_id: string;
  role: 'admin' | 'member';
  status: 'active' | 'pending';
  joined_at: string;
  user: Pick<User, 'id' | 'first_name' | 'profile_photo_url'>;
}
export type ChallengeParticipant = Database['public']['Tables']['challenge_participants']['Row'];
export type UserProgress = Database['public']['Tables']['user_progress']['Row'];
/** Ma progression sur un livre, réduite à ce dont la bibliothèque a besoin (état et tri) */
export type MyBookProgress = Pick<
  UserProgress,
  'challenge_id' | 'current_page' | 'progress_percentage' | 'last_updated_at' | 'created_at' | 'cover_url' | 'format'
>;
export type ProgressHistory = Database['public']['Tables']['progress_history']['Row'];
export type ChallengeGoal = Database['public']['Tables']['challenge_goals']['Row'];
export type Annotation = Database['public']['Tables']['annotations']['Row'];
export type AnnotationInsert = Database['public']['Tables']['annotations']['Insert'];
export type AnnotationUpdate = Database['public']['Tables']['annotations']['Update'];
export type AnnotationReaction = Database['public']['Tables']['annotation_reactions']['Row'];

// Type pour Insert (création)
export type UserInsert = Database['public']['Tables']['users']['Insert'];
export type ChallengeInsert = Database['public']['Tables']['challenges']['Insert'];
export type ChallengeParticipantInsert = Database['public']['Tables']['challenge_participants']['Insert'];
export type UserProgressInsert = Database['public']['Tables']['user_progress']['Insert'];
export type ProgressHistoryInsert = Database['public']['Tables']['progress_history']['Insert'];
export type ChallengeGoalInsert = Database['public']['Tables']['challenge_goals']['Insert'];

// Type pour Update (mise à jour)
export type UserUpdate = Database['public']['Tables']['users']['Update'];
export type ChallengeUpdate = Database['public']['Tables']['challenges']['Update'];
export type ChallengeParticipantUpdate = Database['public']['Tables']['challenge_participants']['Update'];
export type UserProgressUpdate = Database['public']['Tables']['user_progress']['Update'];
export type ProgressHistoryUpdate = Database['public']['Tables']['progress_history']['Update'];
export type ChallengeGoalUpdate = Database['public']['Tables']['challenge_goals']['Update'];

/**
 * Types composés pour l'affichage dans l'UI
 * Ces types combinent plusieurs tables via des jointures
 */

export interface ChallengeWithParticipants extends Challenge {
  participants: User[];
  admin: User;
}

export interface UserProgressWithUser extends UserProgress {
  user: User;
}

export interface ProgressHistoryWithDetails extends ProgressHistory {
  user: User;
  challenge: Challenge;
}

export interface ChallengeGoalWithCreator extends ChallengeGoal {
  creator: User;
}

export interface ParticipantWithProgress {
  user: User;
  progress: UserProgress;
  history: ProgressHistory[];
  percentage: number;
  isLeader: boolean;
  rank: number;
}
