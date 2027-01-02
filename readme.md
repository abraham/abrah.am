Abraham Williams - <abraham@abrah.am> - <https://abrah.am>

Source for <https://abrah.am>, a single-page profile site built with [Astro](https://astro.build) and hosted on Firebase.

Recent Mastodon posts and project cards are fetched at build time and rendered to static HTML. Each project in `src/data/projects.ts` can combine a website, a Play Store listing, a GitHub Marketplace listing, a GitHub repo, an npm package, a pub.dev package, and a YouTube video into one card.

Project cards are ranked by recency (35%, the last commit by a person), scope (40%, mostly the amount of code), and popularity (25%, stars, forks, and pub.dev likes), with archived and deprecated projects last; see `src/lib/sources/ranking.ts`. Give a project without a repo or package an `updated: 'YYYY-MM'` date. Local runs need a GitHub token, since the unauthenticated rate limit is too low to fetch every repo: without one, cards lose their stats and archived badges and are misranked. `GITHUB_TOKEN` is used if set, otherwise your [GitHub CLI](https://cli.github.com) login (`gh auth login`).

Card preview images are committed to `src/assets/projects/` at 1200×630 (`.webp`, `.jpg`, or `.png`). Name each file after its project, lowercased with other characters replaced by `-` (`modern.css` is `modern-css.webp`). Projects without one get a placeholder in their language color.

## Development

```sh
npm ci
npm start           # dev server
npm run lint
npm test            # unit tests, build, and Lighthouse CI against the hosting emulator
```

## Deployment

GitHub Actions deploys through OIDC with [firebase-wif](https://github.com/abraham/firebase-wif) (`npx @abraham/firebase-wif status` checks the setup):

- Pushes to `main` deploy to production.
- Pull requests from this repo get a preview channel.
- An hourly job redeploys when Mastodon posts or project data change.
