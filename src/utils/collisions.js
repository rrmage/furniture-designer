import { getItemPolygon } from './measure';

// Collision warnings while dragging furniture.
// Footprints are the items' true rotated rectangles on the floor plan (in cm).

// Flat items that are meant to sit underneath other furniture.
const NON_BLOCKING_TYPES = new Set(['rug', 'plane']);

// Minimum overlap area (cm²) that counts as a collision. Items that merely
// touch along an edge (common after rounding or rotation) have zero or
// near-zero intersection area and should not trigger a warning.
export const MIN_OVERLAP_AREA = 0.5;

export const isCollisionCandidate = (item) =>
  Boolean(item) && !NON_BLOCKING_TYPES.has(item.type);

const signedPolygonArea = (polygon) => {
  let sum = 0;
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
};

export const polygonArea = (polygon) =>
  polygon && polygon.length >= 3 ? Math.abs(signedPolygonArea(polygon)) : 0;

// Clip a convex polygon by the interior half-planes of another convex polygon
// (Sutherland–Hodgman). Both polygons must use the corner order returned by
// getItemPolygon() (positive signed area in floor-plan coordinates).
export function clipConvexPolygons(subject, clip) {
  let output = subject;
  for (let i = 0; i < clip.length && output.length > 0; i += 1) {
    const edgeStart = clip[i];
    const edgeEnd = clip[(i + 1) % clip.length];
    const ex = edgeEnd.x - edgeStart.x;
    const ey = edgeEnd.y - edgeStart.y;
    const side = (p) => ex * (p.y - edgeStart.y) - ey * (p.x - edgeStart.x);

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

// Intersection polygon of two items' footprints (empty array when they don't overlap).
export function getItemOverlapPolygon(itemA, itemB) {
  if (!itemA || !itemB) return [];
  return clipConvexPolygons(getItemPolygon(itemA), getItemPolygon(itemB));
}

export function getItemOverlapArea(itemA, itemB) {
  return polygonArea(getItemOverlapPolygon(itemA, itemB));
}

// Collisions caused by the items currently being dragged (`draggingIds`):
// every pair is (dragged item, stationary item), so members of the same dragged
// group are never compared with each other. Returns the overlap polygons (for
// drawing on the 2D plan), the ids that should be highlighted, the names of the
// stationary items that are hit and the total overlap area in cm².
export function findDragCollisions(furniture, draggingIds) {
  const dragging = new Set(Array.isArray(draggingIds) ? draggingIds : []);
  const pairs = [];
  const collidingIds = new Set();
  const empty = { pairs, collidingIds, names: [], totalArea: 0 };
  if (dragging.size === 0 || !Array.isArray(furniture) || furniture.length < 2) {
    return empty;
  }

  const moving = [];
  const stationary = [];
  for (const item of furniture) {
    if (!isCollisionCandidate(item)) continue;
    if (dragging.has(item.id)) moving.push(item);
    else stationary.push(item);
  }
  if (moving.length === 0 || stationary.length === 0) return empty;

  const polygons = new Map();
  const polygonFor = (item) => {
    if (!polygons.has(item.id)) polygons.set(item.id, getItemPolygon(item));
    return polygons.get(item.id);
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

  const hitIds = new Set();
  const names = [];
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
