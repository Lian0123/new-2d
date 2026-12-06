import { expect, test } from '@playwright/test';

// These checks exercise the actual editor. In compact layouts the browser scrolls
// between real panels; no tool is dropped from the document or replaced by a mock.
for (const viewport of [{ name: 'phone', width: 390, height: 844 }, { name: 'small-phone', width: 320, height: 740 }, { name: 'tablet', width: 820, height: 1180 }, { name: 'desktop', width: 1440, height: 1000 }]) {
  test(`${viewport.name}: layers, animation and lighting remain operable`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByLabel('互動角色畫布')).toBeVisible();
    await expect(page.locator('.canvas-loading')).toHaveCount(0, { timeout: 30000 });
    await expect(page.locator('.canvas-error')).toHaveCount(0);
    // Pause the real animation during the layout and control audit.
    const pause = page.getByRole('button', { name: '暫停動畫', exact: true });
    if (await pause.isVisible()) await pause.click();
    if (viewport.width <= 1100) {
      await page.getByRole('link', { name: '圖層與匯入', exact: true }).click();
      await expect(page.locator('#editor-layers')).toBeInViewport();
    }
    const firstLayer = page.locator('.layer-select').first();
    await firstLayer.click();
    await expect(page.locator('.layer-row.selected')).toContainText(await firstLayer.innerText());
    const visibility = page.locator('.layer-row.selected button[aria-label^="隱藏"]').first();
    const name = (await visibility.getAttribute('aria-label'))!.replace('隱藏 ', '');
    await visibility.click();
    await expect(page.getByRole('button', { name: `顯示 ${name}`, exact: true })).toBeVisible();
    await page.getByRole('button', { name: `顯示 ${name}`, exact: true }).click();
    const lock = page.locator('.layer-row.selected .layer-lock');
    await lock.click();
    await expect(page.getByRole('slider', { name: '透明度', exact: true })).toBeDisabled();
    await lock.click();
    await expect(page.getByRole('slider', { name: '透明度', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: '匯入多張圖片', exact: true }).first()).toBeVisible();
    if (viewport.width <= 1100) await page.getByRole('link', { name: '動作與光影', exact: true }).click();
    await page.getByRole('button', { name: '光影', exact: true }).click();
    const exposure = page.getByRole('slider', { name: '曝光', exact: true });
    await exposure.focus();
    await exposure.press('ArrowRight');
    await expect(exposure).toHaveValue('0.01');
    if (viewport.width <= 1100) await page.getByRole('link', { name: '時間軸', exact: true }).click();
    const duration = page.getByRole('spinbutton', { name: '動畫長度' });
    await duration.fill('8');
    await expect(duration).toHaveValue('8');
    await page.getByRole('combobox', { name: '動畫預設' }).selectOption({ index: 1 });
    await expect(page.locator('.track-name')).not.toHaveCount(0);
    const overflow = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: innerWidth }));
    expect(overflow.content).toBeLessThanOrEqual(overflow.viewport + 1);
    await page.locator('#editor-canvas').scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath(`${viewport.name}-editor.png`), fullPage: true });
  });
}

test('keyboard navigation, modal focus and reduced-motion preferences', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('.canvas-loading')).toHaveCount(0, { timeout: 30000 });
  await expect(page.getByRole('button', { name: '播放動畫', exact: true })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: '跳到角色畫布' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#editor-canvas')).toBeFocused();
  // Every compact workspace panel can be reached without a pointer.
  const jump = page.getByRole('link', { name: '圖層與匯入', exact: true });
  await jump.focus(); await jump.press('Enter');
  await expect(page.locator('#editor-layers')).toBeFocused();
  await page.getByRole('button', { name: '匯出網頁', exact: true }).click();
  const modal = page.getByRole('dialog', { name: '匯出網頁', exact: true });
  await expect(modal).toBeVisible();
  const focusedInside = await modal.evaluate(node => node.contains(document.activeElement));
  expect(focusedInside).toBe(true);
  // Escape closes native dialog and restores focus to its opener.
  await page.keyboard.press('Escape');
  await expect(modal).toHaveCount(0);
  await expect(page.getByRole('button', { name: '匯出網頁', exact: true })).toBeFocused();
  const thumb = await page.locator('.canvas-tools button').first().boundingBox();
  expect(thumb!.width).toBeGreaterThanOrEqual(40);
  expect(thumb!.height).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: testInfo.outputPath('keyboard-reduced-motion.png') });
});
