/**
 * Supprimer mon compte (#267) — App Store 5.1.1(v), RGPD art. 17.
 *
 * 1. Identifie la personne par son jeton de session (jamais par un id envoyé).
 * 2. delete_account_data : clubs et lectures transmis ou supprimés, profil et
 *    tout ce qui en dépend supprimés, dans une seule transaction.
 * 3. Efface ses fichiers du stockage.
 * 4. Supprime le compte de connexion (auth.users, email, identités Apple).
 */
import { createClient } from 'npm:@supabase/supabase-js@2';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST seulement' }, 405);

  const jwt = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!jwt) return json({ error: 'Connexion requise' }, 401);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: auth, error: authError } = await admin.auth.getUser(jwt);
  if (authError || !auth.user) return json({ error: 'Session invalide' }, 401);
  const userId = auth.user.id;

  const { data: files, error: dataError } = await admin.rpc('delete_account_data', { p_user: userId });
  if (dataError) {
    console.error('delete_account_data', dataError);
    return json({ error: 'Suppression impossible' }, 500);
  }

  // Les fichiers, par seau ; un fichier récalcitrant ne bloque pas la suite
  const byBucket = new Map<string, string[]>();
  for (const f of (files ?? []) as { bucket: string; path: string }[]) {
    byBucket.set(f.bucket, [...(byBucket.get(f.bucket) ?? []), f.path]);
  }
  for (const [bucket, paths] of byBucket) {
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100));
      if (error) console.error('storage', bucket, error.message);
    }
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) {
    console.error('auth.deleteUser', deleteError);
    return json({ error: 'Compte de connexion non supprimé' }, 500);
  }

  return json({ deleted: true, files: files?.length ?? 0 });
});
