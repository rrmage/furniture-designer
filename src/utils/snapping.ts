import type { FurnitureItem, Point2D, Room, Rotation3D } from '../types/domain';
import { getItemPolygon } from './measure';
import { isPartitionItem } from './architecture';

export type SnapGuideKind = 'wall' | 'flush' | 'edge' | 'center';

export interface SnapGuide {
  axis: 'x' | 'y';
  coord: number;
  start: number;
  end: number;
  kind: SnapGuideKind;
  label?: string;
}

export interface SnapTargetItem {
  id: string | number;
  x: number;
  y: number;
  width: number;
  depth: number;
  rotation?: Rotation3D | number;
}

export interface SmartSnapOptions {
  item: SnapTargetItem;
  rawX: number;
  rawY: number;
  rooms: Room[];
  furniture: FurnitureItem[];
  excludeIds?: Array<string | number>;
  gridSize: number;
  snapToGrid: boolean;
  smartSnap: boolean;
  bypassSnap?: boolean;
  threshold?: number;
}

export interface SmartSnapResult {
  x: number;
  y: number;
  snappedX: boolean;
  snappedY: boolean;
  guides: SnapGuide[];
}

interface PolyBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  cx: number;
  cy: number;
}

interface AxisCandidate {
  coord: number;
  movingOffset: number;
  delta: number;
  score: number;
  kind: SnapGuideKind;
  label: string;
  targetStart: number;
  targetEnd: number;
  movingSpanStart: number;
  movingSpanEnd: number;
}

const DEFAULT_SNAP_THRESHOLD_CM = 12;
const PRIORITY_PENALTY: Record<SnapGuideKind, number> = {
  wall: 0,
  flush: 0.4,
  edge: 1.4,
  center: 1.8,
};

function getPolygonBounds(poly: Point2D[]): PolyBounds {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    minX,
    maxX,
    minY,
    maxY,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}

function considerCandidate(
  current: AxisCandidate | null,
  coord: number,
  movingAnchor: number,
  movingOrigin: number,
  kind: SnapGuideKind,
  label: string,
  targetStart: number,
  targetEnd: number,
  movingSpanStart: number,
  movingSpanEnd: number,
  threshold: number
): AxisCandidate | null {
  const delta = coord - movingAnchor;
  const absDelta = Math.abs(delta);
  if (absDelta > threshold) return current;
  const score = absDelta + PRIORITY_PENALTY[kind];
  if (!current || score < current.score) {
    return {
      coord,
      movingOffset: movingAnchor - movingOrigin,
      delta,
      score,
      kind,
      label,
      targetStart,
      targetEnd,
      movingSpanStart,
      movingSpanEnd,
    };
  }
  return current;
}

/**
 * Computes magnetic snapping for a dragged furniture item against room walls,
 * solid partitions, and other furniture (edge flush, edge alignment, and
 * center-to-center alignment). Falls back to grid snapping per axis if no
 * smart snap target matched that axis.
 */
export function computeSmartSnap({
  item,
  rawX,
  rawY,
  rooms,
  furniture,
  excludeIds = [],
  gridSize,
  snapToGrid,
  smartSnap,
  bypassSnap = false,
  threshold = DEFAULT_SNAP_THRESHOLD_CM,
}: SmartSnapOptions): SmartSnapResult {
  if (bypassSnap) {
    return { x: rawX, y: rawY, snappedX: false, snappedY: false, guides: [] };
  }

  const movingPoly = getItemPolygon({
    x: rawX,
    y: rawY,
    width: item.width,
    depth: item.depth,
    rotation: item.rotation,
  });
  const m = getPolygonBounds(movingPoly);
  const excluded = new Set<string | number>([item.id, ...excludeIds]);

  let bestX: AxisCandidate | null = null;
  let bestY: AxisCandidate | null = null;

  if (smartSnap) {
    // 1. Room walls & centers
    for (const room of rooms) {
      if (!room || room.width <= 0 || room.depth <= 0) continue;
      const rLeft = room.x;
      const rRight = room.x + room.width;
      const rTop = room.y;
      const rBottom = room.y + room.depth;
      const rCx = rLeft + room.width / 2;
      const rCy = rTop + room.depth / 2;

      // Only snap to rooms reasonably close to the dragged object
      const nearY = m.maxY >= rTop - 80 && m.minY <= rBottom + 80;
      const nearX = m.maxX >= rLeft - 80 && m.minX <= rRight + 80;

      if (nearY) {
        bestX = considerCandidate(bestX, rLeft, m.minX, rawX, 'wall', 'Wall', rTop, rBottom, m.minY, m.maxY, threshold);
        bestX = considerCandidate(bestX, rRight, m.maxX, rawX, 'wall', 'Wall', rTop, rBottom, m.minY, m.maxY, threshold);
        bestX = considerCandidate(bestX, rCx, m.cx, rawX, 'center', 'Center', rTop, rBottom, m.minY, m.maxY, threshold);
      }
      if (nearX) {
        bestY = considerCandidate(bestY, rTop, m.minY, rawY, 'wall', 'Wall', rLeft, rRight, m.minX, m.maxX, threshold);
        bestY = considerCandidate(bestY, rBottom, m.maxY, rawY, 'wall', 'Wall', rLeft, rRight, m.minX, m.maxX, threshold);
        bestY = considerCandidate(bestY, rCy, m.cy, rawY, 'center', 'Center', rLeft, rRight, m.minX, m.maxX, threshold);
      }
    }

    // 2. Other furniture items & partitions
    for (const other of furniture) {
      if (excluded.has(other.id)) continue;
      const o = getPolygonBounds(getItemPolygon(other));
      const isWallPart = isPartitionItem(other);

      const gapY = Math.max(0, o.minY - m.maxY, m.minY - o.maxY);
      const gapX = Math.max(0, o.minX - m.maxX, m.minX - o.maxX);
      const flushKind: SnapGuideKind = isWallPart ? 'wall' : 'flush';
      const flushLabel = isWallPart ? 'Wall' : 'Flush';

      // X-axis alignment (vertical guide lines)
      if (gapY <= 220) {
        // Flush (edge-to-edge touching)
        if (gapY <= 60 || isWallPart) {
          bestX = considerCandidate(bestX, o.maxX, m.minX, rawX, flushKind, flushLabel, o.minY, o.maxY, m.minY, m.maxY, threshold);
          bestX = considerCandidate(bestX, o.minX, m.maxX, rawX, flushKind, flushLabel, o.minY, o.maxY, m.minY, m.maxY, threshold);
        }
        // Same-edge alignment
        bestX = considerCandidate(bestX, o.minX, m.minX, rawX, 'edge', 'Align', o.minY, o.maxY, m.minY, m.maxY, threshold);
        bestX = considerCandidate(bestX, o.maxX, m.maxX, rawX, 'edge', 'Align', o.minY, o.maxY, m.minY, m.maxY, threshold);
        // Center-to-center alignment
        bestX = considerCandidate(bestX, o.cx, m.cx, rawX, 'center', 'Center', o.minY, o.maxY, m.minY, m.maxY, threshold);
      }

      // Y-axis alignment (horizontal guide lines)
      if (gapX <= 220) {
        // Flush (edge-to-edge touching)
        if (gapX <= 60 || isWallPart) {
          bestY = considerCandidate(bestY, o.maxY, m.minY, rawY, flushKind, flushLabel, o.minX, o.maxX, m.minX, m.maxX, threshold);
          bestY = considerCandidate(bestY, o.minY, m.maxY, rawY, flushKind, flushLabel, o.minX, o.maxX, m.minX, m.maxX, threshold);
        }
        // Same-edge alignment
        bestY = considerCandidate(bestY, o.minY, m.minY, rawY, 'edge', 'Align', o.minX, o.maxX, m.minX, m.maxX, threshold);
        bestY = considerCandidate(bestY, o.maxY, m.maxY, rawY, 'edge', 'Align', o.minX, o.maxX, m.minX, m.maxX, threshold);
        // Center-to-center alignment
        bestY = considerCandidate(bestY, o.cy, m.cy, rawY, 'center', 'Center', o.minX, o.maxX, m.minX, m.maxX, threshold);
      }
    }
  }

  let finalX = rawX;
  let finalY = rawY;
  let snappedX = false;
  let snappedY = false;

  if (bestX) {
    finalX = Math.round(bestX.coord - bestX.movingOffset);
    snappedX = true;
  } else if (snapToGrid && gridSize > 0) {
    finalX = Math.round(rawX / gridSize) * gridSize;
  }

  if (bestY) {
    finalY = Math.round(bestY.coord - bestY.movingOffset);
    snappedY = true;
  } else if (snapToGrid && gridSize > 0) {
    finalY = Math.round(rawY / gridSize) * gridSize;
  }

  const guides: SnapGuide[] = [];
  const shiftY = finalY - rawY;
  const shiftX = finalX - rawX;

  if (bestX) {
    const start = Math.min(bestX.targetStart, bestX.movingSpanStart + shiftY) - 6;
    const end = Math.max(bestX.targetEnd, bestX.movingSpanEnd + shiftY) + 6;
    guides.push({
      axis: 'x',
      coord: bestX.coord,
      start,
      end,
      kind: bestX.kind,
      label: bestX.label,
    });
  }

  if (bestY) {
    const start = Math.min(bestY.targetStart, bestY.movingSpanStart + shiftX) - 6;
    const end = Math.max(bestY.targetEnd, bestY.movingSpanEnd + shiftX) + 6;
    guides.push({
      axis: 'y',
      coord: bestY.coord,
      start,
      end,
      kind: bestY.kind,
      label: bestY.label,
    });
  }

  return { x: finalX, y: finalY, snappedX, snappedY, guides };
}
