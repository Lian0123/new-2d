import { createAnimatedExampleProject } from '../core/examples';
import { applyMotionPreset } from '../core/motions';
import type { Project } from '../core/model';
import { resolveProjectAssets } from '../sdk';

// Only bundled public assets are rebased; data URLs and user URLs stay intact.
export function demoAsset(source: string): string {
  return source.startsWith('/assets/') ? `${import.meta.env.BASE_URL}${source.slice(1)}` : source;
}

export function createDemoProject(character: string, motion: string): Project {
  const project = applyMotionPreset(createAnimatedExampleProject(character), motion);
  return resolveProjectAssets(project, demoAsset('/assets/'));
}
