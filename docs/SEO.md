# Public discovery and multilingual documentation

The editor and demo have static initial HTML summaries, descriptions, Open Graph metadata, and `SoftwareApplication` JSON-LD. The full operation manual is served as readable HTML at `guide/` (Traditional Chinese) and `guide/en/` (English), with reciprocal language links, unique titles/descriptions, one page heading, and `TechArticle` JSON-LD matching visible content. The manual works without JavaScript and covers installation, npm SDK integration, batch image import, placement, layer completion, motion, export, troubleshooting, and acceptance checks.

These are technical discovery and content improvements. They do not establish enterprise security certification, guarantee search ranking, or guarantee inclusion/citation in generative answers. The editor UI remains Traditional Chinese; the manual has both languages.

## Configure the actual public deployment URL

Use the complete deployment root URL with the same path as Vite's base:

```sh
# GitHub repository Pages site
PAGES_BASE_PATH=/new-2d/ PUBLIC_SITE_URL=https://lian0123.github.io/new-2d/ npm run build:demo

# A root-domain editor deployment (example; replace with your real hostname)
PUBLIC_SITE_URL=https://studio.example.org/ npm run build
```

`PUBLIC_SITE_URL` must be HTTP(S), have no credentials/query/fragment, and match the build base path. The build rejects incompatible paths rather than emitting incorrect canonical URLs. Without a configured site URL, canonical and absolute Open Graph URL tags and the sitemap are omitted. `seo-status.json` records that state explicitly. Development previews should not be advertised as the canonical production site.

Configured builds emit self-canonical tags, `og:url`, reciprocal `zh-Hant` / `en` / `x-default` guide annotations, and a sitemap containing exactly the three public pages. The Pages workflow uses the repository's GitHub Pages URL by default; a repository variable named `PUBLIC_SITE_URL` can override it for a custom domain. If the custom domain uses a different base path, also update `PAGES_BASE_PATH`.

The build emits `robots.txt` at the deployment root. **Crawlers consult the origin-root `/robots.txt`.** On GitHub repository Pages, `/new-2d/robots.txt` is an artifact but is not an origin-root crawler control. When controlling the host root, serve the generated robots file there with its sitemap URL. Otherwise, submit the full deployed sitemap URL directly in Google Search Console or Bing Webmaster Tools. The static sitemap is also directly available at `<deployment-root>/sitemap.xml`.

## GEO approach and external verification

The public documentation states actual capabilities and limits, answers import/export questions with explicit steps, and does not hide instructions behind a running canvas application. Metadata describes the same visible features; there are no fabricated ratings, reviews, citations, claims of compliance, or special AI ranking promises. No invented AI-only text file or unsupported schema is required for this implementation.

Official references, checked October 22, 2026:

- [Google: AI features and your website](https://developers.google.com/search/docs/appearance/ai-features): normal SEO principles and index eligibility remain relevant; special AI optimizations are not required.
- [Google: canonical URL annotations](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls): canonical and sitemap signals should use the intended public URLs.
- [Google: localized page versions](https://developers.google.com/search/docs/specialty/international/localized-versions): identify alternate language versions with reciprocal annotations.
- [Bing Webmaster Guidelines](https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a): primary guidance for crawlability, content quality, and eligibility.

After deployment, inspect actual URLs in Search Console/Bing Webmaster Tools, submit the sitemap, verify canonical selection and crawl access, and monitor real search/AI performance where reported. These require ownership/access to the deployed property and are not verified by local tests.

## Reproducible audits

```sh
node --import tsx --test src/core/seo.test.ts
npm run test:enterprise
```

The unit tests verify deployment URL validation, no guessed origins, reciprocal language annotations, structured data matching titles/languages, and sitemap scope. Browser tests in `tests/enterprise-seo.spec.ts` disable JavaScript and inspect both guides at 320, 390, 768 and 1440 px, check document overflow, skip navigation, language switching, static app discovery content, and asset response errors. The enterprise report and screenshots are under `test-results/enterprise/`. Browser conditions do not prove search indexing or subjective visual quality.
