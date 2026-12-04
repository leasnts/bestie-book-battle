/**
 * Les retours à la ligne des titres (Lea, 2026-10-30) :
 * - jamais un mot seul sur sa ligne : les deux derniers mots restent ensemble ;
 * - une coupure naturelle : un petit mot (le, la, un, de, ta…) reste collé au
 *   mot qui le suit (« Insère le code / juste ici », pas « Insère le / code… ») ;
 * - un complément reste avec son nom : « une date de fin » ne se coupe pas ;
 * - « ? », « ! », « : » ne partent jamais seuls à la ligne.
 *
 * Les espaces à garder deviennent insécables (U+00A0) : iOS ne coupe pas là.
 */

const NBSP = ' ';

/** Les petits mots qui ne finissent jamais une ligne */
const GLUE = new Set([
  'le', 'la', 'les', 'l’', 'un', 'une', 'des', 'de', 'du', 'd’', 'au', 'aux', 'à', 'en', 'et', 'ou',
  'ma', 'ta', 'sa', 'mon', 'ton', 'son', 'mes', 'tes', 'ses', 'ce', 'cet', 'cette', 'on', 'tu', 'je',
  'il', 'elle', 'ne', 'se', 'te', 'me', 'pour', 'par', 'sur', 'avec', 'chez',
]);

/** Les mots qui accrochent un complément au nom d'avant */
const COMPLEMENT = new Set(['de', 'du', 'des', 'd’']);

export function keepLinesTogether(text: string): string {
  const words = text.split(' ');
  if (words.length < 2) return text;
  let out = words[0];
  for (let i = 1; i < words.length; i++) {
    const before = words[i - 1].toLowerCase();
    const word = words[i];
    const last = i === words.length - 1;
    const punctuation = /^[?!:;»]/.test(word);
    // « date de fin » : « de » reste aussi avec le nom qui le précède
    const complement = COMPLEMENT.has(word.toLowerCase());
    // Le dernier vrai mot (avant une ponctuation finale) reste avec le précédent
    const lastWord = last || (i === words.length - 2 && /^[?!:;»]+$/.test(words[words.length - 1]));
    out += (GLUE.has(before) || punctuation || complement || lastWord ? NBSP : ' ') + word;
  }
  return out;
}

/**
 * Recoupe un titre (passé par keepLinesTogether) en `count` lignes les plus
 * égales possible, chacune assez courte pour tenir dans `maxWidth`.
 * On coupe de préférence aux espaces normaux ; une insécable (une coupure pas
 * naturelle) ne sert que si le titre est trop serré pour faire autrement.
 */
export function balanceLines(text: string, count: number, charWidth: number, maxWidth: number): string {
  const cuts = [-1];
  for (let i = 0; i < text.length; i++) if (text[i] === ' ' || text[i] === NBSP) cuts.push(i);
  cuts.push(text.length);
  const n = cuts.length;
  if (count < 2 || n - 2 < count - 1) return text;
  const target = text.length / count;
  const unnatural = 4 * target * target;
  const fits = (from: number, to: number) => (to - from) * charWidth <= maxWidth + 0.5;
  // best[k][j] : le plus petit écart pour k lignes, la dernière finissant à la coupure j
  const best: number[][] = Array.from({ length: count + 1 }, () => Array(n).fill(Infinity));
  const prev: number[][] = Array.from({ length: count + 1 }, () => Array(n).fill(-1));
  best[0][0] = 0;
  for (let k = 1; k <= count; k++) {
    for (let j = 1; j < n; j++) {
      for (let i = 0; i < j; i++) {
        if (best[k - 1][i] === Infinity) continue;
        const from = cuts[i] + 1;
        const to = cuts[j];
        if (!fits(from, to)) continue;
        const forced = j < n - 1 && text[to] === NBSP ? unnatural : 0;
        const c = best[k - 1][i] + (to - from - target) ** 2 + forced;
        if (c < best[k][j]) {
          best[k][j] = c;
          prev[k][j] = i;
        }
      }
    }
  }
  if (best[count][n - 1] === Infinity) return text;
  const at = new Set<number>();
  for (let k = count, j = n - 1; k > 1; k--) {
    j = prev[k][j];
    at.add(cuts[j]);
  }
  return text
    .split('')
    .map((ch, i) => (at.has(i) ? '\n' : ch))
    .join('');
}
