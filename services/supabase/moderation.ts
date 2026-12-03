/**
 * Signaler une note, bloquer quelqu'un (#234, App Store 1.2).
 *
 * Le serveur fait le tri : une note signalée ou une personne bloquée
 * disparaissent pour moi (règle de lecture des notes), et la modération reçoit
 * une notification à chaque signalement.
 */

import { supabase } from '../../supabaseConfig';

export type ReportReason = 'spoil' | 'blessant' | 'hors_sujet' | 'autre';

export interface BlockedPerson {
  id: string;
  firstName: string | null;
  photoUrl: string | null;
}

/** Signaler une note des autres ; un second signalement de la même note ne change rien */
export async function reportNote(annotationId: string, reason: ReportReason): Promise<void> {
  const { error } = await supabase.from('note_reports').insert({ annotation_id: annotationId, reason });
  if (error && error.code !== '23505') throw error;
}

export async function blockUser(userId: string): Promise<void> {
  const { error } = await supabase.from('user_blocks').insert({ blocked: userId });
  if (error && error.code !== '23505') throw error;
}

export async function unblockUser(userId: string): Promise<void> {
  const { error } = await supabase.from('user_blocks').delete().eq('blocked', userId);
  if (error) throw error;
}

/** Les personnes que j'ai bloquées, avec leur prénom quand on partage encore un groupe */
export async function getBlockedPeople(): Promise<BlockedPerson[]> {
  const { data: blocks, error } = await supabase
    .from('user_blocks')
    .select('blocked, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  const ids = (blocks ?? []).map((b) => b.blocked as string);
  if (ids.length === 0) return [];
  const { data: people } = await supabase.from('users').select('id, first_name, profile_photo_url').in('id', ids);
  const byId = new Map((people ?? []).map((p) => [p.id as string, p]));
  return ids.map((id) => ({
    id,
    firstName: (byId.get(id)?.first_name as string | undefined) ?? null,
    photoUrl: (byId.get(id)?.profile_photo_url as string | undefined) ?? null,
  }));
}
