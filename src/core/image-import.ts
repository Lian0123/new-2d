import type { Layer, Project } from './model';

export const imageImportLimits = { files: 20, fileBytes: 10 * 1024 * 1024, batchBytes: 30 * 1024 * 1024, edge: 4096, pixels: 16_777_216, batchPixels: 40_000_000, projectBytes: 55 * 1024 * 1024 } as const;
export type ImagePlacement = 'registered' | 'contain' | 'native';
export interface ImportImage { id: string; name: string; size: number; width: number; height: number; data: string }
export interface ImportCandidate { id: string; name: string; size: number; image?: ImportImage; error?: string }
type RasterType = 'image/png' | 'image/jpeg' | 'image/webp';

/** Check magic bytes before decoding; SVG and renamed executable files never reach a canvas. */
export function inspectRaster(bytes: Uint8Array): { type: RasterType; width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (start: number, count: number) => String.fromCharCode(...bytes.subarray(start, start + count));
  let width = 0, height = 0, type: RasterType;
  if (bytes.length >= 33 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value) && view.getUint32(8) === 13 && ascii(12, 4) === 'IHDR') {
    type = 'image/png'; width = view.getUint32(16); height = view.getUint32(20);
  } else if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') {
    type = 'image/webp';
    for (let at = 12; at + 8 <= bytes.length;) {
      const chunk = ascii(at, 4), length = view.getUint32(at + 4, true), start = at + 8;
      if (start + length > bytes.length) throw new Error('WebP 檔案不完整');
      if (chunk === 'VP8X' && length >= 10) { if (bytes[start] & 0x02) throw new Error('請先將動態 WebP 轉為靜態圖片'); width = 1 + bytes[start + 4] + bytes[start + 5] * 256 + bytes[start + 6] * 65536; height = 1 + bytes[start + 7] + bytes[start + 8] * 256 + bytes[start + 9] * 65536; break; }
      if (chunk === 'VP8L' && length >= 5 && bytes[start] === 0x2f) { const bits = view.getUint32(start + 1, true); width = (bits & 0x3fff) + 1; height = ((bits >>> 14) & 0x3fff) + 1; break; }
      if (chunk === 'VP8 ' && length >= 10 && bytes[start + 3] === 0x9d && bytes[start + 4] === 0x01 && bytes[start + 5] === 0x2a) { width = view.getUint16(start + 6, true) & 0x3fff; height = view.getUint16(start + 8, true) & 0x3fff; break; }
      at = start + length + (length % 2);
    }
  } else if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    type = 'image/jpeg';
    let at = 2;
    while (at + 4 <= bytes.length) {
      if (bytes[at++] !== 0xff) break;
      while (bytes[at] === 0xff) at++;
      const marker = bytes[at++];
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (at + 2 > bytes.length) break;
      const length = view.getUint16(at);
      if (length < 2 || at + length > bytes.length) break;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker) && length >= 7) { height = view.getUint16(at + 3); width = view.getUint16(at + 5); break; }
      at += length;
    }
  } else throw new Error('僅接受 PNG、JPEG、WebP 圖檔（不支援 SVG、GIF 或改副檔名的檔案）');
  validateImageDimensions(width, height);
  return { type, width, height };
}

export function validateImageDimensions(width: number, height: number): void {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new Error('無法讀取圖片尺寸，檔案可能已損毀');
  if (width > imageImportLimits.edge || height > imageImportLimits.edge || width * height > imageImportLimits.pixels) throw new Error('圖片需在 4096 × 4096 與 16 MP 以內');
}

export function validateImportBatch(files: readonly { size: number }[]): void {
  if (!files.length) throw new Error('請選擇至少一張圖片');
  if (files.length > imageImportLimits.files) throw new Error('每批最多匯入 20 張圖片');
  if (files.some(file => !Number.isFinite(file.size) || file.size <= 0 || file.size > imageImportLimits.fileBytes)) throw new Error('每張圖片需大於 0 且不超過 10 MiB');
  if (files.reduce((total, file) => total + file.size, 0) > imageImportLimits.batchBytes) throw new Error('整批圖片合計不得超過 30 MiB');
}

export function imagePlacementRect(image: { width: number; height: number }, canvas: { width: number; height: number }, placement: ImagePlacement) {
  if (placement === 'registered' && (image.width !== canvas.width || image.height !== canvas.height)) throw new Error(`共用畫布需要每張圖片都是 ${canvas.width} × ${canvas.height}，請改用等比縮放或原始尺寸置中`);
  const scale = placement === 'contain' ? Math.min(canvas.width / image.width, canvas.height / image.height) : 1;
  const width = image.width * scale, height = image.height * scale;
  return { x: (canvas.width - width) / 2, y: (canvas.height - height) / 2, width, height };
}

/** No mutation: caller commits this result once, so Undo removes the complete batch. */
export function appendImportedLayers(project: Project, images: readonly ImportImage[]): Project {
  if (!images.length) throw new Error('沒有可匯入的圖片');
  if (project.layers.length + images.length > 100) throw new Error('專案最多 100 個圖層，請先移除部分圖層');
  const ids = new Set(project.layers.map(layer => layer.id));
  const layers: Layer[] = images.map(image => {
    if (ids.has(image.id)) throw new Error('圖片識別碼重複，請重新選擇檔案');
    if (image.data.length > 30_000_000) throw new Error(`${image.name} 轉換後過大，請縮小圖片後再匯入`);
    ids.add(image.id);
    return { id: image.id, name: image.name.replace(/\.(?:png|jpe?g|webp)$/i, '').slice(0, 200) || '未命名圖片', kind: 'custom', visible: true, locked: false, opacity: 1, x: 0, y: 0, rotation: 0, scale: 1, src: image.data };
  });
  const next = { ...project, layers: [...project.layers, ...layers] };
  if (new TextEncoder().encode(JSON.stringify(next)).byteLength > imageImportLimits.projectBytes) throw new Error('加入後的專案超過 55 MiB，請縮小圖片或分批整理圖層');
  return next;
}

export async function readImportCandidates(files: readonly File[]): Promise<ImportCandidate[]> {
  validateImportBatch(files);
  let pixels = 0;
  const candidates: ImportCandidate[] = [];
  for (const file of files) {
    const candidate: ImportCandidate = { id: crypto.randomUUID(), name: file.name, size: file.size };
    try {
      const metadata = inspectRaster(new Uint8Array(await file.arrayBuffer()));
      if (pixels + metadata.width * metadata.height > imageImportLimits.batchPixels) throw new Error('整批解碼面積超過 40 MP，請移除此張或減少圖片');
      pixels += metadata.width * metadata.height;
      const data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).replace(/^data:[^;]*;/, `data:${metadata.type};`)); reader.onerror = () => reject(new Error('圖片讀取失敗')); reader.readAsDataURL(file); });
      const image = new Image(); image.src = data; await image.decode();
      validateImageDimensions(image.naturalWidth, image.naturalHeight);
      // JPEG EXIF orientation may swap width and height; actual decoded dimensions govern placement.
      candidate.image = { ...candidate, width: image.naturalWidth, height: image.naturalHeight, data };
    } catch (error) { candidate.error = error instanceof Error ? error.message : '圖片無法解碼'; }
    candidates.push(candidate);
  }
  return candidates;
}

/** Register every custom layer on the project canvas; pixel positioning is explicit and deterministic. */
export async function normalizeImportImages(images: readonly ImportImage[], canvas: Project['canvas'], placement: ImagePlacement): Promise<ImportImage[]> {
  if (canvas.width * canvas.height > imageImportLimits.pixels) throw new Error('匯入畫布需在 16 MP 以內，請先縮小專案畫布');
  const surface = document.createElement('canvas'); surface.width = canvas.width; surface.height = canvas.height;
  const context = surface.getContext('2d'); if (!context) throw new Error('瀏覽器無法建立圖片畫布');
  const result: ImportImage[] = [];
  let encodedBytes = 0;
  for (const entry of images) {
    const rect = imagePlacementRect(entry, canvas, placement);
    const image = new Image(); image.src = entry.data; await image.decode();
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, rect.x, rect.y, rect.width, rect.height);
    const data = surface.toDataURL('image/png');
    if (data.length > 30_000_000) throw new Error(`${entry.name} 轉換後過大，請縮小圖片後再匯入`);
    encodedBytes += Math.ceil(data.length * .75);
    if (encodedBytes > 40 * 1024 * 1024) throw new Error('轉換後的圖片合計超過 40 MiB，請縮小圖片或減少本批數量');
    result.push({ ...entry, width: canvas.width, height: canvas.height, data });
  }
  surface.width = 0; surface.height = 0;
  return result;
}
