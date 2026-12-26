import type { FurnitureItem } from '../types/domain';
import { getItemMaterialName } from './textures';

const INSTANCABLE_PRIMITIVES = new Set(['cube', 'plane', 'cylinder', 'sphere', 'cone', 'torus']);
const INSTANCABLE_FURNITURE = new Set([
  'rug',
  'nightstand',
  'cabinet',
  'tv-stand',
  'wardrobe',
  'table',
  'coffee-table',
  'desk',
  'console-table',
  'side-table',
  'chair',
  'stool',
  'bench',
]);

export interface InstancedGroup {
  key: string;
  items: FurnitureItem[];
}

export interface PartitionInstancingResult {
  instancedGroups: InstancedGroup[];
  individualItems: FurnitureItem[];
}

function isInstancable(item: FurnitureItem): boolean {
  if (
    item.type === 'custom-model' ||
    item.customModelId ||
    item.type === 'custom-build' ||
    item.customBuild
  ) {
    return false;
  }
  return item.isPrimitive
    ? INSTANCABLE_PRIMITIVES.has(item.type)
    : INSTANCABLE_FURNITURE.has(item.type);
}

function getBatchKey(item: FurnitureItem): string {
  const w = Math.round((Number(item.width) || 0) * 10) / 10;
  const d = Math.round((Number(item.depth) || 0) * 10) / 10;
  const h = Math.round((Number(item.height) || 0) * 10) / 10;
  const rot = Math.round(Number(item.textureRotation) || 0) % 360;
  const wrap = item.textureWrapMode === 'mirror' ? 'm' : 'r';
  const rep = item.textureRepeat || 2;
  const bump = item.textureBumpScale !== undefined ? item.textureBumpScale : 'def';
  const matKey = item.customTextureId
    ? `custom:${item.customTextureId}:r${rep}:a${rot}:${wrap}:b${bump}`
    : `mat:${getItemMaterialName(item) || 'solid'}:r${rep}:a${rot}:${wrap}:b${bump}`;
  const rough = item.roughness !== undefined ? item.roughness : 'def';
  const metal = item.metalness !== undefined ? item.metalness : 'def';
  const cc = item.textureClearcoat || 0;
  const transp = item.transparent ? `t:${item.opacity ?? 1}` : 'op:1';
  return `${item.isPrimitive ? 'p' : 'f'}|${item.type}|${w}x${d}x${h}|${matKey}|${rough}|${metal}|c${cc}|${transp}`;
}

/**
 * Splits furniture items into instanced batches (count >= 2, not selected,
 * not colliding) and individual items rendered with full Furniture3D.
 */
export function partitionFurnitureForInstancing(
  furniture: FurnitureItem[],
  selectedSet: Set<string | number>,
  collidingIds: Set<string | number>
): PartitionInstancingResult {
  const buckets = new Map<string, FurnitureItem[]>();
  const individualItems: FurnitureItem[] = [];

  for (const item of furniture) {
    if (selectedSet.has(item.id) || collidingIds.has(item.id) || !isInstancable(item)) {
      individualItems.push(item);
      continue;
    }
    const key = getBatchKey(item);
    let list = buckets.get(key);
    if (!list) {
      list = [];
      buckets.set(key, list);
    }
    list.push(item);
  }

  const instancedGroups: InstancedGroup[] = [];
  for (const [key, items] of buckets.entries()) {
    if (items.length >= 2) {
      instancedGroups.push({ key, items });
    } else {
      individualItems.push(items[0]);
    }
  }

  return { instancedGroups, individualItems };
}
