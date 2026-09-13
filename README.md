# Alex Xu's website

A static personal site built with Astro and deployed to GitHub Pages.

## Development

Use the Node version in `.nvmrc`, then run:

```sh
npm ci
npm run dev
```

`npm run build` generates `dist/`; `npm run preview` serves that build locally.
Run the photo metadata tests with `node --experimental-strip-types --test tests/*.test.mjs`.

## Where things live

- `src/pages/`: site routes.
- `src/layouts/Layout.astro`: shared document shell and navigation.
- `src/components/`: header, project list, and reusable video player.
- `src/content/bookshelf/`: Markdown book notes, validated by `src/content.config.ts`.
- `src/data/`: curated links and quotes.
- `src/assets/`: photos and images optimized during the build.
- `src/lib/`: photo metadata utilities.
- `public/`: files served as-is, including the favicon.

The workflow in `.github/workflows/deploy.yaml` deploys the site to GitHub Pages.
