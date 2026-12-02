/**
 * Génère constants/exploreAuthors.json : les auteur·ices de l'onglet Explorer,
 * avec leur photo quand on en trouve une.
 *
 * La photo vient de Wikidata (propriété P18, image libre de Wikimedia Commons),
 * en vignette carrée de 240 px. Pas de photo trouvée → `photoUrl: null`, et
 * l'app affiche les initiales. Le résultat est commité : l'onglet
 * ne fait aucun appel réseau pour ces noms.
 *
 * Mettre à jour la liste : modifier AUTHORS ci-dessous, puis
 *    node scripts/build-explore-authors.mjs
 */

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Les auteur·ices du moment, une sur deux de langue française (on est en
 * France, Lea 2026-12-02), par notoriété. Sans photo, c'est OK
 * (initiales), mais le début de la rangée doit montrer des visages (Lea) :
 * les LEAD premier·es avec photo passent devant, les initiales sont intercalées ensuite.
 * `wikidata` force l'entité si la recherche se trompe.
 */
const AUTHORS = [
  { name: 'Colleen Hoover' },
  { name: 'Joël Dicker' },
  { name: 'Rebecca Yarros' },
  { name: 'Valérie Perrin' },
  { name: 'Sarah J. Maas' },
  { name: 'Mélissa Da Costa' },
  { name: 'Freida McFadden' },
  { name: 'Guillaume Musso' },
  { name: 'Ali Hazelwood' },
  { name: 'Virginie Grimaldi' },
  { name: 'Madeline Miller' },
  { name: 'Michel Bussi' },
  { name: 'Holly Black' },
  { name: 'Amélie Nothomb' },
  { name: 'Sally Rooney' },
  { name: 'Delphine de Vigan' },
  { name: 'Stephen King' },
  { name: 'Leïla Slimani' },
  { name: 'Emily Henry' },
  { name: 'Gaël Faye' },
  { name: 'Taylor Jenkins Reid' },
  { name: 'Franck Thilliez' },
  { name: 'Haruki Murakami' },
  { name: 'Philippe Jaenada' },
  { name: 'Leigh Bardugo' },
  { name: 'Olivier Norek' },
  { name: 'Suzanne Collins' },
  { name: 'Maxime Chattam' },
  { name: 'Alice Oseman' },
  { name: 'Sarah Rivens' },
  { name: 'R. F. Kuang' },
  { name: 'Victoria Mas' },
];

/** Une vingtaine à l'écran */
const SHOWN = 26;
/** Les visages en tête de rangée */
const LEAD = 8;

const HEADERS = { 'User-Agent': 'BestieBookBattle-catalog/1.0 (https://github.com/leasnts/bestie-book-battle)' };
const PHOTO_WIDTH = 240;

async function json(url) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

/** Premier résultat Wikidata dont la description parle d'écriture */
async function findEntity(name) {
  const search = await json(
    `https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&language=fr&uselang=fr&limit=5&search=${encodeURIComponent(name)}`,
  );
  if (!search.search) throw new Error(`Wikidata : ${JSON.stringify(search.error ?? search).slice(0, 200)}`);
  const writer = search.search.find((hit) => /écri|auteur|autri|roman|novel|writer|author/i.test(hit.description ?? ''));
  return (writer ?? search.search[0])?.id ?? null;
}

async function photoOf(entity) {
  const claims = await json(
    `https://www.wikidata.org/w/api.php?action=wbgetclaims&format=json&property=P18&entity=${entity}`,
  );
  const file = claims.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
  if (!file) return null;
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, '_'))}?width=${PHOTO_WIDTH}`;
}

const all = [];
for (const author of AUTHORS.slice(0, SHOWN)) {
  const entity = author.wikidata ?? (await findEntity(author.name));
  const photoUrl = entity ? await photoOf(entity) : null;
  console.log(`${photoUrl ? '✓' : '·'} ${author.name}${entity ? ` (${entity})` : ''}`);
  all.push({ name: author.name, photoUrl });
}
// Les visages d'abord, puis les initiales intercalées (une toutes les deux photos) : jamais un bloc de ronds vides
const withPhoto = all.filter((a) => a.photoUrl);
const without = all.filter((a) => !a.photoUrl);
const authors = withPhoto.slice(0, LEAD);
const rest = withPhoto.slice(LEAD);
while (without.length || rest.length) {
  if (without.length) authors.push(without.shift());
  authors.push(...rest.splice(0, 2));
}

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'constants', 'exploreAuthors.json');
writeFileSync(out, `${JSON.stringify({ generatedAt: new Date().toISOString().slice(0, 10), authors }, null, 2)}\n`);
console.log(`→ constants/exploreAuthors.json`);
