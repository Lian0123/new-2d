import { clamp, type Parameters, type Point, type Project } from './model';

type Curve = [Point, Point, Point, Point];
export interface PoseEyeRig {
  upper: Curve;
  lower: Curve;
  closed: Curve;
  /** Painted eye and lashes only. Fringes, brows and cheek shading stay outside. */
  mask: Point[];
  skinSamples: Point[];
  color: string;
  lashWidth: number;
  outer: 'start' | 'end';
  lashLength: number;
}
export interface PoseFaceRig {
  version: 1;
  eyes: { left: PoseEyeRig; right: PoseEyeRig };
  blink?: BlinkTiming;
}
export interface BlinkTiming { interval: number; offset: number; close: number; hold: number; open: number }
export const defaultBlinkTiming: Readonly<BlinkTiming> = Object.freeze({ interval: 4.8, offset: 1.2, close: .065, hold: .09, open: .115 });

function validBlinkTiming(value: unknown): value is BlinkTiming {
  if (!value || typeof value !== 'object') return false;
  const t = value as BlinkTiming;
  return [t.interval, t.offset, t.close, t.hold, t.open].every(Number.isFinite)
    && t.interval >= 1 && t.interval <= 30 && t.offset >= 0 && t.offset < t.interval
    && t.close >= .03 && t.close <= .25 && t.hold >= .065 && t.hold <= .3 && t.open >= .05 && t.open <= .35
    && t.close + t.hold + t.open < t.interval * .5;
}

/** A complete blink has a closed plateau before the slower opening phase.
 * The plateau survives eye-parameter smoothing at both 30 and 60 fps. */
export function automaticBlinkOpenness(time: number, timing?: BlinkTiming): number {
  if (!Number.isFinite(time)) return 1;
  const t = validBlinkTiming(timing) ? timing : defaultBlinkTiming;
  const phase = ((time + t.offset) % t.interval + t.interval) % t.interval;
  const ease = (v: number) => { const x = clamp(v, 0, 1); return x * x * (3 - 2 * x); };
  if (phase < t.close) return 1 - ease(phase / t.close);
  if (phase < t.close + t.hold) return 0;
  if (phase < t.close + t.hold + t.open) return ease((phase - t.close - t.hold) / t.open);
  return 1;
}

const p = (x: number, y: number): Point => ({ x: x / 1254, y: y / 1254 });
const curve = (...values: number[]): Curve => [p(values[0], values[1]), p(values[2], values[3]), p(values[4], values[5]), p(values[6], values[7])];
const points = (...values: number[]) => Array.from({ length: values.length / 2 }, (_, i) => p(values[i * 2], values[i * 2 + 1]));
const eye = (upper: number[], lower: number[], closed: number[], mask: number[], samples: number[], color: string, width: number, outer: PoseEyeRig['outer'], length: number): PoseEyeRig => ({
  upper: curve(...upper), lower: curve(...lower), closed: curve(...closed), mask: points(...mask), skinSamples: points(...samples), color, lashWidth: width / 1254, outer, lashLength: length / 1254,
});

/** These eight contours were registered separately to the original paintings. */
export const poseFaceProfiles: Record<string, PoseFaceRig> = {
  sakura: { version: 1, blink: { interval: 4.6, offset: 1.05, close: .06, hold: .09, open: .115 }, eyes: {
    left: eye([583,208,589,192,606,194,612,210], [583,208,589,222,607,225,612,210], [583,208,590,217,605,221,612,210], [581,209,584,201,590,195,601,193,610,199,615,211,611,220,601,224,589,219,583,214], [585,195,597,190,610,195,586,222,600,228,614,222], '#4b2829', 1.6, 'start', 3.0),
    right: eye([633,219,643,207,660,216,669,233], [633,219,635,238,659,244,669,233], [633,219,641,231,657,239,669,233], [631,220,638,214,646,211,657,215,666,224,672,233,666,239,654,241,641,236,634,230], [634,211,648,207,660,213,636,238,649,246,663,244], '#4b2829', 1.8, 'end', 3.2),
  } },
  aoi: { version: 1, blink: { interval: 5.4, offset: 1.55, close: .07, hold: .095, open: .13 }, eyes: {
    left: eye([616,207,622,201,638,204,646,216], [616,207,619,220,636,225,646,216], [616,207,622,215,637,222,646,216], [614,206,621,201,632,201,642,207,649,216,644,221,634,224,623,220,617,214], [617,198,629,196,641,201,617,220,629,228,644,225], '#302b32', 1.45, 'start', 2.1),
    right: eye([652,226,661,215,673,216,680,229], [652,226,657,238,674,240,680,229], [652,226,659,234,674,236,680,229], [651,225,657,219,666,216,675,219,682,227,681,233,671,239,659,237,652,231], [653,219,664,212,675,215,651,236,662,244,674,241], '#302a31', 1.55, 'end', 2.5),
  } },
  yuzuki: { version: 1, blink: { interval: 5.1, offset: .85, close: .075, hold: .10, open: .125 }, eyes: {
    left: eye([563,250,565,235,585,230,595,239], [563,250,571,262,591,254,595,239], [563,250,572,255,588,249,595,239], [561,250,563,241,572,234,582,231,591,233,597,239,596,248,585,257,572,260,564,255], [568,232,582,227,594,229,570,261,582,264,597,253], '#493028', 1.65, 'start', 2.7),
    right: eye([614,224,620,210,638,207,648,215], [614,224,621,239,641,233,648,215], [614,224,623,231,641,226,648,215], [612,224,615,216,624,209,635,207,644,210,651,214,648,222,640,231,626,235,617,232], [615,211,626,204,639,204,616,235,628,241,643,234], '#493028', 1.75, 'end', 2.4),
  } },
  rin: { version: 1, blink: { interval: 4.2, offset: 1.35, close: .055, hold: .085, open: .105 }, eyes: {
    left: eye([585,227,589,211,608,210,615,219], [585,227,594,237,611,231,615,219], [585,227,593,231,609,226,615,219], [583,227,585,216,590,211,597,209,605,211,613,215,617,220,614,228,603,235,592,236,585,232], [588,212,601,206,614,210,590,238,603,242,616,232], '#40253e', 1.9, 'start', 3.3),
    right: eye([628,205,634,190,652,188,660,196], [628,205,635,219,656,209,660,196], [628,205,637,212,654,206,660,196], [626,205,630,197,638,190,650,187,658,190,663,195,660,202,653,211,640,216,631,212], [629,192,641,183,654,183,629,217,641,223,656,213], '#40243d', 1.8, 'end', 3.0),
  } },
};

// Original v1 rig coordinates are a source-independent identity fingerprint.
// Asset URLs are insufficient: JSON embeds PNG data and ZIP export renames files.
const legacyFaceLandmarks: Record<string, number[]> = {
  sakura: [582,196,34,28,633,214,36,29,597,240,33,30,627,237,678,337],
  aoi: [614,198,34,27,651,214,31,26,628,237,28,21,648,235,727,371],
  yuzuki: [562,232,35,28,614,208,35,28,604,258,37,28,612,241,745,372],
  rin: [584,211,34,28,628,189,35,27,619,232,36,30,625,230,755,367],
};

/** Restore only a uniquely recognized original painting's personalized rig.
 * Unknown illustrations never receive a generic eye shape. */
export function inferLegacyPoseFaceRig(project: Pick<Project, 'renderMode' | 'rig'>): PoseFaceRig | undefined {
  if (project.renderMode !== 'pose') return undefined;
  const rig = project.rig;
  if (!rig?.eyeLeft || !rig.eyeRight || !rig.mouth || !rig.headCenter || !rig.shoulder) return undefined;
  const values = [rig.eyeLeft, rig.eyeRight, rig.mouth].flatMap(v => [v.x, v.y, v.width, v.height]);
  values.push(rig.headCenter.x, rig.headCenter.y, rig.shoulder.x, rig.shoulder.y);
  const matches = Object.entries(legacyFaceLandmarks).filter(([, expected]) => values.every((value, i) => Number.isFinite(value) && Math.abs(value - expected[i] / 1254) <= 1e-7));
  return matches.length === 1 ? structuredClone(poseFaceProfiles[matches[0][0]]) : undefined;
}

/** Validate imported calibration before any canvas allocation or path evaluation. */
export function validatePoseFaceRig(value: unknown): PoseFaceRig {
  const fail = (): never => { throw new Error('角色眼瞼校準資料格式不正確'); };
  if (!value || typeof value !== 'object') return fail();
  const rig = value as PoseFaceRig;
  if (rig.version !== 1 || !rig.eyes || typeof rig.eyes !== 'object') return fail();
  if (rig.blink !== undefined && !validBlinkTiming(rig.blink)) return fail();
  const validPoint = (v: unknown): v is Point => Boolean(v && typeof v === 'object' && ['x', 'y'].every(key => {
    const n = (v as Record<string, unknown>)[key]; return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1;
  }));
  for (const side of ['left', 'right'] as const) {
    const e = rig.eyes[side];
    if (!e || typeof e !== 'object') return fail();
    for (const key of ['upper', 'lower', 'closed'] as const) if (!Array.isArray(e[key]) || e[key].length !== 4 || !e[key].every(validPoint)) return fail();
    if (!Array.isArray(e.mask) || e.mask.length < 3 || e.mask.length > 64 || !e.mask.every(validPoint)) return fail();
    if (!Array.isArray(e.skinSamples) || e.skinSamples.length < 3 || e.skinSamples.length > 16 || !e.skinSamples.every(validPoint)) return fail();
    if (!/^#[0-9a-f]{6}$/i.test(e.color) || !['start', 'end'].includes(e.outer)) return fail();
    if (!Number.isFinite(e.lashWidth) || e.lashWidth <= 0 || e.lashWidth > .01 || !Number.isFinite(e.lashLength) || e.lashLength < 0 || e.lashLength > .02) return fail();
    // Both lids must meet at the same painted corners, including full closure.
    for (const i of [0, 3]) for (const c of [e.lower, e.closed]) if (Math.hypot(c[i].x - e.upper[i].x, c[i].y - e.upper[i].y) > 1e-6) return fail();
    const dx = e.upper[3].x - e.upper[0].x, dy = e.upper[3].y - e.upper[0].y;
    if (Math.hypot(dx, dy) < .001) return fail();
    for (const openness of [0, .25, .5, .75, 1]) {
      const { upper, lower } = evaluatePoseEye(e, openness);
      for (let i = 0; i <= 20; i++) {
        const a = at(upper, i / 20), b = at(lower, i / 20);
        if ((b.y - a.y) * dx - (b.x - a.x) * dy < -1e-9) return fail();
      }
    }
  }
  return structuredClone(rig);
}

const mix = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export function evaluatePoseEye(eye: PoseEyeRig, openness: number): { upper: Curve; lower: Curve } {
  const close = 1 - clamp(Number.isFinite(openness) ? openness : 1, 0, 1);
  return {
    upper: eye.upper.map((v, i) => mix(v, eye.closed[i], close ** .85)) as Curve,
    lower: eye.lower.map((v, i) => mix(v, eye.closed[i], close ** 1.35)) as Curve,
  };
}

function at(c: Curve, t: number): Point {
  const s = 1 - t;
  return { x: s ** 3 * c[0].x + 3 * s * s * t * c[1].x + 3 * s * t * t * c[2].x + t ** 3 * c[3].x, y: s ** 3 * c[0].y + 3 * s * s * t * c[1].y + 3 * s * t * t * c[2].y + t ** 3 * c[3].y };
}
function pathCurve(ctx: CanvasRenderingContext2D, c: Curve, width: number, height: number, reverse = false): void {
  const v = reverse ? [...c].reverse() : c;
  ctx.bezierCurveTo(v[1].x * width, v[1].y * height, v[2].x * width, v[2].y * height, v[3].x * width, v[3].y * height);
}

interface SkinPatch { canvas: HTMLCanvasElement; x: number; y: number }
const skinCache = new WeakMap<HTMLImageElement, Map<string, SkinPatch>>();

/** Reconstruct only the eye silhouette using several nearby painted skin samples.
 * The blend retains the original warm/cool shading; it never covers a face box. */
function skinPatch(image: HTMLImageElement, e: PoseEyeRig): SkinPatch {
  let entries = skinCache.get(image);
  if (!entries) { entries = new Map(); skinCache.set(image, entries); }
  const key = JSON.stringify([e.mask, e.skinSamples, e.upper, e.lower]);
  const cached = entries.get(key); if (cached) return cached;
  const w = image.naturalWidth, h = image.naturalHeight;
  const x = Math.floor(Math.min(...e.mask.map(v => v.x * w))) - 1, y = Math.floor(Math.min(...e.mask.map(v => v.y * h))) - 1;
  const width = Math.ceil(Math.max(...e.mask.map(v => v.x * w))) - x + 2, height = Math.ceil(Math.max(...e.mask.map(v => v.y * h))) - y + 2;
  const sample = document.createElement('canvas'); sample.width = w; sample.height = h;
  const source = sample.getContext('2d', { willReadFrequently: true })!; source.drawImage(image, 0, 0);
  const pixels = source.getImageData(0, 0, w, h).data;
  const samples = e.skinSamples.map(v => {
    const sx = Math.round(v.x * w), sy = Math.round(v.y * h);
    let best = Infinity, chosen = (sy * w + sx) * 4;
    // A sample near a fringe or lash must not import its dark pigment into skin.
    // Locate the nearest warm skin pixel inside this eye's registered vicinity.
    for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) {
      const px = clamp(sx + dx, 0, w - 1), py = clamp(sy + dy, 0, h - 1), i = (py * w + px) * 4;
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2], distance = dx * dx + dy * dy;
      if (r > 235 && g > 170 && g < 239 && b > 145 && r > g + 7 && g > b + 4 && pixels[i + 3] > 250 && distance < best) { best = distance; chosen = i; }
    }
    return { x: sx, y: sy, rgb: [pixels[chosen], pixels[chosen + 1], pixels[chosen + 2]] };
  });
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d')!, data = context.createImageData(width, height);
  const aperture = document.createElement('canvas'); aperture.width = width; aperture.height = height;
  const shape = aperture.getContext('2d', { willReadFrequently: true })!;
  shape.translate(-x, -y); shape.beginPath(); shape.moveTo(e.upper[0].x * w, e.upper[0].y * h);
  pathCurve(shape, e.upper, w, h); pathCurve(shape, e.lower, w, h, true); shape.closePath();
  shape.fillStyle = '#fff'; shape.fill(); shape.strokeStyle = '#fff'; shape.lineWidth = 2; shape.stroke();
  const eyePixels = shape.getImageData(0, 0, width, height).data;
  for (let py = 0; py < height; py++) for (let px = 0; px < width; px++) {
    let total = 0; const rgb = [0, 0, 0];
    for (const s of samples) { const weight = 1 / Math.max(4, (x + px - s.x) ** 2 + (y + py - s.y) ** 2); total += weight; for (let c = 0; c < 3; c++) rgb[c] += s.rgb[c] * weight; }
    const offset = (py * width + px) * 4;
    for (let c = 0; c < 3; c++) data.data[offset + c] = rgb[c] / total;
    const original = ((y + py) * w + x + px) * 4, r = pixels[original], g = pixels[original + 1], b = pixels[original + 2];
    const paintedSkin = r > 230 && g > 165 && b > 145 && r > g + 7 && g > b + 4 && g - b < 40;
    // Outside the original eye opening, retain actual skin texture and blush.
    // This also prevents a polygon-shaped change in the painted upper eyelid.
    data.data[offset + 3] = paintedSkin && eyePixels[offset + 3] < 2 ? 0 : 255;
  }
  context.putImageData(data, 0, 0);
  context.globalCompositeOperation = 'destination-in'; context.filter = 'blur(.65px)'; context.beginPath();
  e.mask.forEach((v, i) => i ? context.lineTo(v.x * w - x, v.y * h - y) : context.moveTo(v.x * w - x, v.y * h - y)); context.closePath(); context.fill();
  const patch = { canvas, x, y }; entries.set(key, patch); return patch;
}

export interface AuthoredEyeFrames { blink: HTMLImageElement; blinkHalf?: HTMLImageElement; blinkNarrow?: HTMLImageElement }

/** Preserve painted lashes and lid volume. Each character supplies registered art. */
function drawAuthoredEye(ctx: CanvasRenderingContext2D, image: HTMLImageElement, e: PoseEyeRig, openness: number, gazeX: number, gazeY: number, frames?: AuthoredEyeFrames): void {
  const w=image.naturalWidth,h=image.naturalHeight,open=clamp(openness,0,1);
  if(open<.86 && frames && frames.blink!==image){
    const frame=open>.42 ? frames.blinkHalf : open>.09 ? frames.blinkNarrow : frames.blink;
    if(frame){
      const center=e.mask.reduce((a,p)=>({x:a.x+p.x/e.mask.length,y:a.y+p.y/e.mask.length}),{x:0,y:0});
      ctx.save();ctx.beginPath();e.mask.forEach((p,i)=>{const x=(center.x+(p.x-center.x)*1.2)*w,y=(center.y+(p.y-center.y)*1.2)*h;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();ctx.clip();ctx.drawImage(frame,0,0);ctx.restore();
    }
    return;
  }
  // Move only the iris interior. The original eye outline and lower lid are fixed.
  if(Math.abs(gazeX)+Math.abs(gazeY)<.0001)return;
  const mid=at(e.upper,.5),low=at(e.lower,.5),x=(mid.x+low.x)*.5*w,y=(mid.y+low.y)*.5*h;
  const rx=Math.abs(e.upper[3].x-e.upper[0].x)*w*.22,ry=Math.abs(low.y-mid.y)*h*.40;
  const dx=clamp(gazeX,-1,1)*w/1254*.85,dy=-clamp(gazeY,-1,1)*h/1254*.55;
  ctx.save();ctx.beginPath();ctx.ellipse(x,y,rx,Math.max(1,ry),0,0,Math.PI*2);ctx.clip();ctx.drawImage(image,dx,dy);ctx.restore();
}

/** A pose's painted mouth already has a meaningful neutral expression. */
function drawMouth(ctx: CanvasRenderingContext2D, image: HTMLImageElement, project: Project, pose: Parameters): void {
  if (Math.abs(pose.mouthOpen) + Math.abs(pose.mouthSmile) < .0001) return;
  const box = project.rig.mouth, width = image.naturalWidth, height = image.naturalHeight;
  const x = box.x * width, y = box.y * height, w = box.width * width, h = box.height * height;
  ctx.save(); ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w * .52, h * .52, 0, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x + w / 2, y + h / 2); ctx.scale(1 + clamp(pose.mouthSmile, -1, 1) * .045, 1 + clamp(pose.mouthOpen, 0, 1) * .10);
  ctx.drawImage(image, x, y, w, h, -w / 2, -h / 2, w, h); ctx.restore();
}

export function drawCalibratedPoseFace(ctx: CanvasRenderingContext2D, image: HTMLImageElement, project: Project, pose: Parameters, frames?: AuthoredEyeFrames): void {
  const rig = project.faceRig ?? inferLegacyPoseFaceRig(project);
  if (rig) {
    drawAuthoredEye(ctx, image, rig.eyes.left, pose.eyeOpenLeft, pose.eyeX, pose.eyeY, frames);
    drawAuthoredEye(ctx, image, rig.eyes.right, pose.eyeOpenRight, pose.eyeX, pose.eyeY, frames);
  }
  drawMouth(ctx, image, project, pose);
}
