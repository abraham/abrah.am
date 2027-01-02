import { execFileSync } from 'node:child_process';
import { fetchJson } from './fetch-json.ts';

export interface GitHubRepoCard {
  fullName: string;
  url: string;
  description?: string;
  language?: string;
  /** Compact, as rendered ("4.3K"), so small star changes don't alter the content hash. */
  stars?: string;
  license?: string;
  archived: boolean;
  /** Ranking inputs, which aren't rendered. */
  signals?: RepoSignals;
  /** True when the API couldn't be reached and some data is missing. */
  fallback: boolean;
}

export interface RepoSignals {
  stars: number;
  forks: number;
  codeBytes?: number;
  /** Date of the last commit made by a person. */
  updated?: string;
}

interface RepoResponse {
  full_name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  license: { spdx_id: string } | null;
  archived: boolean;
}

interface CommitResponse {
  author: { type: string } | null;
  commit: { message: string; committer: { date: string } };
}

/** How far back to look for a person's commit, in pages of 100. */
const COMMIT_PAGES = 3;

// Merging a dependency bot's pull request is upkeep, even though a person authors the merge commit.
const BOT_MERGE = /^Merge pull request #\d+ from [^/\s]+\/(dependabot|renovate|greenkeeper)\//;

type Get = <T>(path: string) => Promise<T>;

async function fetchLastUpdate(get: Get): Promise<string | undefined> {
  for (let page = 1; page <= COMMIT_PAGES; page++) {
    const commits = await get<CommitResponse[]>(`/commits?per_page=100&page=${page}`);
    const commit = commits.find((c) => c.author?.type !== 'Bot' && !BOT_MERGE.test(c.commit.message));
    if (commit) return commit.commit.committer.date;
    if (commits.length < 100) break;
  }
  return undefined;
}

const repos = new Map<string, Promise<GitHubRepoCard>>();

let cliToken: string | undefined;

/**
 * Locally, falls back to the GitHub CLI's login, because the 60 requests an hour allowed without a
 * token can't cover every repo.
 */
function githubToken(): string | undefined {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  if (cliToken === undefined) {
    try {
      cliToken = execFileSync('gh', ['auth', 'token'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
    } catch {
      cliToken = '';
    }
  }
  return cliToken || undefined;
}

/**
 * Fetches each repo once, even when several projects share it.
 * @param owner `owner/repo`
 */
export function fetchGitHubRepo(owner: string): Promise<GitHubRepoCard> {
  const card = repos.get(owner) ?? loadGitHubRepo(owner);
  repos.set(owner, card);
  return card;
}

async function loadGitHubRepo(owner: string): Promise<GitHubRepoCard> {
  const token = githubToken();
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const get: Get = (path) => fetchJson(`https://api.github.com/repos/${owner}${path}`, headers);
  const warn = (error: unknown) => console.warn(`[github] ${owner}: ${error}`);

  try {
    const repo = await get<RepoResponse>('');
    const license = repo.license?.spdx_id;
    const signals: RepoSignals = { stars: repo.stargazers_count, forks: repo.forks_count };
    let fallback = false;
    try {
      const [languages, updated] = await Promise.all([get<Record<string, number>>('/languages'), fetchLastUpdate(get)]);
      signals.codeBytes = Object.values(languages).reduce((total, bytes) => total + bytes, 0);
      signals.updated = updated;
    } catch (error) {
      warn(error);
      fallback = true;
    }

    return {
      fullName: repo.full_name,
      url: repo.html_url,
      description: repo.description ?? undefined,
      language: repo.language ?? undefined,
      stars: repo.stargazers_count
        ? new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(repo.stargazers_count)
        : undefined,
      license: license && license !== 'NOASSERTION' ? license : undefined,
      archived: repo.archived,
      signals,
      fallback,
    };
  } catch (error) {
    warn(error);
    return { fullName: owner, url: `https://github.com/${owner}`, archived: false, fallback: true };
  }
}
