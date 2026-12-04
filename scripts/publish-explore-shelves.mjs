/**
 * Publie les étagères du mois d'Explorer dans Supabase (table explore_shelves,
 * supabase/legacy/add-explore-shelves.sql) : l'app les affiche sans être republiée.
 *
 * Entrée : constants/exploreMonthly.json, la liste choisie chaque mois par la
 * tâche Claude planifiée (titre, auteur·ice, `search` si le titre français
 * diffère). Chaque livre est complété ici : couverture française et date via
 * Apple Books, nombre de pages repris du catalogue intégré quand il le connaît.
 * Un livre sans couverture française est laissé de côté (l'étagère reste belle).
 *
 * Lancé par la GitHub Action « Étagères du mois » à chaque changement du
 * fichier sur main, ou à la main :
 *    SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/publish-explore-shelves.mjs
 *    node scripts/publish-explore-shelves.mjs --dry   (affiche sans écrire)
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const monthly = JSON.parse(readFileSync(join(root, 'constants', 'exploreMonthly.json'), 'utf8'));
const catalog = JSON.parse(readFileSync(join(root, 'constants', 'exploreCatalog.json'), 'utf8'));
const DRY = process.argv.includes('--dry');
const url = process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!DRY && (!url || !key)) throw new Error('SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY requis');

/** Plié pour comparer : sans accents, majuscules ni ponctuation */
const fold = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/** Les livres déjà connus du catalogue intégré (pour leurs pages) */
const known = new Map(catalog.shelves.flatMap((s) => s.books).map((b) => [fold(`${b.title}${b.author}`), b]));

/** Le premier livre Apple Books (France) du même titre et du même auteur */
async function appleBook({ title, author, search }) {
  for (const term of [title, search].filter(Boolean)) {
    const params = new URLSearchParams({ term: `${term} ${author}`, media: 'ebook', country: 'fr', limit: '10' });
    const response = await fetch(`https://itunes.apple.com/search?${params}`);
    if (!response.ok) continue;
    const lastName = fold(author.split(' ').pop());
    const wanted = fold(term);
    const match = (await response.json()).results.find(
      (r) => fold(r.artistName).includes(lastName) && fold(r.trackName).includes(wanted),
    );
    if (match) return match;
  }
  return null;
}

const rows = [];
for (const shelf of monthly.shelves) {
  const books = [];
  for (const book of shelf.books) {
    const apple = await appleBook(book).catch(() => null);
    const cover = apple?.artworkUrl100?.replace(/\/\d+x\d+bb\./, '/600x600bb.');
    if (!cover) {
      console.warn(`  · ${book.title} : pas de couverture française, laissé de côté`);
      continue;
    }
    const before = known.get(fold(`${book.title}${book.author}`));
    books.push({
      id: before?.id ?? `apple:${apple.trackId}`,
      title: book.title,
      author: book.author,
      pageCount: before?.pageCount ?? null,
      coverUrl: cover,
      publisher: before?.publisher ?? null,
      publishedDate: apple.releaseDate?.slice(0, 4) ?? before?.publishedDate ?? null,
    });
  }
  console.log(`${shelf.key} : ${books.length}/${shelf.books.length} livres`);
  if (books.length < 8) throw new Error(`${shelf.key} : trop peu de livres trouvés, rien n'est publié`);
  rows.push({ key: shelf.key, label: shelf.label, books, updated_at: new Date().toISOString() });
}

if (DRY) {
  console.log('(--dry : rien n’est écrit)');
} else {
  const response = await fetch(`${url}/rest/v1/explore_shelves`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify(rows),
  });
  if (!response.ok) throw new Error(`Supabase ${response.status} : ${await response.text()}`);
  console.log(`→ explore_shelves (${monthly.month})`);
}
