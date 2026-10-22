import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';
import express from 'express';
import sharp from 'sharp';
import { exportProject, buildBrowserRuntime } from '../server/export';
import { characterExamples, createExampleProject } from '../src/core/examples';
import { motionNames } from '../src/core/motions';
import { poseAuditPage } from './pose-audit-page';

// Exercise the exported runtime, packaged assets and serialized calibration.
// Images are evidence for human review; geometric acceptance is in pose-motion.test.ts.
const output = path.resolve('docs/qa/pose-quality');
await mkdir(output, { recursive: true });
const packageOutput = path.resolve('output/pose-quality');
await mkdir(packageOutput, { recursive: true });
const directory = await mkdtemp(path.join(tmpdir(), 'mio-pose-quality-'));
const runtime = await buildBrowserRuntime();
const app = express(); app.use(express.static(directory));
const server = app.listen(0, '127.0.0.1');
await new Promise<void>((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
const address = server.address(); assert.ok(address && typeof address === 'object');
const browser = await chromium.launch({ headless: true });
const report: { date: string; browserErrors: string[]; failedRequests: string[]; characters: unknown[]; passed?: boolean; error?: string } = {
  date: '2026-10-17', browserErrors: [], failedRequests: [], characters: [],
};
const times = [0, .75, 1.25, 2, 3, 4.5, 5.5];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
  page.on('pageerror', e => report.browserErrors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) report.failedRequests.push(r.url()); });
  for (const example of characterExamples.filter(item => item.id !== 'hana')) {
    const source = createExampleProject(example.id);
    const zip = await exportProject(source, { runtime });
    assert.ok(zip.assetCount >= source.layers.length + 1);
    const zipFile = path.join(directory, `${example.id}.zip`);
    await writeFile(zipFile, zip.buffer);
    await writeFile(path.join(packageOutput, `${example.id}-web.zip`), zip.buffer);
    const extracted = path.join(directory, example.id); await mkdir(extracted);
    execFileSync('unzip', ['-q', zipFile, '-d', extracted]);
    const packaged = JSON.parse(await readFile(path.join(extracted, 'character.mio.json'), 'utf8'));
    assert.deepEqual(packaged.faceRig, source.faceRig);
    assert.deepEqual(packaged.poseRig, source.poseRig);
    await page.goto(`http://127.0.0.1:${address.port}/${example.id}/`);
    await page.locator('#status').filter({ hasText: '角色已就緒' }).waitFor();
    await page.evaluate(project => {
      const w = window as any;
      w.qaBase = project;
      w.character.pause();
      w.character.setOptions({ autoBlink: false, idleMotion: true, pointerTracking: false, background: 'transparent' });
    }, packaged);
    const frames: sharp.OverlayOptions[] = [];
    for (let row = 0; row < motionNames.length; row++) {
      const motion = motionNames[row];
      await page.evaluate(name => {
        const w = window as any;
        w.character.setProject(w.Mio2D.applyMotionPreset(w.qaBase, name));
        w.character.setOptions({ parameters: undefined });
      }, motion);
      for (let col = 0; col < times.length; col++) {
        const base64 = await page.evaluate(async time => {
          const w = window as any; w.character.seek(time);
          const blob = await w.character.capture();
          const bitmap = await createImageBitmap(blob), c = document.createElement('canvas'); c.width = c.height = 220;
          c.getContext('2d')!.drawImage(bitmap, 0, 0, 220, 220); bitmap.close();
          return c.toDataURL().split(',')[1];
        }, times[col]);
        frames.push({ input: Buffer.from(base64, 'base64'), left: 140 + col * 220, top: 35 + row * 220 });
      }
    }
    const width = 140 + times.length * 220, height = 35 + motionNames.length * 220;
    const labels = `<svg width="${width}" height="${height}"><style>text{font:13px sans-serif;fill:#ded9ed}</style>${times.map((time, i) => `<text x="${170 + i * 220}" y="23">${time.toFixed(2)} s</text>`).join('')}${motionNames.map((name, i) => `<text x="10" y="${140 + i * 220}">${name}</text>`).join('')}</svg>`;
    await sharp({ create: { width, height, channels: 4, background: '#242435' } }).composite([...frames, { input: Buffer.from(labels) }]).png().toFile(path.join(output, `${example.id}-motions.png`));

    const expressions: sharp.OverlayOptions[] = [];
    const eyeIndependence: Array<{ side: string; changedEyePixels: number; unchangedEyePixels: number }> = [];
    let openPixels: Buffer | undefined;
    const eyeStates = [[1, 1], [.75, .75], [.5, .5], [.25, .25], [0, 0], [0, 1], [1, 0]];
    for (let i = 0; i < eyeStates.length; i++) {
      const data = await page.evaluate(async ([left, right]) => {
        const w = window as any; w.character.setProject(w.qaBase);
        w.character.setOptions({ idleMotion: false, parameters: { angleX: 0, angleY: 0, angleZ: 0, breath: 0, hairSway: 0, clothSway: 0, windStrength: 0, mouthSmile: 0, mouthOpen: 0, eyeX: 0, eyeY: 0, eyeOpenLeft: left, eyeOpenRight: right } });
        w.character.seek(0);
        const blob = await w.character.capture();
        return await new Promise<string>(resolve => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(',')[1]); reader.readAsDataURL(blob); });
      }, eyeStates[i]);
      const png = Buffer.from(data, 'base64');
      if (i === 0) openPixels = await sharp(png).ensureAlpha().raw().toBuffer();
      if (i === 5 || i === 6) {
        const pixels = await sharp(png).ensureAlpha().raw().toBuffer();
        const difference = (side: 'left' | 'right') => {
          const mask = source.faceRig!.eyes[side].mask;
          const x0 = Math.floor(1254 * (.5 + (Math.min(...mask.map(p => p.x)) - .5) * .94)) - 2;
          const y0 = Math.floor(1254 * (.5 + (Math.min(...mask.map(p => p.y)) - .5) * .94)) - 2;
          const x1 = Math.ceil(1254 * (.5 + (Math.max(...mask.map(p => p.x)) - .5) * .94)) + 2;
          const y1 = Math.ceil(1254 * (.5 + (Math.max(...mask.map(p => p.y)) - .5) * .94)) + 2;
          let count = 0;
          for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
            // Aoi's eyes are only a few source pixels apart. Count the actual
            // registered eye polygon, not the padded box around its neighbour.
            const point = { x: .5 + ((x + .5) / 1254 - .5) / .94, y: .5 + ((y + .5) / 1254 - .5) / .94 };
            let inside = false;
            for (let a = 0, b = mask.length - 1; a < mask.length; b = a++) {
              if ((mask[a].y > point.y) !== (mask[b].y > point.y) && point.x < (mask[b].x - mask[a].x) * (point.y - mask[a].y) / (mask[b].y - mask[a].y) + mask[a].x) inside = !inside;
            }
            if (!inside) continue;
            const at = (y * 1254 + x) * 4;
            if (Math.abs(pixels[at] - openPixels![at]) + Math.abs(pixels[at + 1] - openPixels![at + 1]) + Math.abs(pixels[at + 2] - openPixels![at + 2]) > 10) count++;
          }
          return count;
        };
        const side = i === 5 ? 'left' : 'right';
        const changedEyePixels = difference(side), unchangedEyePixels = difference(side === 'left' ? 'right' : 'left');
        assert.ok(changedEyePixels > 50, `${example.id}: ${side} eye must visibly close`);
        assert.equal(unchangedEyePixels, 0, `${example.id}: independent blink changed the opposite eye`);
        eyeIndependence.push({ side, changedEyePixels, unchangedEyePixels });
      }
      if (i === 0 || i === 4) await writeFile(path.join(output, `${example.id}-${i === 0 ? 'open' : 'closed'}.png`), png);
      const head = source.poseRig!.head;
      // capture() fits the unpadded 1254 source at 94%, centered on the canvas.
      const left = Math.floor(1254 * (.5 + (head.x - .5) * .94)) - 8;
      const top = Math.floor(1254 * (.5 + (head.y - .5) * .94)) - 8;
      const crop = await sharp(png).extract({ left, top, width: Math.ceil(head.width * 1254 * .94) + 16, height: Math.ceil(head.height * 1254 * .94) + 16 }).resize(270, 270, { fit: 'contain', background: '#242435' }).png().toBuffer();
      expressions.push({ input: crop, left: i * 270, top: 32 });
    }
    const faceLabels = `<svg width="1890" height="302"><style>text{font:14px sans-serif;fill:#ded9ed}</style>${['open', '75%', '50%', '25%', 'closed', 'left wink', 'right wink'].map((label, i) => `<text x="${i * 270 + 20}" y="22">${label}</text>`).join('')}</svg>`;
    await sharp({ create: { width: 1890, height: 302, channels: 4, background: '#242435' } }).composite([...expressions, { input: Buffer.from(faceLabels) }]).png().toFile(path.join(output, `${example.id}-eyes.png`));
    report.characters.push({ id: example.id, layers: source.layers.length, packagedAssets: zip.assetCount, presets: motionNames.length, sampledMotionFrames: motionNames.length * times.length, eyeStates: eyeStates.length, eyeIndependence, calibrationPreserved: true });
    console.log(`${example.name}: ${source.layers.length} objects, exported runtime, ${motionNames.length * times.length} motion frames, 7 eye states.`);
  }
  assert.deepEqual(report.browserErrors, []); assert.deepEqual(report.failedRequests, []);
  report.passed = true;
  await writeFile(path.join(output, 'render-report.json'), JSON.stringify(report, null, 2));
  await writeFile(path.join(output, 'index.html'), poseAuditPage());
} catch (error) {
  report.passed = false; report.error = error instanceof Error ? error.message : String(error);
  await writeFile(path.join(output, 'render-report.json'), JSON.stringify(report, null, 2));
  throw error;
} finally {
  await browser.close(); await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  await rm(directory, { recursive: true, force: true });
}
