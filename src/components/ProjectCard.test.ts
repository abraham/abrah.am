import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import { projects } from '../data/projects';
import { projectImages, projectSlug } from '../lib/project-images';
import type { ProjectCard as Project } from '../lib/sources/projects';
import ProjectCard from './ProjectCard.astro';

async function render(project: Project): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(ProjectCard, { props: { project } });
}

describe('ProjectCard', () => {
  it('renders a link for each source', async () => {
    const html = await render({
      name: 'LLM Kitchen',
      url: 'https://llm.kitchen/',
      links: [
        { kind: 'website', url: 'https://llm.kitchen/' },
        { kind: 'github', url: 'https://github.com/abraham/llm-kitchen' },
      ],
      stars: '12',
      archived: false,
      deprecated: false,
      install: 'npm install llm-kitchen',
      fallback: false,
    });

    expect(html).toContain('href="https://llm.kitchen/"');
    expect(html).toContain('href="https://github.com/abraham/llm-kitchen"');
    expect(html).toMatch(/Website<span class="visually-hidden"> for LLM Kitchen<\/span>/);
    expect(html).toContain('npm install llm-kitchen');
    expect(html).toMatch(/<button[^>]*data-copy="npm install llm-kitchen"[^>]*hidden/);
    expect(html).toContain('card__meta');
  });

  it('omits empty metadata for website-only projects', async () => {
    const html = await render({
      name: 'Meowstodon',
      url: 'https://meowstodon.app/',
      links: [{ kind: 'website', url: 'https://meowstodon.app/' }],
      archived: false,
      deprecated: false,
      fallback: false,
    });

    expect(html).not.toContain('card__meta');
    expect(html).not.toContain('card__install');
  });

  const bare = { url: 'https://example.com/', links: [], archived: false, deprecated: false, fallback: false };

  it('shows the preview image named after the project', async () => {
    const html = await render({ ...bare, name: 'Teleporter' });

    expect(html).toMatch(/<img[^>]*alt(="")?[^>]*class="card__image"|<img[^>]*class="card__image"/);
    expect(html).not.toContain('<text');
  });

  it('draws a placeholder in the language color without a preview image', async () => {
    const html = await render({ ...bare, name: 'No such project', language: 'Go' });

    expect(html).not.toContain('<img');
    expect(html).toMatch(/<text[^>]*>\s*No such project\s*<\/text>/);
    expect(html).toContain('fill="#00add8"');
    expect(html).not.toContain('style=');
  });
});

describe('project images', () => {
  it('belong to a project, so renames and typos are caught', () => {
    const slugs = projects.map((project) => projectSlug(project.name));

    expect(new Set(slugs).size).toBe(slugs.length);
    expect([...projectImages.keys()].filter((slug) => !slugs.includes(slug))).toEqual([]);
  });
});
