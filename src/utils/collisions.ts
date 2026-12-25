import type { FurnitureItem, Point2D, Rotation3D } from '../types/domain';
import { getItemPolygon } from './measure';

// Collision warnings while dragging furniture.
// Footprints are the items' true rotated rectangles on the floor plan (in cm).

const NON_BLOCKING_TYPES = new Set(['rug', 'plane']);

export const MIN_OVERLAP_AREA = 0.5;

export interface PolygonBoxItem {
  x: number;
  y: number;
  width: number;
  depth: number;
  rotation?: Rotation3D | number;
  type?: string;
}

export interface CollisionPair {
  movingId: string | number;
  otherId: string | number;
  movingName: string;
  otherName: string;
  area: number;
  polygon: Point2D[];
}

export interface DragCollisionsResult {
  pairs: CollisionPair[];
  collidingIds: Set<string | number>;
  names: string[];
  totalArea: number;
}

export const isCollisionCandidate = (item: { type?: string } | null | undefined): boolean =>
  Boolean(item) && !NON_BLOCKING_TYPES.has(item!.type || '');

const signedPolygonArea = (polygon: Point2D[]): number => {
  let sum = 0;
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
};

export const polygonArea = (polygon: Point2D[] | null | undefined): number =>
  polygon && polygon.length >= 3 ? Math.abs(signedPolygonArea(polygon)) : 0;

export function clipConvexPolygons(subject: Point2D[], clip: Point2D[]): Point2D[] {
  let output = subject;
  for (let i = 0; i < clip.length && output.length > 0; i += 1) {
    const edgeStart = clip[i];
    const edgeEnd = clip[(i + 1) % clip.length];
    const ex = edgeEnd.x - edgeStart.x;
    const ey = edgeEnd.y - edgeStart.y;
    const side = (p: Point2D) => ex * (p.y - edgeStart.y) - ey * (p.x - edgeStart.x);

    const input = output;
    output = [];
    for (let j = 0; j < input.length; j += 1) {
      const current = input[j];
      const previous = input[(j + input.length - 1) % input.length];
      const currentSide = side(current);
      const previousSide = side(previous);
      const currentInside = currentSide >= -1e-9;
      const previousInside = previousSide >= -1e-9;

      if (currentInside !== previousInside) {
        const denominator = previousSide - currentSide;
        const t = Math.abs(denominator) > 1e-12 ? previousSide / denominator : 0;
        output.push({
          x: previous.x + (current.x - previous.x) * t,
          y: previous.y + (current.y - previous.y) * t,
        });
      }
      if (currentInside) output.push(current);
    }
  }
  return output;
}

export function getItemOverlapPolygon(
  itemA: PolygonBoxItem | null | undefined,
  itemB: PolygonBoxItem | null | undefined
): Point2D[] {
  if (!itemA || !itemB) return [];
  return clipConvexPolygons(getItemPolygon(itemA), getItemPolygon(itemB));
}

export function getItemOverlapArea(
  itemA: PolygonBoxItem | null | undefined,
  itemB: PolygonBoxItem | null | undefined
): number {
  return polygonArea(getItemOverlapPolygon(itemA, itemB));
}

export function findDragCollisions(
  furniture: FurnitureItem[],
  draggingIds: Array<string | number>
): DragCollisionsResult {
  const dragging = new Set(Array.isArray(draggingIds) ? draggingIds : []);
  const pairs: CollisionPair[] = [];
  const collidingIds = new Set<string | number>();
  const empty: DragCollisionsResult = { pairs, collidingIds, names: [], totalArea: 0 };
  if (dragging.size === 0 || !Array.isArray(furniture) || furniture.length < 2) {
    return empty;
  }

  const moving: FurnitureItem[] = [];
  const stationary: FurnitureItem[] = [];
  for (const item of furniture) {
    if (!isCollisionCandidate(item)) continue;
    if (dragging.has(item.id)) moving.push(item);
    else stationary.push(item);
  }
  if (moving.length === 0 || stationary.length === 0) return empty;

  const polygons = new Map<string | number, Point2D[]>();
  const polygonFor = (item: FurnitureItem) => {
    if (!polygons.has(item.id)) polygons.set(item.id, getItemPolygon(item));
    return polygons.get(item.id)!;
  };

  for (const movingItem of moving) {
    const movingPolygon = polygonFor(movingItem);
    for (const otherItem of stationary) {
      const polygon = clipConvexPolygons(movingPolygon, polygonFor(otherItem));
      const area = polygonArea(polygon);
      if (area < MIN_OVERLAP_AREA) continue;
      collidingIds.add(movingItem.id);
      collidingIds.add(otherItem.id);
      pairs.push({
        movingId: movingItem.id,
        otherId: otherItem.id,
        movingName: movingItem.name || 'Item',
        otherName: otherItem.name || 'Item',
        area,
        polygon,
      });
    }
  }

  pairs.sort((a, b) => b.area - a.area || a.otherName.localeCompare(b.otherName));

  const hitIds = new Set<string | number>();
  const names: string[] = [];
  let totalArea = 0;
  for (const pair of pairs) {
    totalArea += pair.area;
    if (!hitIds.has(pair.otherId)) {
      hitIds.add(pair.otherId);
      names.push(pair.otherName);
    }
  }

  return { pairs, collidingIds, names, totalArea };
}
