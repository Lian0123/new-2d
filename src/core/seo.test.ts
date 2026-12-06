import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { normalizeSiteUrl, seoHead, sitemapXml, transformGuide } from '../build/seo';

const pagesOptions = { base: '/new-2d/', siteUrl: 'https://example.org/new-2d/', demo: true };

test('public metadata uses the configured deployment URL, never a guessed origin', () => {
  const head = seoHead(pagesOptions);
  assert.match(head, /rel="canonical" href="https:\/\/example.org\/new-2d\/"/);
  assert.match(head, /property="og:url" content="https:\/\/example.org\/new-2d\/"/);
  assert.doesNotMatch(seoHead({ base: '/', demo: false }), /rel="canonical"|property="og:url"/);
  assert.equal(sitemapXml({ base: '/', demo: false }), undefined);
  assert.equal(normalizeSiteUrl('https://example.org/new-2d', '/new-2d/'), pagesOptions.siteUrl);
  for (const url of ['https://example.org/', 'javascript:alert(1)', 'https://user:secret@example.org/new-2d/', 'https://example.org/new-2d/?x=1', 'https://example.org/new-2d/#test']) {
    assert.throws(() => normalizeSiteUrl(url, '/new-2d/'), { name: 'Error' }, url);
  }
});

test('translated guides have reciprocal language annotations, matching structured data, and distinct self canonicals', async () => {
  for (const [file, lang, path] of [['guide/index.html', 'zh-Hant', 'guide/'], ['guide/en/index.html', 'en', 'guide/en/']]) {
    const html = transformGuide(await readFile(`public/${file}`, 'utf8'), pagesOptions, file);
    assert.match(html, new RegExp(`<html lang="${lang}">`));
    assert.match(html, new RegExp(`rel="canonical" href="https://example.org/new-2d/${path}"`));
    assert.match(html, /hreflang="zh-Hant" href="https:\/\/example.org\/new-2d\/guide\/"/);
    assert.match(html, /hreflang="en" href="https:\/\/example.org\/new-2d\/guide\/en\/"/);
    const structured = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)![1]);
    assert.equal(structured['@type'], 'TechArticle');
    assert.equal(structured.inLanguage, lang);
    assert.equal(structured.url, `https://example.org/new-2d/${path}`);
    assert.ok(html.includes(`<title>${structured.headline}</title>`));
    assert.equal((html.match(/<h1>/g) ?? []).length, 1);
    assert.doesNotMatch(html, /<!-- mio:seo -->|aggregateRating|ratingValue/);
    for (const id of ['prepare', 'import', 'layers', 'motion', 'export', 'quality']) assert.match(html, new RegExp(`id="${id}"`));
  }
});

test('sitemap contains only public pages and preserves custom deployment paths', () => {
  const xml = sitemapXml(pagesOptions)!;
  assert.equal((xml.match(/<loc>/g) ?? []).length, 3);
  for (const path of ['', 'guide/', 'guide/en/']) assert.ok(xml.includes(`<loc>https://example.org/new-2d/${path}</loc>`));
  assert.doesNotMatch(xml, /api|localhost|127\.0\.0\.1/);
  assert.ok(sitemapXml({ base: '/', siteUrl: 'https://studio.example.org/', demo: false })!.includes('<loc>https://studio.example.org/guide/en/</loc>'));
});
