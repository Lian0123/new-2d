import type { Layer, Point } from './model';

/** Visible painted objects, kept separate from Hana's reconstructed animation parts. */
export type ExamplePosePartRole = 'head' | 'hair' | 'torso' | 'armLeft' | 'armRight' | 'handLeft' | 'handRight' | 'skirt' | 'legLeft' | 'legRight' | 'prop' | 'seat';
export interface ExamplePosePartDefinition {
  id: string;
  name: string;
  role: ExamplePosePartRole;
  pivot: Point;
}

const part = (id: string, name: string, role: ExamplePosePartRole, x: number, y: number): ExamplePosePartDefinition => ({ id, name, role, pivot: { x: x / 1254, y: y / 1254 } });

/**
 * All PNGs share the original 1254 × 1254 registration. The extraction uses
 * complementary masks, so the neutral composite retains every painted pixel.
 * These expose visible surfaces only: connected objects must share a continuous
 * deformation, since the illustration does not contain hidden joint surfaces.
 */
export const examplePosePartDefinitions: Record<string, readonly ExamplePosePartDefinition[]> = {
  sakura: [
    part('leg-back', '後側腿與鞋', 'legRight', 626, 715),
    part('leg-front', '前側腿與鞋', 'legLeft', 651, 705),
    part('skirt', '多層裙襬', 'skirt', 618, 488),
    part('torso', '胸衣與腰飾', 'torso', 609, 361),
    part('hair-back', '後側捲髮', 'hair', 651, 226),
    part('arm-left', '比耶側手臂與袖口', 'armLeft', 532, 329),
    part('sleeve-right', '提裙側澎袖', 'armRight', 682, 325),
    part('arm-right', '提裙側前臂', 'armRight', 704, 408),
    part('hand-left', '比耶手掌', 'handLeft', 548, 292),
    part('hand-right', '提裙手掌與腕飾', 'handRight', 812, 523),
    part('head', '頭部、臉與前髮', 'head', 626, 270),
  ],
  aoi: [
    part('hair-back', '馬尾與長髮', 'hair', 590, 164),
    part('leg-left', '左腿與長靴', 'legLeft', 615, 717),
    part('leg-right', '右腿與長靴', 'legRight', 687, 723),
    part('skirt', '百褶裙與垂飾', 'skirt', 662, 475),
    part('torso', '上衣、束腰與腰帶', 'torso', 663, 363),
    part('cape', '肩披風', 'torso', 619, 292),
    part('arm-left', '叉腰側袖子', 'armLeft', 548, 366),
    part('hand-left', '叉腰手掌', 'handLeft', 578, 480),
    part('arm-right', '下垂側袖子與護腕', 'armRight', 725, 384),
    part('hand-right', '下垂手掌', 'handRight', 779, 567),
    part('head', '頭部、臉與前髮', 'head', 640, 262),
  ],
  yuzuki: [
    part('seat', '木椅與椅腳', 'seat', 511, 739),
    part('leg-left', '左腿與短靴', 'legLeft', 691, 801),
    part('leg-right', '交疊右腿與短靴', 'legRight', 731, 762),
    part('skirt', '坐姿長裙', 'skirt', 647, 589),
    part('torso', '上衣與針織外套', 'torso', 637, 380),
    part('hair-left', '左側長髮與捲髮', 'hair', 559, 291),
    part('hair-right', '右側長髮與緞帶', 'hair', 679, 280),
    part('arm-left', '左側閱讀袖子', 'armLeft', 513, 371),
    part('arm-right', '右側閱讀袖子', 'armRight', 755, 373),
    part('book-hands', '書本與雙手握持組', 'prop', 678, 554),
    part('head', '頭部、臉與前髮', 'head', 616, 287),
  ],
  rin: [
    part('leg-raised', '抬起的小腿與球鞋', 'legLeft', 562, 666),
    part('leg-standing', '支撐小腿與球鞋', 'legRight', 661, 800),
    part('trousers-raised', '抬腿側褲管', 'skirt', 613, 469),
    part('trousers-standing', '支撐側褲管', 'skirt', 664, 470),
    part('torso', '上衣與外套前襟', 'torso', 657, 350),
    part('hair-back', '短髮外側髮束', 'hair', 638, 168),
    part('arm-left', '敬禮側外套袖', 'armLeft', 559, 298),
    part('arm-right', '伸展側外套袖', 'armRight', 761, 379),
    part('hand-left', '敬禮手掌', 'handLeft', 472, 228),
    part('hand-right', '伸展手掌', 'handRight', 911, 547),
    part('head', '頭部、臉與前髮', 'head', 630, 264),
  ],
};

/** A new editable layer object is returned for every visible painted object. */
export function createExamplePoseLayers(id: string): Layer[] {
  return (examplePosePartDefinitions[id] ?? []).map(definition => ({
    id: `${id}-${definition.id}`,
    name: definition.name,
    kind: definition.role === 'hair' ? 'hair' : definition.role === 'skirt' ? 'clothing' : definition.role.startsWith('arm') || definition.role.startsWith('hand') ? 'arm' : 'character',
    posePart: definition.role,
    src: `/assets/characters/examples/parts/${id}/${definition.id}.png`,
    pivot: { ...definition.pivot },
    visible: true, locked: false, opacity: 1, x: 0, y: 0, rotation: 0, scale: 1,
  }));
}
