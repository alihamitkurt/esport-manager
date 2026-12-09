import { describe, expect, it } from 'vitest';
import { createRoundRobinFixtures } from './domain';

describe('round-robin tournament fixtures', () => {
  it('creates one meeting for every team pair in a single round robin', () => {
    const teams = ['a', 'b', 'c', 'd'];
    const fixtures = createRoundRobinFixtures(teams);

    expect(fixtures).toHaveLength(6);
    expect(new Set(fixtures.map((match) => match.roundLabel)).size).toBe(3);
    const pairs = fixtures.map((match) => [match.teamAId, match.teamBId].sort().join(':'));
    expect(new Set(pairs).size).toBe(6);
    expect(fixtures.every((match) => match.status === 'scheduled')).toBe(true);
  });

  it('supports an odd number of teams without creating BYE matches', () => {
    const fixtures = createRoundRobinFixtures(['a', 'b', 'c', 'd', 'e']);
    expect(fixtures).toHaveLength(10);
    expect(fixtures.every((match) => match.teamAId && match.teamBId)).toBe(true);
    expect(new Set(fixtures.map((match) => match.roundLabel)).size).toBe(5);
  });

  it('creates a return fixture with reversed home and away teams', () => {
    const teams = ['a', 'b', 'c'];
    const fixtures = createRoundRobinFixtures(teams, 'double');
    expect(fixtures).toHaveLength(6);

    const firstLeg = fixtures.slice(0, 3);
    const returnLeg = fixtures.slice(3);
    for (const match of firstLeg) {
      expect(returnLeg).toContainEqual(expect.objectContaining({
        teamAId: match.teamBId,
        teamBId: match.teamAId,
      }));
    }
  });

  it('rejects fewer than two teams and duplicate team IDs', () => {
    expect(() => createRoundRobinFixtures(['a'])).toThrow();
    expect(() => createRoundRobinFixtures(['a', 'a'])).toThrow();
  });
});
