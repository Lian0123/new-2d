import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { characterExamples, createExampleProject } from '../src/core/examples';
import { handAnchor } from '../src/core/arm-rig';

const size = 1254;
const root = 'public/assets/characters';
type Shape = (x: number, y: number) => number;
type Pixel = [number, number, number, number];
const rgba = { width: size, height: size, channels: 4 as const };
const index = (x: number, y: number) => (y * size + x) * 4;
const pixel = (data: Buffer, x: number, y: number): Pixel => {
  const i = index(x, y);
  return [data[i], data[i + 1], data[i + 2], data[i + 3]];
};
const read = (path: string) => sharp(path).ensureAlpha().raw().toBuffer();
const save = (data: Buffer, path: string) => sharp(data, { raw: rgba }).png().toFile(path);
const ellipse = (cx: number, cy: number, rx: number, ry: number, slope = 0): Shape =>
  (x, y) => Math.hypot((x - cx) / rx, (y - cy - (x - cx) * slope) / ry);
const bounded = (value: number) => Math.max(0, Math.min(1, value));

const hanaShapes = {
  eyeLeft: ellipse(571, 262, 45, 29, -.08),
  eyeRight: ellipse(689, 246, 48, 31, -.23),
  mouth: ellipse(626, 330, 32, 22, -.1),
};

function split(source: Buffer, select: (x: number, y: number) => boolean) {
  const layer = Buffer.alloc(source.length);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = index(x, y);
    if (source[i + 3] && select(x, y)) { source.copy(layer, i, i, i + 4); source.fill(0, i, i + 4); }
  }
  return layer;
}

/** Rotate around the registered joint while keeping the original canvas. */
function rotateLimb(source: Buffer, cx: number, cy: number, degrees: number) {
  const result = Buffer.alloc(source.length);
  const angle = degrees * Math.PI / 180;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sx = cx + (x - cx) * cos + (y - cy) * sin;
    const sy = cy + (y - cy) * cos - (x - cx) * sin;
    const ax = Math.floor(sx), ay = Math.floor(sy), u = sx - ax, v = sy - ay;
    const samples = [[ax, ay, (1 - u) * (1 - v)], [ax + 1, ay, u * (1 - v)], [ax, ay + 1, (1 - u) * v], [ax + 1, ay + 1, u * v]];
    let alpha = 0, r = 0, g = 0, b = 0;
    for (const [px, py, weight] of samples) {
      if (px < 0 || py < 0 || px >= size || py >= size) continue;
      const i = index(px, py), coverage = source[i + 3] * weight;
      alpha += coverage; r += source[i] * coverage; g += source[i + 1] * coverage; b += source[i + 2] * coverage;
    }
    if (alpha < .5) continue;
    const i = index(x, y);
    result[i] = Math.round(r / alpha); result[i + 1] = Math.round(g / alpha); result[i + 2] = Math.round(b / alpha); result[i + 3] = Math.round(alpha);
  }
  return result;
}

function polygon(vertices: [number, number][]) {
  return (x: number, y: number) => {
    let inside = false;
    for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
      const [ax, ay] = vertices[i], [bx, by] = vertices[j];
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
    }
    return inside;
  };
}


const mouthShapes: Record<string, [number, number, number, number, number]> = {
  hana: [626, 330, 32, 22, -.1],
  sakura: [610, 251, 17, 12, .28],
  aoi: [641, 248, 13, 7, .41],
  yuzuki: [619, 268, 23, 10, -.43],
  rin: [631, 246, 20, 12, -.36],
};

function contour(vertices: [number, number][]): Shape {
  const inside = polygon(vertices);
  return (x, y) => {
    let distance = Infinity;
    for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
      const [ax, ay] = vertices[i], [bx, by] = vertices[j];
      const dx = bx - ax, dy = by - ay;
      const t = bounded(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
      distance = Math.min(distance, Math.hypot(x - ax - dx * t, y - ay - dy * t));
    }
    return 1 + distance * (inside(x, y) ? -.065 : .065) - .17;
  };
}

// Sample around the boundary of each cut to reconstruct continuous skin.
function cutFeature(source: Buffer, base: Buffer, frames: Record<string, Buffer>, shape: Shape, centerX: number, centerY: number) {
  const layers = Object.fromEntries(Object.keys(frames).map(name => [name, Buffer.alloc(source.length)]));
  const samples: { x: number; y: number; color: Pixel }[] = [];
  for (let n = 0; n < 48; n++) {
    const angle = n * Math.PI / 24;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    for (let distance = 3; distance < 100; distance++) {
      const x = Math.round(centerX + dx * distance), y = Math.round(centerY + dy * distance);
      if (shape(x, y) < 1.025) continue;
      const color = pixel(source, x, y);
      if (color[3] < 240 || color[0] < 186 || color[0] - color[1] < 7 || color[1] - color[2] < 0) continue;
      samples.push({ x, y, color });
      break;
    }
  }
  for (let y = Math.round(centerY) - 65; y <= centerY + 65; y++) for (let x = Math.round(centerX) - 65; x <= centerX + 65; x++) {
    const distance = shape(x, y);
    if (distance >= 1) continue;
    const i = index(x, y);
    if (source[i + 3] < 250) continue;
    const coverage = bounded((1 - distance) / .19);
    let r = 0, g = 0, b = 0, total = 0;
    for (const sample of samples) {
      const weight = 1 / (12 + (sample.x - x) ** 2 + (sample.y - y) ** 2) ** 1.35;
      r += weight * sample.color[0]; g += weight * sample.color[1]; b += weight * sample.color[2]; total += weight;
    }
    // The original feature is fully replaced inside the feathered outer rim.
    [r, g, b].forEach((color, c) => {
      if (total) base[i + c] = Math.round(source[i + c] * (1 - coverage) + color / total * coverage);
    });
    for (const [name, frame] of Object.entries(frames)) {
      for (let c = 0; c < 3; c++) layers[name][i + c] = Math.round(source[i + c] * (1 - coverage) + frame[i + c] * coverage);
      layers[name][i + 3] = source[i + 3];
    }
  }
  return layers;
}

for (const { id } of characterExamples) {
  const project = createExampleProject(id);
  const hana = id === 'hana';
  const output = `${root}/objects/${id}`;
  await mkdir(output, { recursive: true });
  const sourcePath = hana ? `${root}/hana/parts-v3/body.png` : `${root}/examples/parts/${id}/head.png`;
  const source = await read(sourcePath), base = Buffer.from(source);
  const closed = await read('public' + project.assets.blink);
  const half = project.assets.blinkHalf ? await read('public' + project.assets.blinkHalf) : Buffer.from(source);
  if (hana) {
    // Hana's original portrait ends at the thighs.
    const left = split(base, (x, y) => y > 1020 && x < (y < 1180 ? 628 : 628 - (y - 1180) * .25));
    const right = split(base, (_x, y) => y > 1020);
    await save(left, `${output}/legLeft.png`);
    await save(right, `${output}/legRight.png`);
  }
  for (const feature of ['eyeLeft', 'eyeRight', 'mouth'] as const) {
    const rect = project.rig[feature];
    let cx = (rect.x + rect.width / 2) * size, cy = (rect.y + rect.height / 2) * size;
    const mouth = feature === 'mouth';
    const eye = mouth ? undefined : project.faceRig?.eyes[feature === 'eyeLeft' ? 'left' : 'right'];
    const mask = eye?.mask;
    if (mask) {
      cx = mask.reduce((sum, p) => sum + p.x * size, 0) / mask.length;
      cy = mask.reduce((sum, p) => sum + p.y * size, 0) / mask.length;
    }
    if (hana && !mouth) [cx, cy] = feature === 'eyeLeft' ? [571, 262] : [689, 246];
    if (mouth) [cx, cy] = mouthShapes[id];
    const shape = mouth ? ellipse(...mouthShapes[id]) : hana ? hanaShapes[feature] : contour(mask!.map(point => [point.x * size, point.y * size]));
    let alternate: Buffer;
    if (mouth) {
      alternate = hana ? await read('public' + project.assets.talk) : Buffer.from(source);
      if (!hana) {
        for (let y = Math.round(cy) - 28; y <= cy + 28; y++) for (let x = Math.round(cx) - 28; x <= cx + 28; x++) {
          const amount = bounded((.98 - shape(x, y)) * 2.6);
          const axis = cy + (x - cx) * mouthShapes[id][4];
          const sampleY = y - (y - axis) * amount * (id === 'aoi' ? .55 : .32);
          const from = Math.floor(sampleY), weight = sampleY - from;
          const dest = index(x, y), top = index(x, from), bottom = index(x, from + 1);
          for (let c = 0; c < 3; c++) alternate[dest + c] = Math.round(source[top + c] * (1 - weight) + source[bottom + c] * weight);
        }
      }
    } else {
      alternate = closed;
      if (hana) {
        // Intermediate lid frame, keeping the corners aligned to the resting eye.
        for (let y = cy - 34; y <= cy + 34; y++) for (let x = cx - 45; x <= cx + 45; x++) {
          if (shape(x, y) > .9) continue;
          const pivot = cy + 5 - (x - cx) * (feature === 'eyeRight' ? .23 : .08);
          const sampleY = Math.round(pivot + (y - pivot) * 1.7);
          const frame = Math.abs(sampleY - pivot) < 26 ? source : closed;
          const from = frame === source ? sampleY : y;
          frame.copy(half, index(x, y), index(x, from), index(x, from) + 4);
        }
      }
    }
    const frames = mouth ? { [feature]: source, 'mouth-alt': alternate } : {
      [feature]: source, [`${feature}-half`]: half, [`${feature}-closed`]: alternate,
    };
    const layers = cutFeature(source, base, frames, shape, cx, cy);
    for (const [name, data] of Object.entries(layers)) await save(data, `${output}/${name}.png`);
  }
  await save(base, `${output}/head-base.png`);
  if (id === 'yuzuki') {
    const book = await read(`${root}/examples/parts/yuzuki/book-hands.png`);
    const left = polygon([[553,551],[570,544],[598,534],[608,541],[605,550],[627,551],[648,559],[646,565],[630,567],[635,571],[616,580],[589,588],[554,592]]);
    const right = polygon([[776,542],[795,540],[795,574],[788,584],[760,576],[735,568],[730,561],[737,553],[748,551],[751,545]]);
    await save(split(book, left), `${output}/handLeft.png`);
    await save(split(book, right), `${output}/handRight.png`);
    await save(book, `${output}/book.png`);
  }
  for (const layer of project.layers.filter(layer => layer.variants?.some(variant => variant.id === 'color'))) {
    const variant = layer.variants!.find(variant => variant.id === 'color')!;
    await sharp('public' + layer.src).modulate({ hue: id === 'rin' ? 76 : 105, saturation: 1.15 }).png().toFile('public' + variant.src);
  }
  for (const layer of project.layers.filter(layer => layer.variants?.some(variant => variant.id === 'pose'))) {
    const variant = layer.variants!.find(variant => variant.id === 'pose')!;
    const role = layer.part ?? layer.posePart!;
    if (hana && role === 'handLeft') continue; // The same right-hand sprite mirrors at runtime.
    const hand = role.startsWith('hand');
    const x = hana && hand ? handAnchor.x : layer.pivot!.x * size;
    const y = hana && hand ? handAnchor.y : layer.pivot!.y * size;
    const angle = (role.endsWith('Left') ? -1 : 1) * (hand ? 8 : hana ? 2.5 : 4);
    await save(rotateLimb(await read('public' + layer.src), x, y, angle), 'public' + variant.src);
  }
}
