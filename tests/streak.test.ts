import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bonusesLeft,
  dayString,
  getStreakState,
  isStreakBroken,
  longestStreak,
  nextStreakGoals,
} from '../utils/streak';

describe('getStreakState', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-03T15:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('lu aujourd’hui : la série brûle', () => {
    expect(getStreakState(5, '2026-12-03')).toEqual({ state: 'active', days: 5, missedDays: [] });
  });

  it('lu hier : elle s’éteint à minuit', () => {
    expect(getStreakState(5, '2026-12-02T20:00:00Z').state).toBe('atRisk');
  });

  it('deux jours manqués, trois marque-pages : on peut la garder', () => {
    expect(getStreakState(5, '2026-11-30')).toEqual({
      state: 'missed',
      days: 5,
      missedDays: ['2026-12-01', '2026-12-02'],
    });
  });

  it('plus de jours manqués que de marque-pages : finie', () => {
    const state = getStreakState(5, '2026-11-30', ['2026-11-01', '2026-11-02']).state;
    expect(state).toBe('inactive');
    expect(isStreakBroken(5, '2026-11-30', state)).toBe(true);
  });

  it('pas de série : inactive, mais pas « finie »', () => {
    expect(getStreakState(0, null).state).toBe('inactive');
    expect(isStreakBroken(0, null, 'inactive')).toBe(false);
  });

  it('les jours sont ceux du serveur (UTC)', () => {
    expect(dayString(0)).toBe('2026-12-03');
    expect(dayString(3)).toBe('2026-11-30');
  });
});

describe('marque-pages et paliers', () => {
  it('trois marque-pages par livre, jamais négatif', () => {
    expect(bonusesLeft()).toBe(3);
    expect(bonusesLeft(['a', 'b', 'c', 'd'])).toBe(0);
  });

  it('les trois paliers suivants', () => {
    expect(nextStreakGoals()).toEqual([3, 7, 14]);
    expect(nextStreakGoals(7)).toEqual([14, 30, 60]);
    expect(nextStreakGoals(365)).toEqual([]);
  });
});

describe('longestStreak', () => {
  it('la plus longue suite de jours, doublons et désordre compris', () => {
    expect(longestStreak(['2026-03-02', '2026-03-01', '2026-03-01', '2026-03-03', '2026-03-10'])).toBe(3);
  });

  it('traverse le changement d’heure sans casser la série', () => {
    expect(longestStreak(['2026-03-28', '2026-03-29', '2026-03-30'])).toBe(3);
  });

  it('aucun jour', () => {
    expect(longestStreak([])).toBe(0);
  });
});
