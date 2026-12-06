import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import { appendImportedLayers, imageImportLimits, imagePlacementRect, inspectRaster, validateImportBatch, type ImportImage } from './image-import';
import { createDefaultProject, validateProject } from './model';

test('raster validation reads PNG, JPEG and each WebP encoding from real image bytes', async () => {
  for (const format of ['png', 'jpeg', 'webp'] as const) {
    const image = sharp({ create: { width: 27, height: 19, channels: 4, background: '#aabbcc' } });
    const bytes = await image.toFormat(format).toBuffer();
    assert.deepEqual(inspectRaster(bytes), { type: `image/${format}`, width: 27, height: 19 });
  }
  const lossless = await sharp({ create: { width: 312, height: 208, channels: 4, background: '#aabbcc00' } }).webp({ lossless: true }).toBuffer();
  assert.deepEqual(inspectRaster(lossless), { type: 'image/webp', width: 312, height: 208 });
});

test('raster validation refuses SVG, corrupt headers and dimensions before browser decoding', async () => {
  assert.throws(() => inspectRaster(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), /僅接受/);
  const png = await sharp({ create: { width: 10, height: 10, channels: 4, background: 'red' } }).png().toBuffer();
  const bomb = Buffer.from(png); bomb.writeUInt32BE(100_000, 16);
  assert.throws(() => inspectRaster(bomb), /4096/);
  assert.throws(() => inspectRaster(png.subarray(0, 23)), /僅接受/);
  const corrupt = Buffer.from(png); corrupt[7] = 0;
  assert.throws(() => inspectRaster(corrupt), /僅接受/);
  assert.throws(() => inspectRaster(Uint8Array.from([0xff, 0xd8, 0xff, 0xc0, 0, 8])), /損毀/);
});

test('batch resource limits reject too many files, empty files and aggregate size', () => {
  assert.throws(() => validateImportBatch([]), /至少/);
  assert.throws(() => validateImportBatch(Array.from({ length: 21 }, () => ({ size: 1 }))), /20/);
  for (const size of [0, -1, Infinity, imageImportLimits.fileBytes + 1]) assert.throws(() => validateImportBatch([{ size }]), /10 MiB/);
  assert.throws(() => validateImportBatch(Array.from({ length: 4 }, () => ({ size: imageImportLimits.fileBytes }))), /30 MiB/);
  assert.doesNotThrow(() => validateImportBatch([{ size: imageImportLimits.fileBytes }]));
});

test('placement preserves registration, fits without distortion, and explicitly crops native images', () => {
  const canvas = { width: 1000, height: 800 };
  assert.deepEqual(imagePlacementRect(canvas, canvas, 'registered'), { x: 0, y: 0, width: 1000, height: 800 });
  assert.throws(() => imagePlacementRect({ width: 500, height: 500 }, canvas, 'registered'), /共用畫布/);
  assert.deepEqual(imagePlacementRect({ width: 400, height: 800 }, canvas, 'contain'), { x: 300, y: 0, width: 400, height: 800 });
  assert.deepEqual(imagePlacementRect({ width: 2000, height: 1000 }, canvas, 'contain'), { x: 0, y: 150, width: 1000, height: 500 });
  assert.deepEqual(imagePlacementRect({ width: 2000, height: 1000 }, canvas, 'native'), { x: -500, y: -100, width: 2000, height: 1000 });
});

const imported = (id: string, name = `${id}.png`): ImportImage => ({ id, name, width: 1254, height: 1254, size: 100, data: 'data:image/png;base64,YWJj' });
test('batch commit preserves image order, is atomic and round trips as editable layers', () => {
  const original = createDefaultProject(), before = JSON.stringify(original);
  const next = appendImportedLayers(original, [imported('back'), imported('front', '正面.WEBP')]);
  assert.equal(JSON.stringify(original), before);
  assert.equal(next.layers.length, original.layers.length + 2);
  assert.deepEqual(next.layers.slice(-2).map(layer => [layer.id, layer.name]), [['back', 'back'], ['front', '正面']]);
  assert.equal(next.layers.at(-1)?.kind, 'custom');
  assert.deepEqual(validateProject(next).layers.slice(-2), next.layers.slice(-2));
  assert.equal(next.assets, original.assets);
  assert.equal(next.timeline, original.timeline);
  assert.throws(() => appendImportedLayers(original, [imported('same'), imported('same')]), /重複/);
  assert.throws(() => appendImportedLayers(original, [imported(original.layers[0].id)]), /重複/);
  assert.equal(JSON.stringify(original), before);
});

test('failed capacity or portable project-size checks never partially append a batch', () => {
  const original = createDefaultProject();
  original.layers = Array.from({ length: 99 }, (_, i) => ({ ...original.layers[0], id: `existing-${i}` }));
  assert.throws(() => appendImportedLayers(original, [imported('one'), imported('two')]), /100/);
  assert.equal(original.layers.length, 99);
  const large = imported('large'); large.data = `data:image/png;base64,${'a'.repeat(imageImportLimits.projectBytes)}`;
  assert.throws(() => appendImportedLayers(original, [large]), /轉換後過大/);
  const medium = imported('medium'); medium.data = `data:image/png;base64,${'a'.repeat(29_000_000)}`;
  assert.throws(() => appendImportedLayers(createDefaultProject(), [medium, { ...medium, id: 'medium-two' }]), /55 MiB/);
  assert.equal(original.layers.length, 99);
});
