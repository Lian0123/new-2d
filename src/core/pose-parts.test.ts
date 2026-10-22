import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import sharp from 'sharp';
import { createExamplePoseLayers, examplePosePartDefinitions } from './pose-parts';

test('each example has actual complementary painted object PNGs and reconstructs its original', async () => {
  for (const [id, definitions] of Object.entries(examplePosePartDefinitions)) {
    const layers = createExamplePoseLayers(id);
    assert.ok(layers.length >= 9, `${id}: a multi-object layer list is required`);
    assert.equal(new Set(layers.map(layer => layer.src)).size, layers.length);
    for (const role of ['head', 'hair', 'torso', 'armLeft', 'armRight', 'skirt', 'legLeft', 'legRight']) {
      assert.ok(layers.some(layer => layer.posePart === role), `${id}: missing ${role}`);
    }
    const { data: original, info } = await sharp(path.resolve('public/assets/characters/examples', `${id}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const reconstructed = Buffer.alloc(original.length);
    let originalPixels = 0;
    for (let offset = 0; offset < original.length; offset += 4) {
      if (original[offset + 3]) originalPixels++;
      else original.fill(0, offset, offset + 4);
    }
    for (const layer of layers) {
      const { data, info: partInfo } = await sharp(path.resolve('public', layer.src!.slice(1))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      assert.equal(partInfo.width, info.width, `${layer.id}: original horizontal registration`);
      assert.equal(partInfo.height, info.height, `${layer.id}: original vertical registration`);
      let pixels = 0;
      for (let offset = 0; offset < data.length; offset += 4) {
        if (data[offset + 3]) {
          pixels++;
          assert.equal(reconstructed[offset + 3], 0, `${layer.id}: duplicated source pixel`);
          data.copy(reconstructed, offset, offset, offset + 4);
        } else assert.equal(data.readUInt32LE(offset), 0, `${layer.id}: hidden RGB must be transparent black`);
      }
      assert.ok(pixels > 1500, `${layer.id}: an actual visible object is required`);
      assert.ok(pixels < originalPixels * .5, `${layer.id}: cannot duplicate the full illustration`);
      assert.ok(definitions.find(definition => definition.role === layer.posePart));
    }
    assert.deepEqual(reconstructed, original, `${id}: the default object composite must retain all original pixels`);
  }
});

test('example layer edits have independent object state', () => {
  const first = createExamplePoseLayers('yuzuki'), second = createExamplePoseLayers('yuzuki');
  const book = first.find(layer => layer.posePart === 'prop')!;
  assert.match(book.name, /書本.*雙手/);
  assert.ok(first.some(layer => layer.posePart === 'seat'));
  first[0].visible = false; first[0].pivot!.x = .9;
  assert.equal(second[0].visible, true);
  assert.notEqual(second[0].pivot!.x, .9);
  assert.deepEqual(createExamplePoseLayers('unknown'), []);
});
