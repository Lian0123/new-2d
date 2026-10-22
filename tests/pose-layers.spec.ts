import { expect, test } from '@playwright/test';

test('pose object transforms, opacity, restoration and changed canvas dimensions render correctly', async ({ page }) => {
  test.setTimeout(120000);
  await page.route('**/src/main.tsx', route => route.fulfill({ body: '', contentType: 'application/javascript' }));
  await page.goto('/');
  const results = await page.evaluate(async () => {
    const { CharacterPlayer } = await import('/src/core/player.ts' as string);
    const { createExampleProject } = await import('/src/core/examples.ts' as string);
    document.body.innerHTML = '<canvas style="width:600px;height:600px"></canvas>';
    const result = [];
    for (const id of ['sakura', 'aoi', 'yuzuki', 'rin']) {
      const project = createExampleProject(id);
      Object.assign(project.parameters, { angleX: 0, angleY: 0, angleZ: 0, mouthSmile: 0, breath: 0, windStrength: 0 });
      project.settings = { autoBlink: false, idleMotion: false, pointerTracking: false };
      const player = new CharacterPlayer(document.querySelector('canvas'), project);
      player.setOptions({ playing: false, autoBlink: false, idleMotion: false, pointerTracking: false, background: 'transparent' });
      await player.load(); player.seek(0);
      const capture = async () => {
        const blob = await player.capture(), bitmap = await createImageBitmap(blob);
        const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
        const ctx = canvas.getContext('2d')!; ctx.drawImage(bitmap, 0, 0); bitmap.close();
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let alpha = 0, x = 0;
        for (let pixel = 0; pixel < data.length / 4; pixel++) { const a = data[pixel * 4 + 3]; alpha += a; x += (pixel % canvas.width) * a; }
        return { alpha, centerX: x / alpha, url: canvas.toDataURL() };
      };
      const full = await capture();
      project.layers.forEach((layer: any) => { layer.visible = layer.posePart === 'head'; });
      player.setProject(project); const head = project.layers.find((layer: any) => layer.posePart === 'head');
      const isolated = await capture();
      head.opacity = .5; player.setProject(project); const half = await capture();
      head.opacity = 1; head.scale = .8; player.setProject(project); const scaled = await capture();
      head.scale = 1; head.rotation = 5; player.setProject(project); const rotated = await capture();
      head.rotation = 0; head.x = 25; player.setProject(project); const moved = await capture();
      project.canvas = { width: 2508, height: 2508 }; player.setProject(project); const resized = await capture();
      project.canvas = { width: 1254, height: 1254 }; head.x = 0;
      project.layers.forEach((layer: any) => { layer.visible = true; }); player.setProject(project);
      const restored = await capture(); player.dispose();
      result.push({ id, fullAlpha: full.alpha, isolatedAlpha: isolated.alpha, opacityRatio: half.alpha / isolated.alpha, scaleRatio: scaled.alpha / isolated.alpha, rotationChanged: rotated.url !== isolated.url, rotationAreaRatio: rotated.alpha / isolated.alpha, move: moved.centerX - isolated.centerX, canvasMove: resized.centerX / 2 - isolated.centerX, restored: restored.url === full.url });
    }
    return result;
  });
  for (const result of results) {
    expect(result.isolatedAlpha, result.id).toBeLessThan(result.fullAlpha);
    expect(result.opacityRatio, result.id).toBeCloseTo(.5, 2);
    expect(result.scaleRatio, result.id).toBeCloseTo(.64, 2);
    expect(result.rotationChanged, result.id).toBe(true);
    expect(result.rotationAreaRatio, result.id).toBeCloseTo(1, 2);
    expect(result.move, result.id).toBeCloseTo(23.5, 0);
    expect(result.canvasMove, result.id).toBeCloseTo(11.75, 0);
    expect(result.restored, result.id).toBe(true);
  }
});
