import { test, expect } from '@playwright/test';

const demoPath = process.env.PAGES_BASE_PATH || '/new-2d/';

for (const [id, name] of [['sakura', '櫻咲'], ['aoi', '蒼月'], ['yuzuki', '柚月'], ['rin', '凜音']]) {
  test(`${name}: object controls independently remove real artwork and restore it`, async ({ page }, testInfo) => {
    const failures: string[] = [];
    page.on('pageerror', error => failures.push(error.message));
    page.on('response', response => { if (response.status() >= 400) failures.push(response.url()); });
    await page.goto(demoPath);
    await page.getByRole('button', { name: `選擇${name}`, exact: true }).click();
    await expect(page.getByTestId('runtime-status')).toHaveAttribute('data-state', 'ready');
    await page.getByRole('button', { name: '暫停動畫', exact: true }).click();
    await page.locator('.object-layers summary').click();
    const controls = page.getByRole('group', { name: '物件圖層顯示', exact: true }).getByRole('checkbox');
    expect(await controls.count()).toBeGreaterThanOrEqual(8);
    const canvas = page.getByTestId('character-canvas');
    const pixels = () => canvas.evaluate(element => {
      const c = element as HTMLCanvasElement;
      const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let alpha = 0;
      for (let i = 3; i < data.length; i += 4) alpha += data[i];
      return alpha;
    });
    await page.getByRole('slider', { name: '播放時間', exact: true }).fill('0');
    const full = await pixels();
    expect(full).toBeGreaterThan(100_000);
    for (let index = 0; index < await controls.count(); index++) {
      await controls.nth(index).uncheck();
      await expect.poll(pixels).toBeLessThan(full - 500);
      await controls.nth(index).check();
      await expect.poll(pixels).toBe(full);
    }
    for (const control of await controls.all()) await control.uncheck();
    await expect.poll(pixels).toBe(0);
    await page.getByRole('button', { name: '顯示全部圖層', exact: true }).click();
    await expect.poll(pixels).toBe(full);
    await canvas.screenshot({ path: testInfo.outputPath(`${id}-objects-restored.png`) });
    expect(failures).toEqual([]);
  });
}

test('a missing pose object is reported and can be retried', async ({ page }) => {
  await page.goto(demoPath);
  await expect(page.getByTestId('runtime-status')).toHaveAttribute('data-state', 'ready');
  await page.route('**/examples/parts/sakura/head.png', route => route.abort());
  await page.getByRole('button', { name: '選擇櫻咲', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('角色載入失敗');
  await expect(page.getByRole('button', { name: '下載透明 PNG', exact: true })).toBeDisabled();
  await page.unroute('**/examples/parts/sakura/head.png');
  await page.getByRole('button', { name: '重新載入', exact: true }).click();
  await expect(page.getByTestId('runtime-status')).toHaveAttribute('data-state', 'ready');
  await expect(page.getByRole('button', { name: '下載透明 PNG', exact: true })).toBeEnabled();
});
