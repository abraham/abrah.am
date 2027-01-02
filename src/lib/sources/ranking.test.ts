import { describe, expect, it } from 'vitest';
import { rankProjects, score, type RankingSignals } from './ranking';

const now = new Date('2027-01-15');
const base: RankingSignals = {
  updated: '2027-01',
  codeBytes: 100_000,
  hasSite: false,
  hasPackage: false,
  stars: 0,
  forks: 0,
  likes: 0,
  retired: false,
};

const order = (projects: Record<string, Partial<RankingSignals>>) =>
  rankProjects(
    Object.entries(projects).map(([name, signals]) => ({ name, signals: { ...base, ...signals } })),
    now,
  ).map((project) => project.name);

describe('score', () => {
  it('halves recency after 12 months and treats an unknown date the same way', () => {
    const yearOld = score({ ...base, updated: '2026-01-31T23:00:00Z' }, now);

    expect(score(base, now) - yearOld).toBeCloseTo(0.35 / 2);
    expect(score({ ...base, updated: undefined }, now)).toBeCloseTo(yearOld);
  });

  it('caps popularity and code size', () => {
    expect(score({ ...base, stars: 4000 }, now)).toBe(score({ ...base, stars: 1000 }, now));
    expect(score({ ...base, codeBytes: 5_000_000 }, now)).toBe(score({ ...base, codeBytes: 1_000_000 }, now));
    expect(score({ ...base, codeBytes: 0 }, now)).toBe(score({ ...base, codeBytes: 10_000 }, now));
  });
});

describe('rankProjects', () => {
  it('puts retired projects after every active one', () => {
    expect(order({ old: { retired: true, stars: 1000 }, quiet: { updated: '2018-01' } })).toEqual(['quiet', 'old']);
  });

  it('orders by score and keeps the given order for ties', () => {
    expect(order({ first: {}, second: {}, site: { hasSite: true }, liked: { likes: 20 } })).toEqual([
      'liked',
      'site',
      'first',
      'second',
    ]);
  });
});
