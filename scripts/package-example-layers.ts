/**
 * Reproduce the example characters' object layers without repainting the art.
 * Run: node --import tsx scripts/package-example-layers.ts
 *
 * Registered polygons follow each painting's actual pose and clothing. Earlier
 * masks own overlaps. Outline pixels outside all masks join the nearest object.
 * A painted source pixel belongs to exactly one PNG, including antialiased edges.
 * No whole-illustration duplicates, inferred hidden surfaces or placeholder PNGs.
 */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { examplePosePartDefinitions } from '../src/core/pose-parts';

type Polygon = readonly (readonly [number, number])[];
type Mask = { id: string; polygons: readonly Polygon[] };
const mask = (id: string, ...polygons: Polygon[]): Mask => ({ id, polygons });

// Pixel-space landmarks registered individually on the original 1254px art.
// Multiple polygons in a mask represent disconnected visible sections belonging
// to the same object, such as hair interrupted by a sleeve or an occluded stool.
const masks: Record<string, Mask[]> = {
  sakura: [
    mask('hand-left', [[531,207],[539,212],[551,237],[555,239],[557,230],[566,239],[568,252],[576,264],[575,278],[563,294],[551,304],[527,293],[532,274],[529,262],[531,252],[525,238],[518,223],[522,214]]),
    mask('hand-right', [[801,501],[817,501],[835,516],[850,520],[866,518],[882,529],[887,546],[881,557],[869,551],[851,550],[835,550],[820,543],[807,545],[791,532],[788,518]]),
    mask('arm-left', [[525,291],[546,301],[550,313],[533,333],[523,349],[515,373],[508,394],[488,408],[462,415],[446,407],[446,391],[459,367],[477,347],[498,328],[511,309]]),
    mask('sleeve-right', [[660,298],[680,298],[701,313],[718,340],[731,360],[739,384],[749,407],[734,421],[711,421],[691,414],[677,405],[660,384],[650,355],[648,324]]),
    mask('arm-right', [[687,407],[710,416],[731,416],[744,439],[764,463],[785,487],[803,505],[796,523],[780,518],[757,504],[734,488],[717,469],[703,448],[695,430]]),
    mask('head', [[500,98],[731,98],[750,188],[725,236],[688,262],[654,275],[649,292],[608,298],[593,282],[577,267],[568,242],[553,214],[531,218],[509,230],[498,204]]),
    mask('hair-back', [[493,218],[523,217],[536,242],[534,269],[525,284],[511,298],[501,307],[492,285]], [[723,199],[777,226],[792,275],[775,311],[742,336],[710,333],[684,315],[655,314],[648,294],[652,276],[686,263],[718,243]]),
    mask('leg-front', [[610,680],[704,687],[685,739],[666,784],[650,823],[646,861],[625,907],[592,968],[577,1001],[597,1005],[613,1069],[578,1123],[494,1140],[477,1110],[521,1050],[547,997],[567,945],[581,890],[590,844],[587,808]]),
    mask('leg-back', [[568,700],[611,700],[600,774],[650,816],[679,846],[707,912],[745,962],[780,980],[789,1031],[773,1078],[720,1108],[688,1104],[696,1065],[704,1023],[713,980],[688,930],[665,888],[649,857],[638,820],[613,784],[590,765]]),
    mask('skirt', [[552,477],[590,476],[623,488],[654,476],[682,481],[706,489],[740,501],[780,521],[812,540],[849,548],[887,549],[924,586],[945,620],[925,663],[891,700],[844,738],[780,784],[710,784],[644,764],[578,780],[523,770],[482,741],[445,713],[431,667],[436,628],[464,591],[493,561],[510,528],[531,506]]),
    mask('torso', [[490,286],[720,286],[720,490],[490,490]]),
  ],
  aoi: [
    mask('hand-left', [[569,474],[582,460],[596,453],[610,445],[626,447],[640,455],[658,466],[659,474],[648,475],[638,468],[627,464],[643,476],[639,482],[626,478],[610,474],[596,483],[584,494],[567,498]]),
    mask('hand-right', [[772,557],[786,557],[794,580],[802,596],[810,614],[808,636],[798,651],[792,643],[792,628],[786,643],[780,632],[783,614],[775,603],[770,582]]),
    mask('head', [[578,131],[683,130],[715,163],[719,209],[702,246],[684,267],[675,286],[667,291],[654,276],[639,267],[619,270],[601,266],[582,246],[579,219],[569,195]]),
    mask('cape', [[541,279],[571,272],[595,277],[626,288],[646,294],[665,299],[688,309],[714,326],[735,351],[769,388],[770,405],[753,426],[727,431],[710,404],[699,378],[674,351],[644,329],[615,322],[594,353],[576,374],[549,381],[525,380],[504,390],[482,402],[487,377],[506,346],[521,313]]),
    mask('arm-left', [[520,372],[543,376],[567,371],[578,405],[575,438],[583,461],[571,477],[568,498],[543,501],[518,499],[501,486],[487,468],[485,451],[495,431],[507,411]]),
    mask('arm-right', [[721,401],[735,422],[750,447],[769,466],[783,480],[785,499],[781,523],[792,556],[773,568],[756,548],[748,520],[733,494],[724,464],[718,437]]),
    mask('leg-left', [[576,694],[653,710],[651,744],[637,778],[630,816],[625,852],[615,918],[603,969],[604,1019],[627,1097],[627,1119],[568,1116],[535,1080],[538,1001],[549,964],[545,909],[539,851],[543,812],[561,782],[578,754]]),
    mask('leg-right', [[654,717],[727,714],[716,800],[718,847],[731,895],[749,963],[761,990],[769,1047],[809,1098],[819,1124],[790,1131],[735,1115],[709,1089],[701,1025],[696,992],[673,946],[657,898],[646,859],[646,829],[654,786]]),
    mask('skirt', [[605,487],[632,478],[659,492],[681,507],[710,478],[723,501],[738,552],[760,602],[792,650],[836,691],[837,712],[812,731],[769,748],[717,754],[682,745],[641,732],[597,747],[556,746],[509,733],[472,715],[471,691],[491,648],[512,603],[531,555],[556,520],[578,498]]),
    mask('hair-back', [[385,95],[643,95],[643,135],[608,148],[578,173],[579,216],[583,251],[569,275],[540,280],[521,313],[505,345],[484,385],[485,409],[500,431],[487,455],[499,489],[545,504],[557,535],[530,552],[478,551],[435,527],[405,485],[389,422]]),
    mask('torso', [[570,258],[715,265],[744,350],[733,449],[736,514],[682,511],[638,495],[577,494],[568,401]]),
  ],
  yuzuki: [
    mask('book-hands', [[603,498],[625,496],[652,506],[676,516],[706,526],[731,512],[765,500],[800,496],[802,507],[790,532],[786,547],[790,568],[780,584],[761,584],[739,577],[711,576],[689,574],[664,578],[644,581],[619,586],[594,587],[578,588],[565,581],[559,569],[565,547],[577,536],[591,533]]),
    mask('head', [[505,105],[689,105],[714,167],[717,231],[688,253],[666,267],[659,291],[645,304],[610,302],[597,294],[576,285],[558,271],[546,255],[525,270],[510,259],[505,222]]),
    mask('hair-left', [[530,276],[548,312],[529,326],[506,326],[492,346],[482,372],[476,406],[474,443],[472,476],[474,510],[488,548],[482,564],[459,560],[435,531],[410,510],[405,473],[422,429],[438,390],[459,354],[481,325],[507,306]], [[560,298],[590,304],[606,326],[608,350],[619,373],[625,402],[612,432],[593,445],[584,469],[560,480],[548,465],[557,449],[555,426],[534,413],[535,395],[548,375],[550,351],[544,332]]),
    mask('hair-right', [[677,220],[706,234],[704,267],[728,291],[757,315],[788,341],[809,362],[821,394],[814,419],[833,442],[833,474],[813,493],[831,515],[814,542],[795,552],[786,534],[791,512],[779,496],[781,472],[782,446],[767,419],[777,393],[766,376],[748,361],[719,352],[687,346],[669,323],[668,294],[669,266]]),
    mask('arm-left', [[501,323],[519,326],[538,352],[547,385],[548,420],[548,455],[555,489],[565,512],[578,534],[565,550],[558,574],[572,590],[547,600],[519,603],[495,593],[480,575],[473,550],[472,518],[478,485],[474,452],[477,411],[481,370]]),
    mask('arm-right', [[714,344],[742,343],[764,353],[777,380],[781,417],[779,451],[777,480],[782,511],[792,530],[794,555],[792,582],[780,584],[776,568],[774,546],[765,528],[755,517],[742,514],[727,501],[724,477],[725,446],[723,408],[716,377]]),
    mask('leg-right', [[701,760],[738,737],[770,756],[786,801],[812,850],[834,896],[845,900],[857,930],[874,976],[890,1005],[937,1034],[950,1064],[928,1077],[878,1072],[835,1053],[816,1024],[795,974],[785,934],[783,918],[757,885],[728,840],[709,804]]),
    mask('leg-left', [[675,796],[704,781],[724,829],[747,876],[762,927],[779,968],[791,1024],[827,1082],[833,1114],[795,1123],[748,1111],[720,1080],[708,1027],[708,978],[709,941],[690,887],[673,843]]),
    mask('skirt', [[552,586],[605,575],[666,569],[714,567],[763,577],[794,595],[816,646],[836,694],[853,744],[894,783],[906,799],[882,824],[878,861],[888,885],[869,911],[829,926],[804,934],[778,948],[752,953],[727,967],[696,975],[653,974],[617,957],[572,944],[531,922],[514,895],[508,850],[514,805],[520,768],[510,740],[495,716],[503,674],[510,637],[530,606]]),
    mask('seat', [[453,717],[512,709],[532,731],[543,771],[528,813],[518,920],[647,930],[654,1009],[624,1014],[622,957],[527,959],[516,1019],[514,1088],[479,1088],[482,1001],[469,996],[455,1035],[431,1034],[443,961],[454,910],[462,849],[471,800],[466,763],[450,758]]),
    mask('torso', [[486,316],[579,308],[660,306],[719,345],[775,351],[792,505],[795,597],[553,600],[516,644],[502,716],[458,722],[441,701],[455,653],[465,602],[484,571],[473,512],[475,435]]),
  ],
  rin: [
    mask('hand-left', [[455,225],[473,204],[489,196],[515,186],[537,177],[556,170],[573,166],[579,173],[562,188],[557,197],[552,208],[534,218],[511,220],[491,232],[477,240]]),
    mask('hand-right', [[911,531],[932,536],[955,538],[974,530],[987,527],[986,536],[968,547],[987,547],[998,543],[1002,549],[990,559],[979,563],[987,576],[979,583],[966,578],[955,565],[946,562],[929,559],[910,550],[901,545]]),
    mask('head', [[542,107],[680,107],[702,142],[706,177],[692,190],[683,217],[669,241],[648,262],[631,270],[611,263],[585,250],[575,229],[563,203],[543,204],[536,179]]),
    mask('hair-back', [[530,142],[555,143],[551,184],[568,215],[577,243],[603,261],[612,277],[586,281],[556,276],[536,263],[530,233],[526,200]], [[680,118],[719,148],[738,183],[745,213],[732,242],[709,264],[676,273],[661,268],[666,247],[682,226],[695,205],[697,175]]),
    mask('arm-left', [[434,212],[460,214],[476,240],[494,256],[524,272],[553,270],[576,282],[568,314],[548,336],[532,355],[517,376],[479,380],[443,367],[414,345],[390,322],[382,297],[386,267],[398,239],[413,227]]),
    mask('arm-right', [[740,324],[764,344],[785,372],[809,393],[826,418],[853,441],[879,447],[898,465],[908,488],[905,509],[922,529],[917,552],[899,562],[883,550],[856,549],[827,542],[805,528],[790,507],[777,482],[771,455],[763,425],[753,395],[744,366]]),
    mask('leg-raised', [[374,605],[409,567],[458,563],[483,588],[492,614],[517,627],[551,634],[568,642],[599,714],[585,723],[539,698],[492,670],[471,656],[450,689],[412,707],[381,701],[372,675]]),
    mask('leg-standing', [[637,788],[691,791],[689,842],[679,894],[664,950],[668,980],[693,1034],[710,1101],[720,1139],[673,1150],[630,1137],[598,1105],[591,1068],[598,1034],[610,995],[617,959],[619,901],[627,845]]),
    mask('trousers-raised', [[608,416],[641,422],[665,439],[670,471],[657,502],[650,531],[661,568],[683,604],[694,645],[694,681],[681,717],[667,746],[645,754],[610,745],[581,720],[568,693],[558,657],[544,627],[536,592],[538,550],[547,511],[569,472],[587,439]]),
    mask('trousers-standing', [[664,436],[697,444],[720,464],[730,503],[730,553],[735,605],[745,659],[760,714],[778,774],[785,791],[754,805],[713,810],[672,802],[638,800],[622,796],[630,755],[657,720],[675,679],[670,640],[652,602],[637,560],[636,520],[643,479]]),
    mask('torso', [[570,267],[624,263],[688,281],[735,303],[758,342],[764,418],[771,509],[775,561],[736,528],[705,486],[666,440],[612,417],[574,441],[524,468],[480,483],[453,465],[449,424],[489,381],[538,344]]),
  ],
};

function inside(x: number, y: number, polygon: Polygon): boolean {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
}

function distanceToOutline(x: number, y: number, polygon: Polygon): number {
  let distance = Infinity;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j], dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / Math.max(1, dx * dx + dy * dy)));
    distance = Math.min(distance, (x - a[0] - dx * t) ** 2 + (y - a[1] - dy * t) ** 2);
  }
  return distance;
}

function ownerAt(x: number, y: number, extractionMasks: Mask[]): string {
  const containing = extractionMasks.find(extraction => extraction.polygons.some(polygon => inside(x, y, polygon)));
  if (containing) return containing.id;
  let owner = 'torso', nearest = Infinity;
  // Original silhouette antialiasing can extend beyond a hand-registered cut.
  // Give these remaining pixels to the nearest object's outline, so hiding a
  // leg or hand also hides its outside edge rather than leaving a torso ghost.
  for (const extraction of extractionMasks) for (const polygon of extraction.polygons) {
    const distance = distanceToOutline(x, y, polygon);
    if (distance < nearest) { nearest = distance; owner = extraction.id; }
  }
  return owner;
}

const report: Record<string, unknown> = {};
const audit = path.resolve('docs/qa/pose-quality/layers');
await mkdir(audit, { recursive: true });
for (const [id, definitions] of Object.entries(examplePosePartDefinitions)) {
  const sourcePath = path.resolve('public/assets/characters/examples', `${id}.png`);
  const { data: source, info } = await sharp(sourcePath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.equal(info.width, 1254); assert.equal(info.height, 1254); assert.equal(info.channels, 4);
  const output = path.resolve('public/assets/characters/examples/parts', id);
  await mkdir(output, { recursive: true });
  const buffers = new Map(definitions.map(definition => [definition.id, Buffer.alloc(source.length)]));
  const counts = new Map(definitions.map(definition => [definition.id, 0]));
  const labels = new Int16Array(info.width * info.height).fill(-1);
  const definitionIds = definitions.map(definition => definition.id);
  for (const extraction of masks[id]) assert.ok(buffers.has(extraction.id), `${id}/${extraction.id}: unknown part`);
  let painted = 0;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    const pixel = y * info.width + x, offset = pixel * 4;
    if (!source[offset + 3]) continue;
    const owner = ownerAt(x + .5, y + .5, masks[id]);
    source.copy(buffers.get(owner)!, offset, offset, offset + 4);
    counts.set(owner, counts.get(owner)! + 1);
    labels[pixel] = definitionIds.indexOf(owner);
    painted++;
  }
  const reconstructed = Buffer.alloc(source.length);
  const parts: Record<string, unknown>[] = [];
  const previews: sharp.OverlayOptions[] = [];
  for (const definition of definitions) {
    const buffer = buffers.get(definition.id)!;
    const count = counts.get(definition.id)!;
    assert.ok(count > 1500, `${id}/${definition.id}: empty or insignificant object layer (${count} pixels)`);
    assert.ok(count < painted * .5, `${id}/${definition.id}: part contains most of the illustration`);
    for (let i = 0; i < buffer.length; i += 4) if (buffer[i + 3]) {
      assert.equal(reconstructed[i + 3], 0, `${id}: overlapping source pixel`);
      buffer.copy(reconstructed, i, i, i + 4);
    }
    await sharp(buffer, { raw: { width: info.width, height: info.height, channels: 4 } }).png({ compressionLevel: 9 }).toFile(path.join(output, `${definition.id}.png`));
    parts.push({ id: definition.id, role: definition.role, paintedPixels: count, paintedShare: Number((count / painted).toFixed(4)) });
    const points = masks[id].find(extraction => extraction.id === definition.id)!.polygons.flat();
    const left = Math.max(0, Math.floor(Math.min(...points.map(point => point[0]))) - 18);
    const top = Math.max(0, Math.floor(Math.min(...points.map(point => point[1]))) - 18);
    const right = Math.min(info.width, Math.ceil(Math.max(...points.map(point => point[0]))) + 18);
    const bottom = Math.min(info.height, Math.ceil(Math.max(...points.map(point => point[1]))) + 18);
    const thumbnail = await sharp(buffer, { raw: { width: info.width, height: info.height, channels: 4 } }).extract({ left, top, width: right - left, height: bottom - top }).resize(236, 236, { fit: 'contain', background: '#e8e2d6' }).png().toBuffer();
    const index = definitions.indexOf(definition), tileX = index % 4 * 256, tileY = Math.floor(index / 4) * 278;
    previews.push({ input: thumbnail, left: tileX + 10, top: tileY + 8 });
    previews.push({ input: Buffer.from(`<svg width="256" height="30"><text x="128" y="21" text-anchor="middle" font-family="sans-serif" font-size="15" fill="#24313e">${definition.id}</text></svg>`), left: tileX, top: tileY + 246 });
  }
  for (let i = 0; i < source.length; i += 4) if (!source[i + 3]) source.fill(0, i, i + 4);
  assert.deepEqual(reconstructed, source, `${id}: layer partition must reconstruct every RGBA pixel exactly`);
  // A color map makes polygon registration easy to visually audit and revise.
  const colors = ['#d85356','#6aa9d4','#86af68','#d7ad58','#b486cd','#74c4b3','#da8fbc','#7389d0','#bd9a7c','#98bf44','#e68b43'];
  const colorBuffer = Buffer.alloc(source.length);
  for (let pixel = 0; pixel < labels.length; pixel++) if (labels[pixel] >= 0) {
    const hex = colors[labels[pixel] % colors.length].slice(1);
    colorBuffer[pixel * 4] = parseInt(hex.slice(0, 2), 16); colorBuffer[pixel * 4 + 1] = parseInt(hex.slice(2, 4), 16); colorBuffer[pixel * 4 + 2] = parseInt(hex.slice(4, 6), 16); colorBuffer[pixel * 4 + 3] = source[pixel * 4 + 3];
  }
  await sharp(colorBuffer, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toFile(path.join(audit, `${id}-objects.png`));
  await sharp({ create: { width: 1024, height: 834, channels: 4, background: '#e8e2d6' } }).composite(previews).png().toFile(path.join(audit, `${id}-parts.png`));
  report[id] = { width: info.width, height: info.height, layerCount: definitions.length, paintedPixels: painted, disjoint: true, originalReconstruction: 'pixel-exact RGBA', parts };
  console.log(`${id}: ${definitions.length} nonempty object layers, ${painted} source pixels, exact reconstruction.`);
}
await writeFile(path.join(audit, 'report.json'), JSON.stringify(report, null, 2) + '\n');
