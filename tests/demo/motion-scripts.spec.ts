import { expect, test, type Page } from '@playwright/test';

const demoPath = process.env.PAGES_BASE_PATH || '/new-2d/';

async function exerciseScriptEditor(page: Page, mobile: boolean, screenshot: (name: string) => string) {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(demoPath);
  await expect(page.getByTestId('runtime-status')).toHaveAttribute('data-state', 'ready');
  await page.getByRole('button', { name: '選擇柚月' }).click();
  await expect(page.getByTestId('runtime-status')).toHaveAttribute('data-state', 'ready');
  const canvas = page.getByTestId('character-canvas');
  const pixels = () => canvas.evaluate(element => (element as HTMLCanvasElement).toDataURL());

  await page.getByText('移動與切換部件', { exact: true }).click();
  await page.getByRole('combobox', { name: '選擇部件' }).selectOption('yuzuki-handLeft');
  const original = await pixels();
  await page.getByRole('combobox', { name: '物件素材' }).selectOption('pose');
  await expect.poll(pixels).not.toBe(original);
  const swapped = await pixels();
  await page.getByRole('slider', { name: '部件上下位置' }).fill('50');
  await expect.poll(pixels).not.toBe(swapped);
  await page.getByRole('button', { name: '重設此部件' }).click();
  await expect.poll(pixels).toBe(original);
  await page.getByText('移動與切換部件', { exact: true }).click();

  const create = page.getByRole('button', { name: '新增腳本' });
  if (mobile) await create.tap();
  else { await create.focus(); await page.keyboard.press('Space'); }
  const dialog = page.getByRole('dialog', { name: '編排動作腳本' });
  await expect(dialog.getByRole('textbox', { name: '腳本名稱' })).toBeFocused();
  await dialog.getByRole('textbox', { name: '腳本名稱' }).fill('閱讀與換裝');
  await dialog.getByRole('combobox', { name: '動作', exact: true }).selectOption('保持姿勢');
  await dialog.getByRole('spinbutton', { name: '持續秒數' }).fill('2');
  await dialog.getByRole('combobox', { name: '風力' }).selectOption('0.9');
  await dialog.getByRole('combobox', { name: '加入要控制的物件' }).selectOption('yuzuki-skirt');
  await dialog.getByRole('combobox', { name: '切換素材' }).selectOption('color');
  await dialog.getByRole('combobox', { name: '加入要控制的物件' }).selectOption('yuzuki-handLeft');
  await dialog.getByRole('group', { name: '左手掌（握書）' }).getByRole('spinbutton', { name: '垂直移動（px）' }).fill('-32');
  await dialog.getByRole('button', { name: '新增步驟' }).click();
  await dialog.getByRole('combobox', { name: '動作', exact: true }).selectOption('點頭回應');
  await dialog.getByRole('button', { name: '提前' }).click();
  await expect(dialog.getByRole('button', { name: '1. 點頭回應' })).toHaveAttribute('aria-pressed', 'true');
  expect(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  const save = dialog.getByRole('button', { name: '儲存並播放' });
  await save.scrollIntoViewIfNeeded();
  await page.screenshot({ path: screenshot('script-editor.png') });
  if (mobile) await save.tap();
  else await save.click();
  await expect(dialog).toHaveCount(0);
  const selection = page.getByRole('combobox', { name: '動作腳本' });
  await expect(selection.locator('option:checked')).toHaveText('閱讀與換裝');
  await expect(page.getByRole('slider', { name: '播放時間' })).toHaveAttribute('max', '5');
  await page.getByRole('button', { name: '點頭回應 3 秒' }).click();
  const before = await pixels();
  await page.getByRole('slider', { name: '播放時間' }).fill('4');
  await expect(page.getByRole('button', { name: '保持姿勢 2 秒' })).toHaveAttribute('aria-current', 'step');
  await expect.poll(pixels).not.toBe(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: screenshot('script-playback.png'), fullPage: true });
  await page.reload();
  await expect(page.getByTestId('runtime-status')).toHaveAttribute('data-state', 'ready');
  await page.getByRole('button', { name: '選擇柚月' }).click();
  await expect(page.getByTestId('runtime-status')).toHaveAttribute('data-state', 'ready');
  await selection.selectOption({ label: '閱讀與換裝' });
  await page.getByRole('button', { name: '編輯腳本' }).click();
  await expect(dialog.getByRole('textbox', { name: '腳本名稱' })).toHaveValue('閱讀與換裝');
  await dialog.getByRole('button', { name: '關閉腳本編輯' }).click();
  expect(errors).toEqual([]);
}

test.describe('PC keyboard and mouse', () => {
  test.use({ reducedMotion: 'reduce' });
  test('users can switch artwork, edit multiple objects and save a script', async ({ page }, testInfo) => {
    await exerciseScriptEditor(page, false, name => testInfo.outputPath(name));
  });
});

test.describe('small touch screen', () => {
  test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 2, viewport: { width: 320, height: 640 }, reducedMotion: 'reduce' });
  test('users can switch artwork, edit multiple objects and save a script', async ({ page }, testInfo) => {
    await exerciseScriptEditor(page, true, name => testInfo.outputPath(name));
  });
});
