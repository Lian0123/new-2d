import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createAnimatedExampleProject } from '../src/core/examples';
import { evaluatePose, parameterDefinitions, type Parameters, type Project } from '../src/core/model';
import { applyMotionPreset, motionNames } from '../src/core/motions';
import { auditPoseDeformation } from '../src/core/pose-audit';

const output = path.resolve('docs/qa/pose-quality');
await mkdir(output, { recursive: true });
const thresholds = { minStretch: .9, maxStretch: 1.1, minAreaRatio: 0, maxDisplacement: .035 };
type Sweep = ReturnType<typeof makeSweep>;
function makeSweep(name: string) {
  return { name, samples: 0, triangles: 0, minStretch: 1, maxStretch: 1, minAreaRatio: 1, maxDisplacement: 0,
    minStretchCase: {} as Record<string, unknown>, maxStretchCase: {} as Record<string, unknown>, violations: 0 };
}
function sample(sweep: Sweep, project: Project, pose: Parameters, time: number, label: string, columns = 32, rows = 40) {
  const result = auditPoseDeformation(project, pose, time, columns, rows);
  sweep.samples++; sweep.triangles += result.triangles;
  if (result.minStretch < sweep.minStretch) { sweep.minStretch = result.minStretch; sweep.minStretchCase = { label, time, position: result.minStretchAt, pose }; }
  if (result.maxStretch > sweep.maxStretch) { sweep.maxStretch = result.maxStretch; sweep.maxStretchCase = { label, time, position: result.maxStretchAt, pose }; }
  sweep.minAreaRatio = Math.min(sweep.minAreaRatio, result.minAreaRatio);
  sweep.maxDisplacement = Math.max(sweep.maxDisplacement, result.maxDisplacement);
  if (result.minStretch < thresholds.minStretch || result.maxStretch > thresholds.maxStretch || result.minAreaRatio <= thresholds.minAreaRatio || result.maxDisplacement >= thresholds.maxDisplacement) sweep.violations++;
}

const characters = [];
for (const id of ['sakura', 'aoi', 'yuzuki', 'rin']) {
  const project = createAnimatedExampleProject(id);
  const motions: Sweep[] = [];
  for (const name of motionNames) {
    const animated = applyMotionPreset(project, name), sweep = makeSweep(name);
    for (let frame = 0; frame <= 180; frame++) sample(sweep, animated, evaluatePose(animated, frame / 30), frame / 30, `frame ${frame}`);
    motions.push(sweep);
  }
  const individual = makeSweep('every slider minimum and maximum');
  project.settings.idleMotion = false;
  for (const definition of parameterDefinitions) for (const value of [definition.min, definition.max]) {
    sample(individual, project, { ...project.parameters, [definition.id]: value }, 2, `${definition.id}=${value}`, 64, 80);
  }
  const combined = makeSweep('2048 combined manual extrema');
  project.settings.idleMotion = true;
  for (let variant = 0; variant < 1024; variant++) {
    const sign = (bit: number) => variant & (1 << bit) ? 1 : -1;
    const pose = { ...project.parameters, angleX: sign(0) * 30, angleY: sign(1) * 30, angleZ: sign(2) * 20,
      hairSway: sign(3), clothSway: sign(4), windDirection: sign(5), wristWave: sign(6), wristWaveLeft: sign(7),
      armRaise: sign(8) > 0 ? 1 : 0, armRaiseLeft: sign(9) > 0 ? 1 : 0, sleeveSwing: sign(4), windStrength: 1, breath: 1 };
    for (const time of [Math.PI / 3.5, 3 * Math.PI / 3.5]) sample(combined, project, pose, time, `manual corner ${variant}`, 48, 60);
  }
  const legacy = structuredClone(project), legacySweep = makeSweep('256 historical rig corners without safety metadata');
  delete legacy.poseRig!.limits; delete legacy.poseRig!.fixedRegions; delete legacy.poseRig!.contactHand; delete legacy.poseRig!.swayPivot;
  legacy.poseRig!.armLeft.lift = -5; legacy.poseRig!.armRight.lift = -8;
  for (let variant = 0; variant < 256; variant++) {
    const sign = (bit: number) => variant & (1 << bit) ? 1 : -1;
    const pose = { ...legacy.parameters, angleX: sign(0) * 30, angleY: sign(1) * 30, angleZ: sign(2) * 20,
      hairSway: sign(3), clothSway: sign(4), windDirection: sign(5), wristWave: sign(6), wristWaveLeft: sign(7),
      armRaise: 1, armRaiseLeft: 1, sleeveSwing: sign(4), windStrength: 1, breath: 1 };
    sample(legacySweep, legacy, pose, 2, `legacy corner ${variant}`, 48, 60);
  }
  const sweeps = [...motions, individual, combined, legacySweep];
  const character = { id, limits: project.poseRig!.limits, fixedRegions: project.poseRig!.fixedRegions, swayPivot: project.poseRig!.swayPivot, contactHand: project.poseRig!.contactHand, motions, individual, combined, legacy: legacySweep,
    samples: sweeps.reduce((sum, item) => sum + item.samples, 0), triangles: sweeps.reduce((sum, item) => sum + item.triangles, 0),
    minStretch: Math.min(...sweeps.map(item => item.minStretch)), maxStretch: Math.max(...sweeps.map(item => item.maxStretch)),
    minAreaRatio: Math.min(...sweeps.map(item => item.minAreaRatio)), violations: sweeps.reduce((sum, item) => sum + item.violations, 0) };
  characters.push(character);
  console.log(`${id}: ${character.samples} poses / ${character.triangles.toLocaleString()} triangles; stretch ${character.minStretch.toFixed(5)}–${character.maxStretch.toFixed(5)}; ${character.violations} violations`);
}
const report = { date: '2026-10-17', kind: 'numerical deformation audit', fps: 30, framesPerMotion: 181, thresholds,
  checks: ['signed area for every triangle', 'both principal local stretches (includes shear)', 'each of 11 motions sampled every frame', 'every slider minimum and maximum', '1024 combined corners at both breath phases', 'legacy large arm lifts without safety metadata', 'full canvas, including transparent regions'],
  geometryAssertions: 'Face distances, exact foot/chair anchors, rigid book/hand contact and portable per-painting limits are checked by src/core/pose-motion-audit.test.ts.',
  samples: characters.reduce((sum, item) => sum + item.samples, 0), triangles: characters.reduce((sum, item) => sum + item.triangles, 0),
  violations: characters.reduce((sum, item) => sum + item.violations, 0), characters,
  visualReview: 'Use index.html and the motion/eye contact sheets generated by audit-pose-render.ts; numerical bounds alone do not establish visual quality.' };
await writeFile(path.join(output, 'motion-report.json'), JSON.stringify(report, null, 2) + '\n');
assert.equal(report.violations, 0, 'Pose quality audit failed; inspect motion-report.json for extrema and offending controls.');
