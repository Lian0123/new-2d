import type { Layer, Parameters, Project } from './model';

export interface ObjectCue {
  layerId: string;
  visible?: boolean;
  variant?: string;
  x?: number;
  y?: number;
  rotation?: number;
}

export interface MotionStep {
  motion: string;
  seconds: number;
  wind?: number;
  objects: ObjectCue[];
}

export interface MotionScript {
  id: string;
  name: string;
  steps: MotionStep[];
}

export const maxScripts = 20;
export const maxScriptSteps = 12;

export const builtInScripts: readonly MotionScript[] = [
  { id: 'greeting', name: '招呼與微笑', steps: [
    { motion: '揮手招呼', seconds: 4, objects: [] },
    { motion: '眨眼微笑', seconds: 3, objects: [] },
  ] },
  { id: 'breeze', name: '微風中的對話', steps: [
    { motion: '風吹衣襬', seconds: 4, wind: .85, objects: [] },
    { motion: '開心說話', seconds: 4, wind: .45, objects: [] },
    { motion: '點頭回應', seconds: 3, objects: [] },
  ] },
];

export function findMotionScript(project: Project, id = project.activeMotionScriptId): MotionScript | undefined {
  if (!id) return undefined;
  const saved = project.motionScripts?.find(script => script.id === id);
  if (saved) return saved;
  return builtInScripts.find(script => script.id === id);
}

export function playbackDuration(project: Project): number {
  const script = findMotionScript(project);
  return script ? script.steps.reduce((duration, step) => duration + step.seconds, 0) : project.timeline.duration;
}

export function motionStepAt(script: MotionScript, seconds: number): { step: MotionStep; index: number; progress: number } {
  let elapsed = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  for (const [index, step] of script.steps.entries()) {
    if (elapsed < step.seconds || index === script.steps.length - 1) return { step, index, progress: Math.min(1, elapsed / step.seconds) };
    elapsed -= step.seconds;
  }
  throw new Error('動作腳本至少需要一個步驟');
}

export function objectLayersAt(project: Project, seconds: number): Layer[] {
  const script = findMotionScript(project);
  if (!script) return project.layers;
  const { step, progress } = motionStepAt(script, seconds);
  if (!step.objects.length) return project.layers;
  const envelope = Math.sin(progress * Math.PI) ** 2;
  const cues = new Map(step.objects.map(cue => [cue.layerId, cue]));
  return project.layers.map(layer => {
    const cue = cues.get(layer.id);
    if (!cue) return layer;
    return {
      ...layer,
      visible: cue.visible ?? layer.visible,
      variant: cue.variant ?? layer.variant,
      x: layer.x + (cue.x ?? 0) * envelope,
      y: layer.y + (cue.y ?? 0) * envelope,
      rotation: layer.rotation + (cue.rotation ?? 0) * envelope,
    };
  });
}

/** Wind changes smoothly across steps, including the loop boundary. */
export function scriptWind(script: MotionScript, index: number, progress: number, fallback: Parameters['windStrength']): number {
  const current = script.steps[index].wind;
  const previous = script.steps[(index + script.steps.length - 1) % script.steps.length].wind;
  const next = script.steps[(index + 1) % script.steps.length].wind;
  const center = current ?? fallback;
  const neighbor = (progress < .5 ? previous : next) ?? fallback;
  const factor = Math.min(1, Math.min(progress, 1 - progress) * 8);
  return center + ((neighbor - center) / 2) * (1 - factor * factor * (3 - 2 * factor));
}
