import { createDefaultProject, type Project } from './model';
import { motionTracks } from './motion-presets';

export { motionNames, motionSpecs } from './motion-presets';

export function applyMotionPreset(project: Project, name: string): Project {
  if (!Object.hasOwn(motionTracks, name)) throw new Error(`未知動畫：${name}`);
  const tracks = structuredClone(motionTracks[name]);
  const { activeMotionScriptId: _active, ...base } = project;
  return { ...base, parameters: createDefaultProject().parameters, timeline: { duration: 6, fps: project.timeline.fps, tracks } };
}
