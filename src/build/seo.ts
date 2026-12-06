import type { Plugin } from 'vite';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export interface SeoOptions { base: string; siteUrl?: string; demo: boolean }

const description = 'Mio Studio 是瀏覽器中的 2D 角色編輯器與動作控制器，提供多張圖片匯入、物件圖層、關鍵影格與可攜網頁匯出。';
const guidePages = [
  { path: 'guide/', file: 'guide/index.html', language: 'zh-Hant', title: 'Mio Studio 操作手冊 · 多張圖片匯入與動畫編輯', description: '從安裝、批次匯入透明圖片、圖層排序、動作控制到網頁匯出，逐步操作 Mio Studio，並檢查手機與桌面上的成果。' },
  { path: 'guide/en/', file: 'guide/en/index.html', language: 'en', title: 'Mio Studio User Guide · Image Import and Animation', description: 'Install Mio Studio, import multiple images, arrange object layers, control motion, and export a portable character player. Includes troubleshooting and quality checks.' },
];
const escapeHtml = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const json = (value: unknown) => JSON.stringify(value).replaceAll('<', '\\u003c');

/** PUBLIC_SITE_URL is the complete deployment root, including a repository base path. */
export function normalizeSiteUrl(siteUrl: string | undefined, base: string): string | undefined {
  if (!siteUrl?.trim()) return undefined;
  const url = new URL(siteUrl);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error('PUBLIC_SITE_URL must be an absolute HTTP(S) deployment URL without credentials, query or fragment.');
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  if (url.pathname !== base) throw new Error(`PUBLIC_SITE_URL path (${url.pathname}) must match Vite base (${base}).`);
  return url.href;
}

export function seoHead(options: SeoOptions, guide?: typeof guidePages[number]): string {
  const site = normalizeSiteUrl(options.siteUrl, options.base);
  const path = guide?.path ?? '';
  const title = guide?.title ?? (options.demo ? 'Mio Studio · 2D 角色互動 Demo' : 'Mio Studio · 2D 角色編輯器與動作控制器');
  const summary = guide?.description ?? (options.demo ? 'Mio Studio 互動 Demo 提供五位分層角色、11 種動畫、表情與動作控制、光影調整及透明 PNG 下載。完整本機工作台另提供圖片匯入與網頁匯出。' : description);
  const canonical = site && new URL(path, site).href;
  const structured = guide ? {
    '@context': 'https://schema.org', '@type': 'TechArticle', headline: title, description: summary, inLanguage: guide.language,
    dateModified: '2026-10-22', ...(canonical ? { url: canonical } : {}),
    about: { '@type': 'SoftwareApplication', name: 'Mio Studio', applicationCategory: 'MultimediaApplication', operatingSystem: 'Web browser' },
  } : {
    '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Mio Studio', description: summary,
    applicationCategory: 'MultimediaApplication', operatingSystem: 'Web browser', inLanguage: 'zh-Hant',
    featureList: options.demo ? ['五位範例角色', '11 種動畫', '表情與動作控制', '光影調整', '透明 PNG 下載'] : ['多張圖片匯入', '物件圖層編輯', '關鍵影格動畫', '動作控制', '可攜網頁匯出'], ...(canonical ? { url: canonical } : {}),
  };
  const alternates = guide && site ? guidePages.map(page => `<link rel="alternate" hreflang="${page.language}" href="${escapeHtml(new URL(page.path, site).href)}" />`).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${escapeHtml(new URL('guide/', site).href)}" />` : '';
  return `<meta name="robots" content="index,follow,max-image-preview:large" />
<meta property="og:type" content="${guide ? 'article' : 'website'}" />
<meta property="og:site_name" content="Mio Studio" />
<meta property="og:title" content="${escapeHtml(title)}" />
<meta property="og:description" content="${escapeHtml(summary)}" />
<meta property="og:locale" content="${guide?.language === 'en' ? 'en_US' : 'zh_TW'}" />
<meta name="twitter:card" content="summary" />
${canonical ? `<link rel="canonical" href="${escapeHtml(canonical)}" />\n<meta property="og:url" content="${escapeHtml(canonical)}" />` : ''}
${alternates}
<script type="application/ld+json">${json(structured)}</script>`;
}

export function sitemapXml(options: SeoOptions): string | undefined {
  const site = normalizeSiteUrl(options.siteUrl, options.base);
  if (!site) return undefined;
  const urls = ['', ...guidePages.map(page => page.path)].map(path => `<url><loc>${escapeHtml(new URL(path, site).href)}</loc></url>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`;
}

/** Public HTML remains usable without JavaScript; only deployment metadata is substituted. */
export function transformGuide(html: string, options: SeoOptions, file: string): string {
  const guide = guidePages.find(page => page.file === file);
  if (!guide) return html;
  return html.replace('<!-- mio:seo -->', seoHead(options, guide));
}

export function publicDocsSeo(options: SeoOptions): Plugin {
  const siteUrl = normalizeSiteUrl(options.siteUrl, options.base);
  const normalized = { ...options, siteUrl };
  let outDir = '';
  let publicDir = '';
  let isBuild = false;
  return {
    name: 'mio-public-docs-seo',
    configResolved(config) { outDir = resolve(config.root, config.build.outDir); publicDir = config.publicDir; isBuild = config.command === 'build'; },
    transformIndexHtml(html) { return html.replace('<!-- mio:seo -->', seoHead(normalized)); },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const pathname = (request.url ?? '').split('?')[0];
        const path = pathname.startsWith(options.base) ? pathname.slice(options.base.length) : pathname.replace(/^\//, '');
        const guide = guidePages.find(page => path === page.path || path === page.file || path === page.path.slice(0, -1));
        if (!guide) return next();
        if (path === guide.path.slice(0, -1)) {
          response.statusCode = 301; response.setHeader('Location', `${options.base}${guide.path}`); response.end(); return;
        }
        try {
          const html = await readFile(resolve(publicDir, guide.file), 'utf8');
          response.statusCode = 200; response.setHeader('Content-Type', 'text/html; charset=utf-8');
          response.end(transformGuide(html, normalized, guide.file));
        } catch (error) { next(error); }
      });
    },
    generateBundle() {
      const sitemap = sitemapXml(normalized);
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n${siteUrl ? `Sitemap: ${new URL('sitemap.xml', siteUrl).href}\n` : '# Set PUBLIC_SITE_URL when building a public deployment to include the sitemap URL.\n'}` });
      if (sitemap) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap });
      this.emitFile({ type: 'asset', fileName: 'seo-status.json', source: JSON.stringify({ canonicalConfigured: Boolean(siteUrl), base: options.base, siteUrl: siteUrl ?? null, publicPages: ['', ...guidePages.map(page => page.path)], note: 'Technical discovery readiness does not guarantee indexing, search rankings or AI citations.' }, null, 2) });
    },
    async closeBundle() {
      if (!isBuild) return;
      await Promise.all(guidePages.map(async guide => {
        const html = await readFile(resolve(publicDir, guide.file), 'utf8');
        await writeFile(resolve(outDir, guide.file), transformGuide(html, normalized, guide.file));
      }));
    },
  };
}
