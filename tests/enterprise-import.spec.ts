import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';

test('reviewing mixed image files is atomic, orderable, recoverable and mobile accessible', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('.canvas-loading')).toBeHidden();
  const originalCount = await page.locator('.layer-row').count();
  await page.getByLabel('選擇圖片素材', { exact: true }).setInputFiles({ name: 'all-invalid.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') });
  await expect(page.getByRole('button', { name: '加入 1 個圖層' })).toBeDisabled();
  await expect(page.locator('.layer-row')).toHaveCount(originalCount);
  await page.getByRole('button', { name: '取消圖片匯入' }).click();
  const png = await sharp({ create: { width: 100, height: 60, channels: 4, background: 'red' } }).png().toBuffer();
  const jpeg = await sharp({ create: { width: 50, height: 80, channels: 3, background: 'blue' } }).jpeg().toBuffer();
  const webp = await sharp({ create: { width: 70, height: 40, channels: 4, background: 'green' } }).webp().toBuffer();
  await page.getByLabel('選擇圖片素材', { exact: true }).setInputFiles([
    { name: 'back.png', mimeType: 'image/png', buffer: png },
    { name: 'middle.jpg', mimeType: 'image/jpeg', buffer: jpeg },
    { name: 'front.webp', mimeType: 'image/webp', buffer: webp },
    { name: 'unsafe.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>') },
  ]);
  const dialog = page.getByRole('dialog', { name: '圖片匯入檢查' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(/不支援 SVG/)).toBeVisible();
  await expect(dialog.getByRole('button', { name: '加入 4 個圖層' })).toBeDisabled();
  await expect(page.locator('.layer-row')).toHaveCount(originalCount);
  await dialog.getByRole('button', { name: '移除 unsafe.svg' }).click();
  await dialog.getByLabel('共用畫布（保持對位）', { exact: false }).check();
  await expect(dialog.getByRole('button', { name: '加入 3 個圖層' })).toBeDisabled();
  await expect(dialog.getByText('尺寸不同：需要 1254 × 1254')).toHaveCount(3);
  await dialog.getByLabel('原始尺寸置中', { exact: false }).check();
  await dialog.getByRole('button', { name: '將 front.webp 往後一層' }).click();
  await expect(dialog.locator('.import-file-info strong')).toHaveText(['back.png', 'front.webp', 'middle.jpg']);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('bulk-import-mobile-review.png'), fullPage: true });
  await dialog.getByRole('button', { name: '加入 3 個圖層' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('.layer-row')).toHaveCount(originalCount + 3);
  await page.getByRole('button', { name: '復原', exact: true }).click();
  await expect(page.locator('.layer-row')).toHaveCount(originalCount);
  await page.getByRole('button', { name: '重做', exact: true }).click();
  await expect(page.locator('.layer-row')).toHaveCount(originalCount + 3);
  await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('mio-studio-project-v1') || '{}').layers?.slice(-3).map((layer: { name: string }) => layer.name))).toEqual(['back', 'front', 'middle']);
  const source = await page.evaluate(() => JSON.parse(localStorage.getItem('mio-studio-project-v1')!).layers.at(-1).src as string);
  const decoded = sharp(Buffer.from(source.split(',')[1], 'base64'));
  expect(await decoded.metadata()).toMatchObject({ width: 1254, height: 1254, hasAlpha: true });
  const { data, info } = await decoded.raw().toBuffer({ resolveWithObject: true });
  let minX = info.width, maxX = -1, minY = info.height, maxY = -1;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 127) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  expect(maxX - minX + 1).toBe(50); expect(maxY - minY + 1).toBe(80);
  expect((minX + maxX) / 2).toBeCloseTo(626.5); expect((minY + maxY) / 2).toBeCloseTo(626.5);
  await page.reload();
  await expect(page.locator('.canvas-loading')).toBeHidden();
  await expect(page.locator('.layer-row')).toHaveCount(originalCount + 3);
  await page.setViewportSize({ width: 1440, height: 1000 });
  const jsonDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: '儲存專案', exact: true }).click();
  const portable = JSON.parse(await readFile((await (await jsonDownload).path())!, 'utf8'));
  expect(portable.layers.slice(-3).map((layer: { name: string }) => layer.name)).toEqual(['back', 'front', 'middle']);
  for (const layer of portable.layers.slice(-3)) expect(layer.src).toMatch(/^data:image\/png;base64,/);
  const pngDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'PNG', exact: true }).click();
  expect(await sharp(await readFile((await (await pngDownload).path())!)).metadata()).toMatchObject({ width: 1254, height: 1254, hasAlpha: true });
  expect(errors).toEqual([]);
});

test('normalization and custom image coordinates match in Hana and pose renderers on a resized project canvas', async ({ page }) => {
  test.setTimeout(90000);
  // A static fixture has no Vite HMR client; dependency optimization cannot
  // navigate away while an isolated renderer is capturing its pixels.
  await page.route('**/__enterprise_fixture', route => route.fulfill({ body: '<!doctype html><html><head></head><body></body></html>', contentType: 'text/html' }));
  await page.goto('/__enterprise_fixture');
  const results = await page.evaluate(async () => {
    const { CharacterPlayer } = await import('/src/core/player.ts' as string);
    const { createExampleProject } = await import('/src/core/examples.ts' as string);
    const { normalizeImportImages, appendImportedLayers } = await import('/src/core/image-import.ts' as string);
    document.body.innerHTML = '<canvas style="width:600px;height:600px"></canvas>';
    const canvas = document.createElement('canvas'); canvas.width = 100; canvas.height = 80;
    const context = canvas.getContext('2d')!; context.fillStyle = '#ff0000'; context.fillRect(0, 0, 100, 80);
    const results = [];
    for (const id of ['hana', 'sakura']) {
      const project = createExampleProject(id); project.canvas = { width: 2508, height: 2508 };
      Object.assign(project.parameters, { angleX: 0, angleY: 0, angleZ: 0, mouthSmile: 0, breath: 0, windStrength: 0 });
      project.settings = { autoBlink: false, idleMotion: false, pointerTracking: false };
      project.layers.forEach((layer: { visible: boolean }) => { layer.visible = false; });
      const assets = await normalizeImportImages([{ id: 'imported', name: 'red.png', size: 100, width: 100, height: 80, data: canvas.toDataURL() }], project.canvas, 'native');
      const layered = appendImportedLayers(project, assets); layered.layers.at(-1).x = 100;
      const player = new CharacterPlayer(document.querySelector('canvas'), layered);
      player.setOptions({ playing: false, autoBlink: false, idleMotion: false, background: 'transparent' });
      await player.load(); player.seek(0);
      const blob = await player.capture(); const bitmap = await createImageBitmap(blob);
      const output = document.createElement('canvas'); output.width = bitmap.width; output.height = bitmap.height;
      const out = output.getContext('2d')!; out.drawImage(bitmap, 0, 0); bitmap.close();
      const pixels = out.getImageData(0, 0, output.width, output.height).data;
      let minX = output.width, maxX = -1, minY = output.height, maxY = -1;
      for (let at = 0; at < pixels.length; at += 4) if (pixels[at + 3] > 127) { const x = (at / 4) % output.width, y = Math.floor(at / 4 / output.width); minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
      results.push({ id, width: maxX - minX + 1, height: maxY - minY + 1, centerX: (minX + maxX) / 2, centerY: (minY + maxY) / 2 }); player.dispose();
    }
    return results;
  });
  for (const result of results) { expect(result.width, result.id).toBeGreaterThan(70); expect(result.width, result.id).toBeLessThanOrEqual(100); expect(result.height, result.id).toBeGreaterThan(50); expect(result.height, result.id).toBeLessThanOrEqual(80); expect(result.centerX, result.id).toBeGreaterThan(1320); expect(result.centerX, result.id).toBeLessThan(1360); }
});
