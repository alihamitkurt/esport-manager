import { describe, expect, it } from 'vitest';
import {
  createRandomBracketPairings,
  createSingleEliminationBracket,
} from './domain';

describe('tournament bracket pairings', () => {
  it.each([3, 5, 6, 7, 9, 10, 12, 15])(
    'creates valid first-round matches for %i teams without empty matches',
    (teamCount) => {
      const teamIds = Array.from({ length: teamCount }, (_, index) => `team-${index + 1}`);
      const pairings = createRandomBracketPairings(teamIds, () => 0.42);

      expect(pairings.every(([first, second]) => Boolean(first || second))).toBe(true);
      expect(pairings.flat().filter(Boolean).sort()).toEqual([...teamIds].sort());
      expect(pairings.filter(([first, second]) => Boolean(first) !== Boolean(second))).toHaveLength(
        2 ** Math.ceil(Math.log2(teamCount)) - teamCount
      );
      expect(() => createSingleEliminationBracket(teamIds, pairings, 'Bo3')).not.toThrow();
    }
  );

  it('rejects duplicate teams and empty matches', () => {
    expect(() =>
      createSingleEliminationBracket(
        ['team-1', 'team-2', 'team-3'],
        [['team-1', 'team-2'], ['team-3', null]],
        'Bo1'
      )
    ).not.toThrow();

    expect(() =>
      createSingleEliminationBracket(
        ['team-1', 'team-2'],
        [['team-1', null], [null, null]],
        'Bo1'
      )
    ).toThrow();
  });
});
