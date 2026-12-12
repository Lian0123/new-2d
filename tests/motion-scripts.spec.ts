import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('each outfit changes shape with wind on an isolated garment layer', async ({ page }) => {
  await page.route('**/src/main.tsx', route => route.fulfill({ body: '', contentType: 'application/javascript' }));
  await page.goto('/');
  const results = await page.evaluate(async () => {
    const { CharacterPlayer } = await import('/src/core/player.ts' as string);
    const { characterExamples, createExampleProject } = await import('/src/core/examples.ts' as string);
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'width:460px;height:460px';
    document.body.append(canvas);
    const results: Record<string, { pixels: number; changed: boolean; still: boolean }> = {};
    const pixels = () => {
      const pixels = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0, alpha = 0;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i]) count++;
        alpha = (Math.imul(alpha, 31) + pixels[i]) | 0;
      }
      return { count, alpha };
    };
    for (const { id } of characterExamples) {
      const project = createExampleProject(id);
      for (const layer of project.layers) layer.visible = layer.part === 'skirt' || layer.posePart === 'skirt';
      const player = new CharacterPlayer(canvas, project);
      player.setOptions({ playing: false, idleMotion: false, autoBlink: false, pointerTracking: false, background: 'transparent',
        parameters: { windStrength: 0, windDirection: 1, breath: 0 } });
      await player.load();
      player.seek(0);
      const calm = pixels();
      player.seek(2);
      const calmLater = pixels();
      player.setOptions({ parameters: { windStrength: 1 } });
      player.seek(2);
      const windy = pixels();
      player.seek(3);
      results[id] = { pixels: calm.count, changed: windy.alpha !== calm.alpha && windy.alpha !== pixels().alpha, still: calm.alpha === calmLater.alpha };
      player.dispose();
    }
    return results;
  });
  expect(Object.keys(results)).toHaveLength(5);
  for (const [id, result] of Object.entries(results)) {
    expect(result.pixels, id).toBeGreaterThan(1000);
    expect(result.changed, id).toBe(true);
    expect(result.still, id).toBe(true);
  }
});

test('studio keeps uploaded alternate artwork and script cues in a portable project', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByText('正在準備角色素材…')).toHaveCount(0);
  await page.getByRole('button', { name: '左腿（畫面內）', exact: true }).click();
  const picker = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: '加入備用 PNG' }).click();
  await (await picker).setFiles('public/assets/characters/objects/hana/legLeft.png');
  await expect(page.getByRole('combobox', { name: '物件素材' }).locator('option:checked')).toHaveText('legLeft');

  await page.getByRole('button', { name: '新增腳本' }).click();
  const dialog = page.getByRole('dialog', { name: '編排動作腳本' });
  await dialog.getByRole('textbox', { name: '腳本名稱' }).fill('腿部換件測試');
  await dialog.getByRole('combobox', { name: '加入要控制的物件' }).selectOption('legLeft');
  await dialog.getByRole('combobox', { name: '切換素材' }).selectOption({ label: 'legLeft' });
  await dialog.getByRole('button', { name: '儲存並播放' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '儲存專案' }).click();
  const portable = JSON.parse(await readFile((await (await download).path())!, 'utf8'));
  const script = portable.motionScripts[0];
  const layer = portable.layers.find((row: { id: string }) => row.id === 'legLeft');
  expect(portable.activeMotionScriptId).toBe(script.id);
  expect(script.steps[0].objects[0]).toEqual({ layerId: 'legLeft', variant: layer.variant });
  expect(layer.variants.find((row: { id: string }) => row.id === layer.variant).src).toMatch(/^data:image\/png;base64,/);

  await page.locator('input[accept=".json,.mio"]').setInputFiles({ name: 'portable.mio.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(portable)) });
  await expect(page.getByRole('combobox', { name: '動作腳本' }).locator('option:checked')).toHaveText('腿部換件測試');
});
