import type { ArchitecturalOpening, FurnitureItem, Point2D, Room } from '../types/domain';
import { getItemPolygon, measureItems } from './measure';
import { clipConvexPolygons, isCollisionCandidate, polygonArea } from './collisions';
import { isPartitionItem, resolveOpeningTransform, type ResolvedOpeningTransform } from './architecture';

export type ErgonomicsSeverity = 'error' | 'warning';
export type ErgonomicsIssueKind = 'door-blocked' | 'passage-blocked' | 'walkway' | 'wall-gap';

export interface DoorClearanceZone {
  openingId: string | number;
  openingName: string;
  kind: ArchitecturalOpening['kind'];
  /** World-space convex polygons (1 for single door/approach, 2 for double-door or dual-side partition opening) */
  polygons: Point2D[][];
  /** True when at least one blocking furniture item intrudes into this clearance zone */
  blocked: boolean;
  blockingItemIds: Array<string | number>;
  blockingNames: string[];
  maxOverlapArea: number;
  labelAnchor: Point2D;
}

export interface WalkwaySegment {
  id: string;
  severity: ErgonomicsSeverity;
  kind: 'walkway' | 'wall-gap';
  a: Point2D;
  b: Point2D;
  distance: number;
  itemIds: Array<string | number>;
  label: string;
}

export interface ErgonomicsIssue {
  id: string;
  severity: ErgonomicsSeverity;
  kind: ErgonomicsIssueKind;
  title: string;
  detail: string;
  clearanceCm?: number;
  openingId?: string | number;
  itemId?: string | number;
  secondaryItemId?: string | number;
}

export interface ErgonomicsReport {
  issues: ErgonomicsIssue[];
  doorZones: DoorClearanceZone[];
  walkways: WalkwaySegment[];
  errorCount: number;
  warningCount: number;
  blockedOpeningIds: Set<string | number>;
  flaggedItemIds: Set<string | number>;
}

/** Minimum clear walkway width in cm (below this is critical/error). */
export const MIN_WALKWAY_ERROR_CM = 60;
/** Comfortable walkway width in cm (between 60 and 79 cm is a tight warning). */
export const MIN_WALKWAY_WARN_CM = 80;
/** Gaps smaller than this between items are considered intentionally flush/paired. */
const FLUSH_PAIR_GAP_CM = 6;
/** Gaps to room walls below this are intentional flush placement. */
const FLUSH_WALL_GAP_CM = 8;
/** Gaps to room walls between FLUSH_WALL_GAP_CM and this trigger a pinch warning. */
const WALL_PINCH_MAX_CM = 55;
/** Approach depth kept clear in front of archways and sliding doors. */
const APPROACH_DEPTH_CM = 60;
/** Minimum overlap area (cm²) to report a door/approach blockage (avoids jamb false positives). */
const MIN_DOOR_BLOCK_AREA_CM2 = 25;
/** Maximum arc sweep angle checked for door swings. */
const MIN_CHECKED_SWEEP_DEG = 85;

const SEAT_PAIR_TYPES = new Set(['chair', 'stool']);
const TABLE_PAIR_TYPES = new Set(['table', 'round-table', 'desk', 'console']);

function localToWorld(tr: ResolvedOpeningTransform, lx: number, ly: number): Point2D {
  const rad = (tr.angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: tr.centerX + lx * cos - ly * sin,
    y: tr.centerY + lx * sin + ly * cos,
  };
}

function buildSwingSectorPolygon(
  tr: ResolvedOpeningTransform,
  hingeX: number,
  radius: number,
  hingeLeft: boolean,
  sweepDeg: number
): Point2D[] {
  const steps = 14;
  const dirX = hingeLeft ? 1 : -1;
  const zSign = tr.inwardLocalZ;
  const maxRad = (Math.min(110, Math.max(MIN_CHECKED_SWEEP_DEG, sweepDeg)) * Math.PI) / 180;
  // Pull origin slightly inward from the wall centerline so furniture flush on the jamb side doesn't clip
  const poly: Point2D[] = [localToWorld(tr, hingeX, 0)];
  for (let i = 0; i <= steps; i += 1) {
    const theta = (maxRad * i) / steps;
    const lx = hingeX + dirX * radius * Math.cos(theta);
    const ly = zSign * radius * Math.sin(theta);
    poly.push(localToWorld(tr, lx, ly));
  }
  return poly;
}

function buildApproachRectPolygon(
  tr: ResolvedOpeningTransform,
  sideSign: number,
  depth: number
): Point2D[] {
  const hw = tr.width / 2;
  const y0 = sideSign * (tr.thickness / 2);
  const y1 = sideSign * (tr.thickness / 2 + depth);
  const corners = [
    localToWorld(tr, -hw, y0),
    localToWorld(tr, hw, y0),
    localToWorld(tr, hw, y1),
    localToWorld(tr, -hw, y1),
  ];
  return corners;
}

function isIntentionalSeatTablePair(a: FurnitureItem, b: FurnitureItem): boolean {
  const tA = a.type || '';
  const tB = b.type || '';
  return (
    (SEAT_PAIR_TYPES.has(tA) && TABLE_PAIR_TYPES.has(tB)) ||
    (SEAT_PAIR_TYPES.has(tB) && TABLE_PAIR_TYPES.has(tA))
  );
}

function getBounds(poly: Point2D[]) {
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
  return { minX, maxX, minY, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

function ensureWindingCCW(poly: Point2D[]): Point2D[] {
  let sum = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum < 0 ? [...poly].reverse() : poly;
}

function findContainingRoom(point: Point2D, rooms: Room[]): Room | null {
  for (const room of rooms) {
    if (
      point.x >= room.x &&
      point.x <= room.x + room.width &&
      point.y >= room.y &&
      point.y <= room.y + room.depth
    ) {
      return room;
    }
  }
  return null;
}

/**
 * Analyzes room ergonomics: door swing clearances, archway/sliding-door approaches,
 * minimum walkways between furniture/partitions, and pinch gaps against room walls.
 */
export function analyzeErgonomics(
  rooms: Room[],
  furniture: FurnitureItem[],
  openings: ArchitecturalOpening[]
): ErgonomicsReport {
  const issues: ErgonomicsIssue[] = [];
  const doorZones: DoorClearanceZone[] = [];
  const walkways: WalkwaySegment[] = [];
  const blockedOpeningIds = new Set<string | number>();
  const flaggedItemIds = new Set<string | number>();

  const blockingItems = furniture.filter((item) => isCollisionCandidate(item));
  const itemPolygons = new Map<string | number, Point2D[]>();
  const itemBounds = new Map<string | number, ReturnType<typeof getBounds>>();
  for (const item of blockingItems) {
    const poly = ensureWindingCCW(getItemPolygon(item));
    itemPolygons.set(item.id, poly);
    itemBounds.set(item.id, getBounds(poly));
  }

  // 1. Door swings & passage approaches
  for (const op of openings) {
    if (op.kind === 'window' || op.kind === 'window-wide') continue;
    const tr = resolveOpeningTransform(op, rooms, furniture);
    if (!tr) continue;

    const polygons: Point2D[][] = [];
    let labelAnchor: Point2D;
    const isHingedDoor = op.kind === 'door' || op.kind === 'double-door';

    if (op.kind === 'door') {
      const hingeLeft = op.hinge !== 'right';
      const hx = hingeLeft ? -tr.width / 2 : tr.width / 2;
      polygons.push(
        ensureWindingCCW(
          buildSwingSectorPolygon(tr, hx, tr.width, hingeLeft, op.openAngle ?? 90)
        )
      );
      labelAnchor = localToWorld(tr, 0, tr.inwardLocalZ * Math.max(24, tr.width * 0.45));
    } else if (op.kind === 'double-door') {
      const leafR = tr.width / 2;
      polygons.push(
        ensureWindingCCW(buildSwingSectorPolygon(tr, -tr.width / 2, leafR, true, op.openAngle ?? 90))
      );
      polygons.push(
        ensureWindingCCW(buildSwingSectorPolygon(tr, tr.width / 2, leafR, false, op.openAngle ?? 90))
      );
      labelAnchor = localToWorld(tr, 0, tr.inwardLocalZ * Math.max(24, leafR * 0.6));
    } else {
      // Sliding door or archway opening
      polygons.push(ensureWindingCCW(buildApproachRectPolygon(tr, tr.inwardLocalZ, APPROACH_DEPTH_CM)));
      if (tr.hostType === 'partition') {
        polygons.push(ensureWindingCCW(buildApproachRectPolygon(tr, -tr.inwardLocalZ, APPROACH_DEPTH_CM)));
      }
      labelAnchor = localToWorld(tr, 0, tr.inwardLocalZ * (tr.thickness / 2 + APPROACH_DEPTH_CM * 0.5));
    }

    const blockingIds: Array<string | number> = [];
    const blockingNames: string[] = [];
    let maxOverlapArea = 0;

    for (const item of blockingItems) {
      // Ignore the host partition holding this opening
      if (tr.hostType === 'partition' && tr.partitionId === item.id) continue;
      const itemPoly = itemPolygons.get(item.id)!;
      let hitArea = 0;
      for (const zonePoly of polygons) {
        const clipped = clipConvexPolygons(zonePoly, itemPoly);
        const area = polygonArea(clipped);
        if (area > hitArea) hitArea = area;
      }
      if (hitArea >= MIN_DOOR_BLOCK_AREA_CM2) {
        blockingIds.push(item.id);
        blockingNames.push(item.name || 'Item');
        flaggedItemIds.add(item.id);
        if (hitArea > maxOverlapArea) maxOverlapArea = hitArea;
      }
    }

    const blocked = blockingIds.length > 0;
    if (blocked) {
      blockedOpeningIds.add(op.id);
      const listLabel =
        blockingNames.length === 1
          ? blockingNames[0]
          : `${blockingNames[0]} +${blockingNames.length - 1}`;
      issues.push({
        id: `door-${op.id}`,
        severity: 'error',
        kind: isHingedDoor ? 'door-blocked' : 'passage-blocked',
        title: isHingedDoor ? `${op.name} swing blocked` : `${op.name} passage blocked`,
        detail: isHingedDoor
          ? `${listLabel} intrudes into the door opening arc.`
          : `${listLabel} blocks the approach zone (${APPROACH_DEPTH_CM} cm).`,
        openingId: op.id,
        itemId: blockingIds[0],
      });
    }

    doorZones.push({
      openingId: op.id,
      openingName: op.name,
      kind: op.kind,
      polygons,
      blocked,
      blockingItemIds: blockingIds,
      blockingNames,
      maxOverlapArea,
      labelAnchor,
    });
  }

  // 2. Furniture-to-furniture & furniture-to-partition walkways
  for (let i = 0; i < blockingItems.length; i += 1) {
    const a = blockingItems[i];
    const bA = itemBounds.get(a.id)!;
    const isPartA = isPartitionItem(a);
    for (let j = i + 1; j < blockingItems.length; j += 1) {
      const b = blockingItems[j];
      const isPartB = isPartitionItem(b);
      if (isPartA && isPartB) continue;

      const bB = itemBounds.get(b.id)!;
      // Quick AABB rejection before exact polygon distance
      const approxGapX = Math.max(0, bB.minX - bA.maxX, bA.minX - bB.maxX);
      const approxGapY = Math.max(0, bB.minY - bA.maxY, bA.minY - bB.maxY);
      if (Math.hypot(approxGapX, approxGapY) >= MIN_WALKWAY_WARN_CM) continue;

      // Ignore paired dining/desk chairs next to tables/desks
      if (isIntentionalSeatTablePair(a, b)) continue;

      const measured = measureItems(a, b);
      if (measured.overlap) continue;
      if (measured.distance < FLUSH_PAIR_GAP_CM || measured.distance >= MIN_WALKWAY_WARN_CM) {
        continue;
      }

      const gapCm = Math.round(measured.distance);
      const isError = measured.distance < MIN_WALKWAY_ERROR_CM;
      const severity: ErgonomicsSeverity = isError ? 'error' : 'warning';
      const label = `${gapCm} cm`;
      const pairId = `walk-${a.id}-${b.id}`;
      const isPartitionPair = isPartA || isPartB;

      walkways.push({
        id: pairId,
        severity,
        kind: 'walkway',
        a: measured.a,
        b: measured.b,
        distance: measured.distance,
        itemIds: [a.id, b.id],
        label,
      });
      flaggedItemIds.add(a.id);
      flaggedItemIds.add(b.id);

      issues.push({
        id: pairId,
        severity,
        kind: 'walkway',
        title: isError ? `Narrow passage (${gapCm} cm)` : `Tight walkway (${gapCm} cm)`,
        detail: isPartitionPair
          ? `${a.name} ↔ ${b.name} (recommended ≥ ${MIN_WALKWAY_ERROR_CM} cm)`
          : `${a.name} ↔ ${b.name} (min ${MIN_WALKWAY_ERROR_CM} cm, ideal ${MIN_WALKWAY_WARN_CM} cm)`,
        clearanceCm: gapCm,
        itemId: a.id,
        secondaryItemId: b.id,
      });
    }
  }

  // 3. Furniture-to-room-wall pinch gaps (8 cm .. 54 cm)
  for (const item of blockingItems) {
    if (isPartitionItem(item)) continue;
    const b = itemBounds.get(item.id)!;
    const room = findContainingRoom({ x: b.cx, y: b.cy }, rooms);
    if (!room) continue;

    const wallChecks: Array<{
      side: string;
      gap: number;
      a: Point2D;
      b: Point2D;
    }> = [
      {
        side: 'left wall',
        gap: b.minX - room.x,
        a: { x: room.x, y: b.cy },
        b: { x: b.minX, y: b.cy },
      },
      {
        side: 'right wall',
        gap: room.x + room.width - b.maxX,
        a: { x: b.maxX, y: b.cy },
        b: { x: room.x + room.width, y: b.cy },
      },
      {
        side: 'top wall',
        gap: b.minY - room.y,
        a: { x: b.cx, y: room.y },
        b: { x: b.cx, y: b.minY },
      },
      {
        side: 'bottom wall',
        gap: room.y + room.depth - b.maxY,
        a: { x: b.cx, y: b.maxY },
        b: { x: b.cx, y: room.y + room.depth },
      },
    ];

    for (const check of wallChecks) {
      if (check.gap < FLUSH_WALL_GAP_CM || check.gap >= WALL_PINCH_MAX_CM) continue;
      const gapCm = Math.round(check.gap);
      const wallId = `wall-${item.id}-${check.side}`;
      walkways.push({
        id: wallId,
        severity: 'warning',
        kind: 'wall-gap',
        a: check.a,
        b: check.b,
        distance: check.gap,
        itemIds: [item.id],
        label: `${gapCm} cm`,
      });
      flaggedItemIds.add(item.id);
      issues.push({
        id: wallId,
        severity: 'warning',
        kind: 'wall-gap',
        title: `Tight wall gap (${gapCm} cm)`,
        detail: `${item.name} to ${room.name} ${check.side} (snap flush or leave ≥ ${MIN_WALKWAY_ERROR_CM} cm)`,
        clearanceCm: gapCm,
        itemId: item.id,
      });
    }
  }

  const kindOrder: Record<ErgonomicsIssueKind, number> = {
    'door-blocked': 0,
    'passage-blocked': 1,
    walkway: 2,
    'wall-gap': 3,
  };
  issues.sort((x, y) => {
    if (x.severity !== y.severity) return x.severity === 'error' ? -1 : 1;
    if (kindOrder[x.kind] !== kindOrder[y.kind]) return kindOrder[x.kind] - kindOrder[y.kind];
    return (x.clearanceCm ?? 0) - (y.clearanceCm ?? 0);
  });

  let errorCount = 0;
  let warningCount = 0;
  for (const issue of issues) {
    if (issue.severity === 'error') errorCount += 1;
    else warningCount += 1;
  }

  return {
    issues,
    doorZones,
    walkways,
    errorCount,
    warningCount,
    blockedOpeningIds,
    flaggedItemIds,
  };
}
