import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchGitHubRepo } from './github';

const commit = (date: string, message: string, type = 'User') => ({
  author: { type },
  commit: { message, committer: { date } },
});

function stubApi(responses: Record<string, unknown>) {
  const fetch = vi.fn(async (url: string) => {
    const path = url.replace(/^https:\/\/api\.github\.com\/repos\/abraham\/[\w-]+/, '');
    return path in responses ? Response.json(responses[path]) : new Response(null, { status: 500 });
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

const repo = { full_name: 'abraham/example', stargazers_count: 2, forks_count: 1, archived: false };

describe('fetchGitHubRepo', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("dates a repo by a person's last commit, skipping bots and their merges", async () => {
    const fetch = stubApi({
      '': repo,
      '/languages': { TypeScript: 900, CSS: 100 },
      '/commits?per_page=100&page=1': Array.from({ length: 100 }, () =>
        commit('2027-01-01T00:00:00Z', 'Bump astro', 'Bot'),
      ),
      '/commits?per_page=100&page=2': [
        commit('2026-12-01T00:00:00Z', 'Merge pull request #2 from abraham/dependabot/npm_and_yarn/astro-1'),
        commit('2026-11-01T00:00:00Z', 'Configure Dependabot'),
      ],
    });

    const [first, second] = await Promise.all([fetchGitHubRepo('abraham/example'), fetchGitHubRepo('abraham/example')]);

    expect(first.signals).toEqual({ stars: 2, forks: 1, codeBytes: 1000, updated: '2026-11-01T00:00:00Z' });
    expect(second).toBe(first);
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('keeps the card but flags it when a ranking request fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    stubApi({ '': repo, '/languages': {} });

    const card = await fetchGitHubRepo('abraham/no-commits');

    expect(card).toMatchObject({ stars: '2', fallback: true });
  });
});
