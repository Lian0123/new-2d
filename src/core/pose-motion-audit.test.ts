import assert from 'node:assert/strict';
import test from 'node:test';
import { createAnimatedExampleProject } from './examples';
import { evaluatePose, parameterDefinitions, type Parameters, type Point, type Project } from './model';
import { applyMotionPreset, motionNames } from './motions';
import { auditPoseDeformation } from './pose-audit';
import { deformPosePoint } from './pose-rig';

const ids = ['sakura', 'aoi', 'yuzuki', 'rin'] as const;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const px = (x: number, y: number): Point => ({ x: x / 1254, y: y / 1254 });

function assertSafe(project: Project, pose: Parameters, time: number, context: string, columns = 32, rows = 40) {
  const result = auditPoseDeformation(project, pose, time, columns, rows);
  assert.ok(result.minAreaRatio > 0, `${context}: inverted triangle`);
  assert.ok(result.minStretch >= .9, `${context}: local compression ${result.minStretch}`);
  assert.ok(result.maxStretch <= 1.1, `${context}: local stretch ${result.maxStretch}`);
  assert.ok(result.maxDisplacement < .035, `${context}: excessive pose displacement`);
}

for (const id of ids) {
  test(`${id}: all 11 motions remain within 10% local stretch/compression at 30 FPS`, () => {
    for (const name of motionNames) {
      const project = applyMotionPreset(createAnimatedExampleProject(id), name);
      for (let frame = 0; frame <= 180; frame++) {
        const time = frame / 30;
        assertSafe(project, evaluatePose(project, time), time, `${id} / ${name} / frame ${frame}`);
      }
    }
  });

  test(`${id}: individual slider extrema and 2048 combined manual extrema remain safe`, () => {
    const project = createAnimatedExampleProject(id);
    project.settings.idleMotion = false;
    for (const definition of parameterDefinitions) for (const value of [definition.min, definition.max]) {
      assertSafe(project, { ...project.parameters, [definition.id]: value }, 2, `${id} / ${definition.id}=${value}`, 64, 80);
    }
    for (let variant = 0; variant < 1024; variant++) {
      const sign = (bit: number) => variant & (1 << bit) ? 1 : -1;
      const pose = { ...project.parameters, angleX: sign(0) * 30, angleY: sign(1) * 30, angleZ: sign(2) * 20,
        hairSway: sign(3), clothSway: sign(4), windDirection: sign(5), wristWave: sign(6), wristWaveLeft: sign(7),
        armRaise: sign(8) > 0 ? 1 : 0, armRaiseLeft: sign(9) > 0 ? 1 : 0, sleeveSwing: sign(4), windStrength: 1, breath: 1 };
      project.settings.idleMotion = true;
      for (const time of [Math.PI / 3.5, 3 * Math.PI / 3.5]) {
        assertSafe(project, pose, time, `${id} / manual ${variant} at ${time}`, 48, 60);
      }
    }
  });

  test(`${id}: head features retain their geometry and feet retain their ground contact`, () => {
    const project = createAnimatedExampleProject(id);
    const pose = { ...project.parameters, angleX: 30, angleY: -30, angleZ: 20, armRaise: 1, armRaiseLeft: 1,
      wristWave: 1, wristWaveLeft: -1, windStrength: 1, hairSway: 1, clothSway: 1, sleeveSwing: 1, breath: 1 };
    const face = [project.rig.eyeLeft, project.rig.eyeRight, project.rig.mouth].map(box => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 }));
    for (let i = 0; i < face.length; i++) for (let j = i + 1; j < face.length; j++) {
      assert.ok(Math.abs(distance(deformPosePoint(face[i], project, pose, 2), deformPosePoint(face[j], project, pose, 2)) - distance(face[i], face[j])) < 1e-10, `${id}: eye/mouth proportions changed`);
    }
    const feet = { sakura: [px(520, 1105), px(760, 1070)], aoi: [px(600, 1090), px(790, 1115)], yuzuki: [px(795, 1080), px(870, 1030), px(477, 1004)], rin: [px(450, 680), px(650, 1100)] }[id];
    for (const foot of feet) assert.deepEqual(deformPosePoint(foot, project, pose, 2), foot, `${id}: a foot/chair anchor drifted`);
  });
}

test('Yuzuki: held book and both gripping hands share an exact rigid translation', () => {
  const project = createAnimatedExampleProject('yuzuki');
  const box = project.poseRig!.coupledHands!;
  const points = [project.poseRig!.armLeft.wrist, project.poseRig!.armRight.wrist,
    { x: box.x, y: box.y }, { x: box.x + box.width, y: box.y + box.height }];
  for (const name of motionNames) {
    const animated = applyMotionPreset(project, name);
    for (let frame = 0; frame <= 180; frame++) {
      const time = frame / 30, pose = evaluatePose(animated, time);
      const delta = points.map(p => { const q = deformPosePoint(p, animated, pose, time); return { x: q.x - p.x, y: q.y - p.y }; });
      for (const point of delta) assert.ok(distance(point, delta[0]) < 1e-10, `${name} / ${frame}: grip or book distorted`);
    }
  }
});

test('pose motion limits remain registered per painting after portable JSON', () => {
  const limits = ids.map(id => createAnimatedExampleProject(id).poseRig!.limits);
  assert.equal(new Set(limits.map(limit => JSON.stringify(limit))).size, ids.length);
  for (const id of ids) {
    const project = createAnimatedExampleProject(id), portable = JSON.parse(JSON.stringify(project));
    assert.deepEqual(portable.poseRig.limits, project.poseRig!.limits);
    assertSafe(portable, { ...portable.parameters, angleZ: 20, armRaise: 1, windStrength: 1 }, 3, `${id}: portable pose`);
  }
});

test('registered upper-body gestures visibly move the character while contact hands stay attached', () => {
  for (const id of ids) {
    const project = createAnimatedExampleProject(id), head = project.rig.headCenter;
    const still = deformPosePoint(head, project, project.parameters, 2);
    const tilted = deformPosePoint(head, project, { ...project.parameters, angleZ: 20 }, 2);
    const minimumTravel = { sakura: .01, aoi: .01, yuzuki: .003, rin: .005 }[id];
    assert.ok(distance(still, tilted) > minimumTravel, `${id}: upper-body gesture is visually static`);
    if (project.poseRig!.contactHand === 'left') {
      const wrist = project.poseRig!.armLeft.wrist;
      for (const parameter of ['armRaiseLeft', 'wristWaveLeft'] as const) {
        const gesture = { ...project.parameters, [parameter]: 1 };
        const nextHead = deformPosePoint(head, project, gesture, 2), nextWrist = deformPosePoint(wrist, project, gesture, 2);
        assert.ok(distance(nextWrist, deformPosePoint(wrist, project, project.parameters, 2)) > .0007, `${id}: ${parameter} has no visible response`);
        assert.ok(Math.abs(distance(nextHead, nextWrist) - distance(head, wrist)) < 1e-10, `${id}: contact hand detached from face`);
      }
    }
  }
});

test('legacy rigs without motion limits safely constrain historical large arm lifts', () => {
  for (const id of ids) {
    const project = createAnimatedExampleProject(id);
    delete project.poseRig!.limits;
    delete project.poseRig!.fixedRegions;
    delete project.poseRig!.contactHand;
    delete project.poseRig!.swayPivot;
    project.poseRig!.armLeft.lift = -5;
    project.poseRig!.armRight.lift = -8;
    for (let variant = 0; variant < 256; variant++) {
      const sign = (bit: number) => variant & (1 << bit) ? 1 : -1;
      const pose = { ...project.parameters, angleX: sign(0) * 30, angleY: sign(1) * 30, angleZ: sign(2) * 20,
        hairSway: sign(3), clothSway: sign(4), windDirection: sign(5), wristWave: sign(6), wristWaveLeft: sign(7),
        armRaise: 1, armRaiseLeft: 1, sleeveSwing: sign(4), windStrength: 1, breath: 1 };
      assertSafe(project, pose, 2, `${id}: legacy manual ${variant}`, 48, 60);
    }
  }
});
