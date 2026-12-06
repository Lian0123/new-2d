import { test, expect } from '@playwright/test';

for (const [path, language] of [['guide/', 'zh-Hant'], ['guide/en/', 'en']]) {
  test(`static ${language} guide is readable without JavaScript, responsive and keyboard navigable`, async ({ browser, baseURL }, testInfo) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await context.newPage();
    const failures: string[] = [];
    page.on('response', response => { if (response.status() >= 400) failures.push(response.url()); });
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('main')).toContainText(language === 'en' ? '20 files per batch' : '20 張');
    await expect(page.locator('#import')).toContainText(language === 'en' ? 'Shared canvas' : '共用畫布');
    expect(await page.locator('main script:not([type="application/ld+json"])').count()).toBe(0);
    const structured = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText());
    expect(structured['@type']).toBe('TechArticle');
    expect(structured.inLanguage).toBe(language);
    expect(await page.title()).toBe(structured.headline);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(page.locator('h1')).toBeVisible();
      // Element measurements remain available with JS execution disabled in the page.
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`guide-${language}-${width}.png`), fullPage: true });
    }
    await page.goto(path);
    await page.keyboard.press('Tab');
    await expect(page.locator('.skip')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
    await page.locator('.topnav a[hreflang]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', language === 'en' ? 'zh-Hant' : 'en');
    expect(failures).toEqual([]);
    await context.close();
  });
}

test('editor has static discovery content and linked guides before JavaScript starts', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('Mio Studio');
  await expect(page.locator('a[href="./guide/"]')).toBeVisible();
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Mio Studio/);
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'website');
  const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText());
  expect(schema['@type']).toBe('SoftwareApplication');
  expect(schema.name).toBe('Mio Studio');
  await page.locator('a[href="./guide/"]').click();
  await expect(page.locator('#import')).toBeVisible();
  await context.close();
});
