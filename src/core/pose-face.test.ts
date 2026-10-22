import assert from 'node:assert/strict';
import test from 'node:test';
import { automaticBlinkOpenness, defaultBlinkTiming, evaluatePoseEye, inferLegacyPoseFaceRig, poseFaceProfiles, validatePoseFaceRig } from './pose-face';
import { poseProfiles } from './pose-rig';
import { createDefaultProject, smoothPose } from './model';

function bezier(c: { x: number; y: number }[], t: number) {
  const s = 1 - t;
  return { x: s ** 3 * c[0].x + 3 * s * s * t * c[1].x + 3 * s * t * t * c[2].x + t ** 3 * c[3].x, y: s ** 3 * c[0].y + 3 * s * s * t * c[1].y + 3 * s * t * t * c[2].y + t ** 3 * c[3].y };
}

test('all eight calibrated eyelids close without crossing or moving their corners', () => {
  const distinct = new Set<string>();
  for (const profile of Object.values(poseFaceProfiles)) {
    assert.deepEqual(validatePoseFaceRig(JSON.parse(JSON.stringify(profile))), profile);
    for (const eye of Object.values(profile.eyes)) {
      distinct.add(JSON.stringify(eye));
      const base = { x: eye.upper[3].x - eye.upper[0].x, y: eye.upper[3].y - eye.upper[0].y };
      let previousArea = Infinity;
      for (let frame = 0; frame <= 100; frame++) {
        const openness = 1 - frame / 100, { upper, lower } = evaluatePoseEye(eye, openness);
        assert.deepEqual(upper[0], eye.upper[0]); assert.deepEqual(upper[3], eye.upper[3]);
        assert.deepEqual(lower[0], eye.lower[0]); assert.deepEqual(lower[3], eye.lower[3]);
        let area = 0;
        for (let i = 0; i <= 32; i++) {
          const a = bezier(upper, i / 32), b = bezier(lower, i / 32);
          const separation = (b.y - a.y) * base.x - (b.x - a.x) * base.y;
          assert.ok(separation >= -1e-10, `lid inversion at openness ${openness}`); area += separation;
        }
        assert.ok(area <= previousArea + 1e-10, 'closing must continuously reduce the visible iris aperture'); previousArea = area;
      }
      assert.deepEqual(evaluatePoseEye(eye, 0).upper, evaluatePoseEye(eye, 0).lower);
      assert.deepEqual(evaluatePoseEye(eye, -1), evaluatePoseEye(eye, 0));
      assert.deepEqual(evaluatePoseEye(eye, 2), evaluatePoseEye(eye, 1));
    }
  }
  assert.equal(distinct.size, 8, 'each eye needs its own source-art calibration');
});

test('face profile import rejects invalid and unbounded drawing data', () => {
  const original = poseFaceProfiles.sakura;
  const malformed = [null, {}, { ...original, version: 9 }];
  for (const value of malformed) assert.throws(() => validatePoseFaceRig(value));
  for (const mutate of [
    (v: typeof original) => { v.eyes.left.upper[1].x = NaN; },
    (v: typeof original) => { v.eyes.left.mask[0].y = -1; },
    (v: typeof original) => { v.eyes.right.skinSamples = []; },
    (v: typeof original) => { v.eyes.right.closed[0].x += .01; },
    (v: typeof original) => { v.eyes.left.lower[1].y -= .1; },
    (v: typeof original) => { v.eyes.left.lashWidth = 100; },
    (v: typeof original) => { v.eyes.left.color = 'url(malicious)'; },
    (v: typeof original) => { v.blink!.hold = 0; },
    (v: typeof original) => { v.blink!.interval = NaN; },
  ]) { const value = structuredClone(original); mutate(value); assert.throws(() => validatePoseFaceRig(value)); }
  const imported = validatePoseFaceRig(original); imported.eyes.left.upper[1].x = 0;
  assert.notEqual(imported.eyes.left.upper[1].x, original.eyes.left.upper[1].x, 'imported data must be independent of the shared preset');
});

test('automatic blinks fully occlude irises after smoothing at 30 and 60 fps', () => {
  const timings = [defaultBlinkTiming, ...Object.values(poseFaceProfiles).map(v => v.blink!)];
  assert.equal(new Set(timings.map(v => JSON.stringify(v))).size, 5, 'each painting keeps its own blink rhythm');
  for (const timing of timings) for (const fps of [30, 60]) for (let offset = 0; offset < 20; offset++) {
    const step = 1 / fps, start = timing.interval - timing.offset;
    const base = createDefaultProject().parameters;
    let current = { ...base }, minimum = 1, previous = 0, opening = false, completed = false;
    for (let frame = -3; frame < fps; frame++) {
      const time = start + frame * step + offset / 20 * step;
      const target = automaticBlinkOpenness(time, timing);
      assert.ok(Number.isFinite(target) && target >= 0 && target <= 1);
      current = smoothPose(current, { ...base, eyeOpenLeft: target, eyeOpenRight: target }, step);
      minimum = Math.min(minimum, current.eyeOpenLeft);
      if (time >= start + timing.close + timing.hold && current.eyeOpenLeft > minimum + 1e-6) {
        if (opening) assert.ok(current.eyeOpenLeft >= previous - 1e-9, 'opening must not reverse direction');
        opening = true;
      }
      if (opening && current.eyeOpenLeft === 1) completed = true;
      previous = current.eyeOpenLeft;
    }
    assert.ok(minimum <= .012, `${fps}fps subframe${offset}: iris must disappear for at least one complete frame (minimum ${minimum})`);
    assert.ok(completed, 'smoothed blink must return fully open');
  }
  for (const time of [NaN, Infinity, -Infinity]) assert.equal(automaticBlinkOpenness(time), 1);
  for (const time of [-100, -1, 0, .03, 1, 100, 1e12]) assert.ok(Number.isFinite(automaticBlinkOpenness(time)));
  assert.equal(automaticBlinkOpenness(0, { ...defaultBlinkTiming, close: NaN }), automaticBlinkOpenness(0));
});

test('legacy calibrated paintings recover their own blink after asset embedding or renaming', () => {
  for (const [id, profile] of Object.entries(poseProfiles)) {
    for (const neutral of [`/renamed/texture-1.png`, 'data:image/png;base64,YQ==']) {
      const legacy = { id: 'renamed-project', renderMode: 'pose' as const, assets: { neutral }, rig: structuredClone(profile.rig) };
      const restored = inferLegacyPoseFaceRig(legacy);
      assert.deepEqual(restored, poseFaceProfiles[id]);
      assert.notEqual(restored, poseFaceProfiles[id], 'migration must not share mutable preset data');
      assert.equal(inferLegacyPoseFaceRig({ ...legacy, renderMode: 'illustration' }), undefined);
      // An ID or filename must never override edited or unrelated anatomy.
      legacy.id = `example-${id}-v1`; legacy.assets.neutral = `/assets/characters/examples/${id}.png`;
      legacy.rig.eyeLeft.x += .001;
      assert.equal(inferLegacyPoseFaceRig(legacy), undefined);
    }
  }
});
