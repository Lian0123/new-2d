import { createDefaultProject, type Project } from './model';
import { poseProfiles } from './pose-rig';
import { poseFaceProfiles } from './pose-face';
import { withCharacterObjects } from './character-objects';
import { createExamplePoseLayers } from './pose-parts';

export const characterExamples = [
  { id: 'hana', name: '花音', english: 'Hana', pose: '正面 · 分層動畫', style: '月光禮服', src: '/assets/characters/hana/neutral.png', layered: true },
  { id: 'sakura', name: '櫻咲', english: 'Sakura', pose: '側身比耶', style: '甜美舞台服', src: '/assets/characters/examples/sakura.png', layered: true },
  { id: 'aoi', name: '蒼月', english: 'Aoi', pose: '叉腰站姿', style: '幻想冒險裝', src: '/assets/characters/examples/aoi.png', layered: true },
  { id: 'yuzuki', name: '柚月', english: 'Yuzuki', pose: '坐姿閱讀', style: '溫柔日常服', src: '/assets/characters/examples/yuzuki.png', layered: true },
  { id: 'rin', name: '凜音', english: 'Rin', pose: '抬腿敬禮', style: '活力街頭服', src: '/assets/characters/examples/rin.png', layered: true },
] as const;

/** Present the gesture that the painted pose can actually perform. */
export function exampleMotionLabel(id: string | undefined, motion: string): string {
  const gestures: Record<string, Record<string, string>> = {
    sakura: { '揮手招呼': '提裙致意', '左手招呼': '比耶招呼', '雙手歡迎': '舞台致意' },
    aoi: { '揮手招呼': '輕身招呼', '左手招呼': '叉腰招呼', '雙手歡迎': '站姿歡迎' },
    yuzuki: { '揮手招呼': '捧書招呼', '左手招呼': '閱讀回應', '雙手歡迎': '捧書微笑' },
    rin: { '揮手招呼': '伸手招呼', '左手招呼': '敬禮招呼', '雙手歡迎': '活力致意' },
  };
  return (id && gestures[id]?.[motion]) || motion;
}

export function createExampleProject(id: string): Project {
  const example = characterExamples.find(item => item.id === id);
  if (!example) throw new Error(`未知角色範例：${id}`);
  if (id === 'hana') return createDefaultProject();
  const base = createDefaultProject();
  const profile = poseProfiles[id];
  return withCharacterObjects({
    ...base, id: `example-${id}-v2`, name: `${example.name} · ${example.pose}`, renderMode: 'pose',
    canvas: { width: 1254, height: 1254 },
    assets: { neutral: example.src, blink: `/assets/characters/examples/expressions-v3/${id}/closed.png`, blinkHalf: `/assets/characters/examples/expressions-v3/${id}/half.png`, blinkNarrow: `/assets/characters/examples/expressions-v3/${id}/narrow.png`, talk: example.src, wave: example.src },
    layers: createExamplePoseLayers(id),
    poseRig: structuredClone(profile.motion), rig: structuredClone(profile.rig),
    faceRig: structuredClone(poseFaceProfiles[id]),
    settings: { autoBlink: true, idleMotion: true, pointerTracking: false },
    mesh: { columns: 32, rows: 40, offsets: Array.from({ length: 33 * 41 }, () => ({ x: 0, y: 0 })) },
    timeline: { duration: 6, fps: 30, tracks: [] },
  }, id);
}

export function findCharacterExample(project: Project) {
  return characterExamples.find(item => project.assets.neutral === item.src || project.id === `example-${item.id}-v1` || project.id === `example-${item.id}-v2`);
}

export function createAnimatedExampleProject(id: string): Project {
  return createExampleProject(id);
}
