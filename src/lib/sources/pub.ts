import type { PubSource } from '../../data/projects.ts';
import { fetchJson } from './fetch-json.ts';

export interface PubPackageCard {
  name: string;
  url: string;
  description?: string;
  version?: string;
  /** Depends on the Flutter SDK, so installs with `flutter pub add`. */
  flutter: boolean;
  discontinued: boolean;
  /** Ranking inputs, which aren't rendered. */
  likes?: number;
  published?: string;
  /** True when pub.dev couldn't be reached and some data is missing. */
  fallback: boolean;
}

interface PackageResponse {
  isDiscontinued?: boolean;
  latest: {
    version: string;
    published: string;
    pubspec: {
      description?: string;
      dependencies?: Record<string, unknown>;
    };
  };
}

export async function fetchPubPackage({ name }: PubSource): Promise<PubPackageCard> {
  const card = { name, url: `https://pub.dev/packages/${name}` };
  const api = `https://pub.dev/api/packages/${name}`;
  const warn = (error: unknown) => console.warn(`[pub] ${name}: ${error}`);

  try {
    const [pkg, score] = await Promise.all([
      fetchJson<PackageResponse>(api),
      fetchJson<{ likeCount: number }>(`${api}/score`).catch(warn),
    ]);
    return {
      ...card,
      description: pkg.latest.pubspec.description,
      version: pkg.latest.version,
      flutter: Boolean(pkg.latest.pubspec.dependencies?.flutter),
      discontinued: Boolean(pkg.isDiscontinued),
      likes: score?.likeCount,
      published: pkg.latest.published,
      fallback: !score,
    };
  } catch (error) {
    warn(error);
    return { ...card, flutter: false, discontinued: false, fallback: true };
  }
}
