/**
 * Supprimer mon compte (#267) — App Store 5.1.1(v), RGPD art. 17.
 *
 * 1. Identifie la personne par son jeton de session (jamais par un id envoyé).
 * 2. delete_account_data : clubs et lectures transmis ou supprimés, profil et
 *    tout ce qui en dépend supprimés, dans une seule transaction.
 * 3. Efface ses fichiers du stockage.
 * 4. Supprime le compte de connexion (auth.users, email, identités Apple).
 * 5. Compte Apple : révoque le lien avec Apple (App Store 5.1.1(v)), grâce au
 *    code d'autorisation que l'app vient de demander. Une révocation ratée ne
 *    bloque pas la suppression : les données comptent d'abord.
 */
import { createClient } from 'npm:@supabase/supabase-js@2';
import { importPKCS8, SignJWT } from 'npm:jose@5';

const APPLE = 'https://appleid.apple.com';

/** Le « client secret » d'Apple : un JWT signé avec la clé .p8, valable 5 minutes */
async function appleClientSecret(): Promise<string> {
  const key = await importPKCS8(Deno.env.get('APPLE_PRIVATE_KEY')!, 'ES256');
  return new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: Deno.env.get('APPLE_KEY_ID')! })
    .setIssuer(Deno.env.get('APPLE_TEAM_ID')!)
    .setSubject(Deno.env.get('APPLE_CLIENT_ID')!)
    .setAudience(APPLE)
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(key);
}

/** Code d'autorisation → jeton Apple → révoqué */
async function revokeApple(authorizationCode: string): Promise<boolean> {
  const clientId = Deno.env.get('APPLE_CLIENT_ID')!;
  const secret = await appleClientSecret();
  const form = (body: Record<string, string>) => ({
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
  });

  const tokenRes = await fetch(`${APPLE}/auth/token`, form({
    client_id: clientId,
    client_secret: secret,
    code: authorizationCode,
    grant_type: 'authorization_code',
  }));
  const token = await tokenRes.json().catch(() => ({}));
  const value = token.refresh_token ?? token.access_token;
  if (!tokenRes.ok || !value) {
    console.error('apple token', tokenRes.status, token.error);
    return false;
  }

  const revokeRes = await fetch(`${APPLE}/auth/revoke`, form({
    client_id: clientId,
    client_secret: secret,
    token: value,
    token_type_hint: token.refresh_token ? 'refresh_token' : 'access_token',
  }));
  if (!revokeRes.ok) console.error('apple revoke', revokeRes.status);
  return revokeRes.ok;
}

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
  const body = await req.json().catch(() => ({}));
  const appleCode = typeof body?.appleAuthorizationCode === 'string' ? body.appleAuthorizationCode : null;
  const isApple = (auth.user.identities ?? []).some((identity) => identity.provider === 'apple');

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

  let appleRevoked: boolean | null = null;
  if (isApple && appleCode) {
    appleRevoked = await revokeApple(appleCode).catch((error) => {
      console.error('apple revoke', error);
      return false;
    });
  }

  return json({ deleted: true, files: files?.length ?? 0, appleRevoked });
});
