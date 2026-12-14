# Altsan Marketing Site

Astro 5 static + Vercel serverless marketing site for Altsan (`altsan.com`).

## Environment Flags

| Variable | Default | Effect |
| :--- | :--- | :--- |
| `NOINDEX` | `true` | When `true`, every page emits `<meta name="robots" content="noindex, nofollow">` and `X-Robots-Tag: noindex, nofollow`, and the sitemap contains 0 URLs while `robots.txt` keeps `Allow: /` so search engines can recrawl and drop old snippets. |
| `SHOW_POS_PAGE` | `false` | When `false`, `/restaurant-pos` is omitted from the build (404), sitemap, and footer. Set to `true` to enable the early-access page and `"Restaurant billing pilot"` footer link. |
| `POS_PAGE_INDEXABLE` | `false` | Keeps `/restaurant-pos` `noindex` even when `NOINDEX=false` until explicitly set to `true`. |
| `APP_URL` | `https://app.altsan.com` | Target URL for `"Sign in"` buttons. |

## Enabling Search Indexing (`NOINDEX=false`)

1. Set `NOINDEX=false` in your deployment environment variables.
2. Trigger a fresh build (`npm run build`).
   * `astro.config.mjs` automatically populates `sitemap-index.xml` (excluding `/privacy`, `/terms`, and non-indexable `/restaurant-pos`).
   * `src/layouts/Layout.astro`, `src/middleware.ts`, and `scripts/generate-headers.mjs` switch `<meta name="robots">` and `X-Robots-Tag` to `index, follow` across all public pages without editing `vercel.json`.

## Build & Claims Guard

```bash
npm run build
```

Runs `astro build`, generates `X-Robots-Tag` headers (`scripts/generate-headers.mjs`), and runs `scripts/verify-build.mjs` (validating `site.config.ts`, `robots.txt`, sitemap exclusions, and the `claims.json` Claims Guard across both `src/` and `dist/client/`).

