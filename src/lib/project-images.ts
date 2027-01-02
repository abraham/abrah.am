import type { ImageMetadata } from 'astro';

// Kept out of src/data/projects.ts, which scripts/content-hash.ts loads with plain Node.
const files = import.meta.glob<ImageMetadata>('../assets/projects/*.{jpg,png,webp}', {
  eager: true,
  import: 'default',
});

/** Preview images keyed by file name, which is the project's slug. */
export const projectImages = new Map(
  Object.entries(files).map(([path, image]) => [path.slice(path.lastIndexOf('/') + 1, path.lastIndexOf('.')), image]),
);

/** `@abraham/remotedata` -> `abraham-remotedata` */
export function projectSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
