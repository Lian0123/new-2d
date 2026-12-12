import type { Layer, Project } from './model';

const directory = (id: string) => `/assets/characters/objects/${id}/`;
const objectPath = (id: string, filename: string) => directory(id) + filename + '.png';

function limbVariant(id: string, layer: Layer): Layer {
  const role = layer.part ?? layer.posePart ?? '';
  const bundled = layer.src?.startsWith(directory(id)) || layer.src?.startsWith(id === 'hana' ? '/assets/characters/hana/parts-v3/' : `/assets/characters/examples/parts/${id}/`);
  if (!bundled || layer.variants?.length || !/^(hand|leg)(Left|Right)$/.test(role)) return layer;
  const hand = role.startsWith('hand');
  const file = id === 'hana' && hand ? 'hand' : layer.id;
  return { ...layer, variants: [{ id: 'pose', name: hand ? '手腕微轉' : '腿部微轉', src: objectPath(id, file + '-pose') }] };
}

export function characterFaceLayers(id: string, rig: Project['rig']): Layer[] {
  return (['eyeLeft', 'eyeRight', 'mouth'] as const).map(feature => {
    const rect = rig[feature];
    const mouth = feature === 'mouth';
    return {
      id: `feature-${feature}`, name: { eyeLeft: '左眼', eyeRight: '右眼', mouth: '嘴巴' }[feature],
      kind: mouth ? 'mouth' : 'eyes', feature, featureFrame: { ...rect }, src: objectPath(id, feature),
      variants: mouth ? [{ id: 'expression', name: '張嘴', src: objectPath(id, 'mouth-alt') }] : [
        { id: 'half', name: '半閉眼', src: objectPath(id, feature + '-half') },
        { id: 'closed', name: '閉眼', src: objectPath(id, feature + '-closed') },
      ],
      pivot: { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
      visible: true, locked: false, opacity: 1, x: 0, y: 0, rotation: 0, scale: 1,
    };
  });
}

export function withCharacterObjects(project: Project, id: string): Project {
  const face = characterFaceLayers(id, project.rig).map(layer => {
    const old = project.layers.find(item => !item.feature && item.kind === layer.kind);
    if (!old) return layer;
    const { visible, locked, opacity, x, y, rotation, scale } = old;
    return { ...layer, visible, locked, opacity, x, y, rotation, scale };
  });
  const layers = project.layers.flatMap((original): Layer[] => {
    if (id === 'hana' && (original.kind === 'eyes' || original.kind === 'mouth')) return [];
    if (original.part === 'body') {
      const legs = (['legLeft', 'legRight'] as const).map((part, index): Layer => ({
        ...original, id: part, part, name: index === 0 ? '左腿（畫面內）' : '右腿（畫面內）', src: objectPath(id, part),
        pivot: { x: (index === 0 ? 525 : 754) / 1254, y: 1085 / 1254 },
      }));
      return [...legs.map(layer => limbVariant(id, layer)), { ...original, name: '頭部與皮膚底圖', src: objectPath(id, 'head-base') }, ...face];
    }
    if (original.posePart === 'head') return [{ ...original, src: objectPath(id, 'head-base') }, ...face];
    if (id === 'yuzuki' && original.posePart === 'prop') {
      return [{ ...original, name: '書本', src: objectPath(id, 'book') }, ...(['handLeft', 'handRight'] as const).map((posePart, index): Layer => ({
        ...original, id: `yuzuki-${posePart}`, kind: 'arm', name: index === 0 ? '左手掌（握書）' : '右手掌（握書）',
        src: objectPath(id, posePart), posePart, pivot: { x: (index === 0 ? 583 : 778) / 1254, y: 554 / 1254 },
      })).map(layer => limbVariant(id, layer))];
    }
    const isClothing = original.part === 'skirt' || original.posePart === 'skirt' || original.id === 'aoi-cape';
    const originalClothing = original.src?.startsWith(id === 'hana' ? '/assets/characters/hana/parts-v3/' : `/assets/characters/examples/parts/${id}/`);
    if (!isClothing || !originalClothing || original.variants?.length) return [limbVariant(id, original)];
    const name = original.src!.split('/').at(-1)!.slice(0, -4);
    return [{ ...original, kind: 'clothing', variants: [{ id: 'color', name: '替換色', src: objectPath(id, name + '-color') }] }];
  });
  return { ...project, layers };
}
