import { describe, expect, it } from 'vitest';
import { formatNotePage, isUnlocked, pageFromPosition, positionFromPage, UNLOCK_MARGIN } from '../utils/annotations';

describe('pages et positions', () => {
  it('une page devient une position de 0 à 1, bornée', () => {
    expect(positionFromPage(150, 300)).toBe(0.5);
    expect(positionFromPage(400, 300)).toBe(1);
    expect(positionFromPage(10, 0)).toBe(0);
  });

  it('l’arrondi de la base (5 décimales) ne pousse pas d’une page', () => {
    expect(pageFromPosition(0.24194, 62)).toBe(15);
  });

  it('autre édition : la page est approchée', () => {
    expect(formatNotePage(0.5, 300, 300)).toBe('p. 150');
    expect(formatNotePage(0.5, 300, 516)).toBe('≈ p. 258');
  });
});

describe('isUnlocked', () => {
  it('une note s’ouvre un peu après sa page, jamais avant', () => {
    expect(isUnlocked(0.5, 0.5)).toBe(false);
    expect(isUnlocked(0.5, 0.5 + UNLOCK_MARGIN)).toBe(true);
  });
});
