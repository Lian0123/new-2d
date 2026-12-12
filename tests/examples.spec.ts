import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

test('pose gallery loads independent layers, enables animation, saves and restores', async ({page}, testInfo) => {
  test.setTimeout(120000);
  const errors:string[]=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/'); await expect(page.locator('.canvas-loading')).toBeHidden();
  await page.getByRole('button',{name:'角色範例',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'角色範例',exact:true})).toBeVisible();
  await expect(page.locator('.example-card')).toHaveCount(5);
  await page.screenshot({path:testInfo.outputPath('gallery-desktop.png')});
  for(const [id,name,pose] of [['sakura','櫻咲','側身比耶'],['aoi','蒼月','叉腰站姿'],['yuzuki','柚月','坐姿閱讀'],['rin','凜音','抬腿敬禮']]) {
    if(id!=='sakura') await page.getByRole('button',{name:'角色範例',exact:true}).click();
    await page.getByRole('button',{name:`載入${name} · ${pose}`,exact:true}).click();
    await expect(page.locator('.canvas-loading')).toBeHidden();
    await expect(page.locator('.character-card')).toContainText(name);
    expect(await page.locator('.layer-row').count()).toBeGreaterThanOrEqual(8);
    await expect(page.getByRole('button',{name:'網格綁定',exact:true})).toBeEnabled();
    await expect(page.getByRole('button',{name:'眨眼',exact:true})).toBeVisible();
    await expect(page.locator('.part-preview')).toContainText('獨立 PNG 部件');
    await page.screenshot({path:testInfo.outputPath(`${id}-studio.png`)});
    const downloadEvent=page.waitForEvent('download');
    await page.getByRole('button',{name:'儲存專案',exact:true}).click();
    const download=await downloadEvent;
    const project=JSON.parse(await readFile((await download.path())!,'utf8'));
    expect(project.renderMode).toBe('pose');
    expect(project.layers.length).toBeGreaterThanOrEqual(8);
    expect(project.layers.every((layer: { src?: string; posePart?: string; feature?: string }) => (layer.posePart || layer.feature) && layer.src?.startsWith('data:image/png'))).toBe(true);
    expect(project.faceRig.version).toBe(1);
    expect(project.poseRig.limits.headTilt).toBeLessThanOrEqual(6);
    expect(project.assets.neutral).toMatch(/^data:image\/png/);
    await download.saveAs(testInfo.outputPath(`${id}.mio.json`));
  }
  await page.getByRole('spinbutton',{name:'圖層 X 位置',exact:true}).fill('10');
  await expect(page.locator('.saved-label')).toContainText('已自動儲存');
  await page.reload(); await expect(page.locator('.canvas-loading')).toBeHidden();
  await expect(page.locator('.character-card')).toContainText('凜音');
  await expect(page.getByRole('spinbutton',{name:'圖層 X 位置',exact:true})).toHaveValue('10');
  const pngEvent=page.waitForEvent('download'); await page.getByTitle('下載透明 PNG').click();
  const png=await pngEvent; const meta=await sharp(await readFile((await png.path())!)).metadata();
  expect(meta.hasAlpha).toBe(true);
  await page.getByRole('button',{name:'角色範例',exact:true}).click();
  await page.getByRole('button',{name:'載入花音 · 正面 · 分層動畫',exact:true}).click();
  await expect(page.locator('.canvas-loading')).toBeHidden();
  await expect(page.locator('.layer-row')).toHaveCount(17);
  await expect(page.getByRole('button',{name:'揮手',exact:true})).toBeVisible();
  expect(errors).toEqual([]);
});

test('mobile gallery stays within viewport and opens the seated character', async ({page}, testInfo)=>{
  await page.setViewportSize({width:390,height:844}); await page.goto('/');
  await page.getByRole('button',{name:'角色範例',exact:true}).click();
  await page.screenshot({path:testInfo.outputPath('gallery-mobile.png')});
  const bounds=await page.getByRole('dialog',{name:'角色範例',exact:true}).boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0); expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(390);
  await page.getByRole('button',{name:'載入柚月 · 坐姿閱讀',exact:true}).click();
  await expect(page.locator('.canvas-loading')).toBeHidden();
  await page.getByRole('button',{name:'參數',exact:true}).click();
  await expect(page.getByRole('slider',{name:'左眼睜開',exact:true})).toBeVisible();
});
