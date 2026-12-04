import { describe, expect, it } from 'vitest';
import {
  formatParticipantCount,
  rankParticipants,
  selectNeighbours,
  selectVisibleRows,
  type LeaderboardParticipant,
} from '../utils/leaderboard';

const reader = (id: string, percentage: number, streak = 0): LeaderboardParticipant => ({
  id,
  name: id,
  photoUrl: null,
  score: 0,
  percentage,
  streak,
});

describe('rankParticipants', () => {
  it('classe au pourcentage, puis à la série, puis au prénom', () => {
    const ranked = rankParticipants(
      [reader('zoé', 40, 1), reader('ana', 40, 1), reader('lou', 40, 9), reader('max', 80)],
      'ana',
    );
    expect(ranked.map((p) => p.id)).toEqual(['max', 'lou', 'ana', 'zoé']);
    expect(ranked[0].isLeader).toBe(true);
    expect(ranked.find((p) => p.isMe)?.rank).toBe(3);
  });
});

describe('selectVisibleRows', () => {
  const ranked = rankParticipants(
    ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => reader(id, 100 - i * 10)),
    'f',
  );

  it('hors du podium : le top 3 puis ma ligne épinglée', () => {
    const { rows, pinnedMe, hasMore } = selectVisibleRows(ranked);
    expect(rows.map((p) => p.id)).toEqual(['a', 'b', 'c']);
    expect(pinnedMe?.id).toBe('f');
    expect(hasMore).toBe(true);
  });

  it('compact : le premier puis moi', () => {
    const { rows, pinnedMe } = selectVisibleRows(ranked, true);
    expect(rows.map((p) => p.id)).toEqual(['a']);
    expect(pinnedMe?.id).toBe('f');
  });
});

describe('selectNeighbours', () => {
  const ranked = (me: string) =>
    rankParticipants(['a', 'b', 'c', 'd', 'e'].map((id, i) => reader(id, 100 - i * 10)), me);

  it('moi entre la personne devant et celle derrière', () => {
    expect(selectNeighbours(ranked('c')).map((p) => p.id)).toEqual(['b', 'c', 'd']);
  });

  it('en tête ou dernière, la fenêtre se cale au bord', () => {
    expect(selectNeighbours(ranked('a')).map((p) => p.id)).toEqual(['a', 'b', 'c']);
    expect(selectNeighbours(ranked('e')).map((p) => p.id)).toEqual(['c', 'd', 'e']);
  });
});

it('compte les membres au singulier et au pluriel', () => {
  expect(formatParticipantCount(1)).toBe('1 membre');
  expect(formatParticipantCount(12)).toBe('12 membres');
});
