import { expect, test } from '@playwright/test';

for (const viewport of [{ name: 'phone', width: 390, height: 844 }, { name: 'tablet', width: 820, height: 1180 }]) {
  test(`${viewport.name}: public demo controls fit and remain usable`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(process.env.PAGES_BASE_PATH || '/new-2d/');
    await expect(page.getByTestId('runtime-status')).toHaveAttribute('data-state', 'ready');
    await expect(page.getByRole('button', { name: '播放動畫', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '選擇櫻咲', exact: true }).click();
    await expect(page.getByTestId('runtime-status')).toHaveAttribute('data-state', 'ready');
    await page.locator('.object-layers > summary').click();
    const firstLayer = page.locator('.object-layers input[type=checkbox]').first();
    await firstLayer.uncheck();
    await expect(firstLayer).not.toBeChecked();
    await page.getByRole('button', { name: '顯示全部圖層', exact: true }).click();
    await expect(firstLayer).toBeChecked();
    await page.locator('.manual-controls > summary').click();
    await page.getByRole('button', { name: '閉眼', exact: true }).click();
    await expect(page.getByRole('slider', { name: '左眼睜開', exact: true })).toHaveValue('0');
    await page.getByRole('button', { name: '睜眼', exact: true }).click();
    const exposure = page.getByRole('slider', { name: '曝光', exact: true });
    await exposure.focus(); await exposure.press('ArrowRight');
    await expect(exposure).toHaveValue('0.1');
    const overflow = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: innerWidth }));
    expect(overflow.content).toBeLessThanOrEqual(overflow.viewport + 1);
    await expect(page.getByRole('link', { name: '操作手冊', exact: true })).toHaveAttribute('href', /guide\/$/);
    await page.screenshot({ path: testInfo.outputPath(`${viewport.name}-public-demo.png`), fullPage: true });
  });
}
