import { CharacterPlayer, type PlayerOptions } from '../core/player';
import { validateProject, parameterDefinitions, type Project, type Parameters, type ParameterId } from '../core/model';
import { applyMotionPreset } from '../core/motions';
import { findMotionScript } from '../core/motion-scripts';
export { CharacterPlayer } from '../core/player';
export type { PlayerOptions, RenderOptions } from '../core/player';
export { createDefaultProject, validateProject, parameterDefinitions, evaluatePose } from '../core/model';
export type { Project, Parameters, ParameterId, Layer, LayerVariant, Lighting, Point, Rect, Track } from '../core/model';
export { builtInScripts, playbackDuration } from '../core/motion-scripts';
export type { MotionScript, MotionStep, ObjectCue } from '../core/motion-scripts';
export { createExampleProject, characterExamples } from '../core/examples';
export { applyMotionPreset, motionNames } from '../core/motions';

/** Rebase bundled /assets/ URLs; user data URLs and external URLs are preserved. */
export function resolveProjectAssets(project: Project, assetBaseUrl: string): Project {
  if (!assetBaseUrl.trim()) throw new Error('assetBaseUrl must not be empty');
  const result = structuredClone(project);
  const prefix = assetBaseUrl.replace(/\/$/, '') + '/';
  const resolve = (src: string) => src.startsWith('/assets/') ? prefix + src.slice('/assets/'.length) : src;
  for (const [key, value] of Object.entries(result.assets)) if (value) (result.assets as Record<string, string>)[key] = resolve(value);
  result.layers = result.layers.map(layer => ({ ...layer, ...(layer.src ? { src: resolve(layer.src) } : {}), ...(layer.waveSrc ? { waveSrc: resolve(layer.waveSrc) } : {}),
    ...(layer.variants ? { variants: layer.variants.map(variant => ({ ...variant, src: resolve(variant.src) })) } : {}),
  }));
  return validateProject(result);
}

export function validateParameterOverrides(values: Partial<Parameters>): Partial<Parameters> {
  const result: Partial<Parameters> = {};
  for (const [key, value] of Object.entries(values)) {
    const definition = parameterDefinitions.find(item => item.id === key);
    if (!definition || typeof value !== 'number' || !Number.isFinite(value) || value < definition.min || value > definition.max) throw new RangeError(`Invalid motion parameter: ${key}`);
    result[key as ParameterId] = value;
  }
  return result;
}

export interface MotionControllerOptions extends PlayerOptions {
  assetBaseUrl?: string;
  onFrame?: (time: number, fps: number) => void;
  onError?: (error: Error) => void;
}

/** Browser controller with explicit loading, parameter validation and cleanup. */
export class MotionController {
  private disposed = false;
  private constructor(private readonly player: CharacterPlayer, private project: Project) {}

  static async create(canvas: HTMLCanvasElement, project: Project, options: MotionControllerOptions = {}): Promise<MotionController> {
    const { assetBaseUrl, onFrame, onError, ...playerOptions } = options;
    const validated = assetBaseUrl ? resolveProjectAssets(validateProject(project), assetBaseUrl) : validateProject(project);
    if (playerOptions.parameters) validateParameterOverrides(playerOptions.parameters);
    const player = new CharacterPlayer(canvas, validated, { onFrame, onError });
    try {
      player.setOptions({ ...playerOptions, playing: false });
      await player.load();
      player.seek(0);
      if (playerOptions.playing !== false) player.play();
      return new MotionController(player, validated);
    } catch (error) { player.dispose(); throw error; }
  }

  private assertActive(): void { if (this.disposed) throw new Error('MotionController has been disposed'); }
  play(): void { this.assertActive(); this.player.play(); }
  pause(): void { this.assertActive(); this.player.pause(); }
  seek(seconds: number): void { this.assertActive(); if (!Number.isFinite(seconds)) throw new RangeError('Time must be finite'); this.player.seek(seconds); }
  setParameters(values: Partial<Parameters>): void { this.assertActive(); this.player.setOptions({ parameters: validateParameterOverrides(values) }); }
  clearParameters(): void { this.assertActive(); this.player.setOptions({ parameters: undefined }); }
  setMotion(name: string): void {
    this.assertActive();
    this.project = applyMotionPreset(this.project, name);
    this.player.setProject(this.project); this.player.setOptions({ parameters: undefined }); this.player.seek(0);
  }
  setMotionScript(id?: string): void {
    this.assertActive();
    if (id && !findMotionScript(this.project, id)) throw new Error(`未知動作腳本：${id}`);
    const { activeMotionScriptId: _previous, ...project } = this.project;
    this.project = id ? { ...project, activeMotionScriptId: id } : project;
    this.player.setProject(this.project); this.player.setOptions({ parameters: undefined }); this.player.seek(0);
  }
  getFrame(): ReturnType<CharacterPlayer['getFrame']> { this.assertActive(); return this.player.getFrame(); }
  getProject(): Project { this.assertActive(); return structuredClone(this.project); }
  capture(): Promise<Blob> { this.assertActive(); return this.player.capture(); }
  dispose(): void { if (!this.disposed) { this.disposed = true; this.player.dispose(); } }
}
