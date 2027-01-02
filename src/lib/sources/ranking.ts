/**
 * Inputs to the project order. Kept apart from `ProjectCard`, which is hashed to decide
 * redeploys, so that day-to-day changes only matter when they move a card.
 */
export interface RankingSignals {
  /** Last change by a person, as `YYYY-MM` or an ISO date. */
  updated?: string;
  /** Size of the repo's source code. */
  codeBytes?: number;
  hasSite: boolean;
  hasPackage: boolean;
  stars: number;
  forks: number;
  /** pub.dev likes. */
  likes: number;
  /** Archived, deprecated, or discontinued. */
  retired: boolean;
}

const WEIGHTS = { recency: 0.35, scope: 0.4, popularity: 0.25 };

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Halves every 12 calendar months. */
function recency(updated: string | undefined, now: Date): number {
  if (!updated) return 0.5;
  const [year, month] = updated.split('-').map(Number);
  const months = (now.getUTCFullYear() - year) * 12 + now.getUTCMonth() + 1 - month;
  return 0.5 ** (Math.max(0, months) / 12);
}

function scope({ codeBytes, hasSite, hasPackage }: RankingSignals): number {
  // Logarithmic from 10 kB to 1 MB; projects without a repo sit in the middle.
  const code = codeBytes === undefined ? 0.5 : clamp(Math.log10(Math.max(codeBytes, 1) / 10_000) / 2);
  return 0.7 * code + 0.2 * Number(hasSite) + 0.1 * Number(hasPackage);
}

/** Logarithmic, so a few very popular repos don't swamp the rest. Tops out around 1,000. */
function popularity({ stars, forks, likes }: RankingSignals): number {
  return clamp(Math.log10(1 + stars + 2 * forks + 3 * likes) / 3);
}

export function score(signals: RankingSignals, now: Date): number {
  return (
    WEIGHTS.recency * recency(signals.updated, now) +
    WEIGHTS.scope * scope(signals) +
    WEIGHTS.popularity * popularity(signals)
  );
}

/** Active projects first, each group by descending score. Ties keep their given order. */
export function rankProjects<T extends { signals: RankingSignals }>(projects: T[], now: Date): T[] {
  return [...projects].sort(
    (a, b) => Number(a.signals.retired) - Number(b.signals.retired) || score(b.signals, now) - score(a.signals, now),
  );
}
