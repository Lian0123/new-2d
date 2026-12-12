import assert from 'node:assert/strict';
import test from 'node:test';
import { characterExamples, createExampleProject } from './examples';
import { evaluatePose, validateProject } from './model';
import { objectLayersAt, playbackDuration } from './motion-scripts';
import { applyMotionPreset } from './motions';

test('scripts seek, move multiple independent layers, select variants and return to the prior timeline', () => {
  for (const { id } of characterExamples) {
    const project = applyMotionPreset(createExampleProject(id), '輕柔待機');
    const cloth = project.layers.find(layer => layer.variants?.some(variant => variant.id === 'color'))!;
    const eye = project.layers.find(layer => layer.feature === 'eyeLeft')!;
    const leg = project.layers.find(layer => layer.part === 'legLeft' || layer.posePart === 'legLeft')!;
    project.motionScripts = [{ id: 'custom', name: '分件 動作', steps: [
      { motion: '開心說話', seconds: 2, wind: .9, objects: [
        { layerId: eye.id, visible: false }, { layerId: cloth.id, variant: 'color', rotation: 6 }, { layerId: leg.id, x: 25 },
      ] },
      { motion: '保持姿勢', seconds: 5, wind: 0, objects: [] },
    ] }];
    project.activeMotionScriptId = 'custom';
    const portable = validateProject(JSON.parse(JSON.stringify(project)));
    assert.deepEqual(portable, project);
    assert.equal(playbackDuration(portable), 7);
    const layers = objectLayersAt(portable, 1);
    assert.equal(layers.find(layer => layer.id === eye.id)?.visible, false);
    assert.equal(layers.find(layer => layer.id === cloth.id)?.variant, 'color');
    assert.equal(layers.find(layer => layer.id === cloth.id)?.rotation, 6);
    assert.equal(layers.find(layer => layer.id === leg.id)?.x, 25);
    assert.equal(portable.layers.find(layer => layer.id === leg.id)?.x, 0);
    assert.equal(evaluatePose(portable, 1).windStrength, .9);
    assert.equal(evaluatePose(portable, 4).windStrength, 0);
    assert.deepEqual(objectLayersAt(portable, 3), portable.layers);
    assert.equal(evaluatePose(portable, 0).windStrength, evaluatePose(portable, 7).windStrength);
    const preset = applyMotionPreset(portable, '點頭回應');
    assert.equal(playbackDuration(preset), 6);
    assert.deepEqual(preset.motionScripts, portable.motionScripts);
  }
});

test('script import rejects invalid object references, variants and timing', () => {
  const project = createExampleProject('hana');
  project.motionScripts = [{ id: 'custom', name: '分件 動作', steps: [{ motion: '保持姿勢', seconds: 2, objects: [{ layerId: 'skirt' }] }] }];
  project.activeMotionScriptId = 'custom';
  assert.throws(() => validateProject({ ...project, activeMotionScriptId: 'missing' }), /找不到指定的腳本/);
  const step = project.motionScripts[0].steps[0];
  step.objects[0].variant = 'not-a-variant';
  assert.throws(() => validateProject(project), /找不到指定的備用物件/);
  step.objects[0].variant = '';
  step.objects[0].layerId = 'not-a-layer';
  assert.throws(() => validateProject(project), /尚未使用的圖層/);
  step.objects[0].layerId = 'skirt';
  step.seconds = 0;
  assert.throws(() => validateProject(project), /seconds/);
});
