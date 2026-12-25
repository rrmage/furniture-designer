import type { ArchitecturalOpening, FurnitureItem, OpeningKind, Room } from '../types/domain';
import { normalizeRotation } from './rotation';

export const WALL_THICKNESS = 10;

export const OPENING_KINDS: readonly OpeningKind[] = Object.freeze([
  'door',
  'double-door',
  'sliding-door',
  'opening',
  'window',
  'window-wide',
]);

export const PARTITION_TYPES = Object.freeze([
  'partition',
  'half-wall',
  'glass-partition',
  'slat-partition',
] as const);

export const SOLID_PARTITION_TYPES = Object.freeze([
  'partition',
  'half-wall',
] as const);

export interface OpeningDefaultPreset {
  kind: OpeningKind;
  name: string;
  width: number;
  height: number;
  sillHeight: number;
  hinge: 'left' | 'right';
  swing: 'in' | 'out';
  openAngle: number;
  archTop: boolean;
  frameColor: string;
  leafColor: string;
  price: number;
}

export const OPENING_DEFAULTS: Readonly<Record<OpeningKind, OpeningDefaultPreset>> = Object.freeze({
  door: {
    kind: 'door',
    name: 'Interior Door',
    width: 90,
    height: 210,
    sillHeight: 0,
    hinge: 'left',
    swing: 'in',
    openAngle: 65,
    archTop: false,
    frameColor: '#f4f1ea',
    leafColor: '#d4b896',
    price: 240,
  },
  'double-door': {
    kind: 'double-door',
    name: 'Double Door',
    width: 160,
    height: 210,
    sillHeight: 0,
    hinge: 'left',
    swing: 'in',
    openAngle: 55,
    archTop: false,
    frameColor: '#f4f1ea',
    leafColor: '#e7e1d7',
    price: 420,
  },
  'sliding-door': {
    kind: 'sliding-door',
    name: 'Sliding Glass Door',
    width: 180,
    height: 215,
    sillHeight: 0,
    hinge: 'left',
    swing: 'in',
    openAngle: 45,
    archTop: false,
    frameColor: '#2c3138',
    leafColor: '#cfe4f2',
    price: 540,
  },
  opening: {
    kind: 'opening',
    name: 'Archway / Passage',
    width: 130,
    height: 220,
    sillHeight: 0,
    hinge: 'left',
    swing: 'in',
    openAngle: 0,
    archTop: true,
    frameColor: '#e8e2d8',
    leafColor: '#e8e2d8',
    price: 180,
  },
  window: {
    kind: 'window',
    name: 'Window',
    width: 140,
    height: 130,
    sillHeight: 85,
    hinge: 'left',
    swing: 'in',
    openAngle: 0,
    archTop: false,
    frameColor: '#f7f8fa',
    leafColor: '#cde4f5',
    price: 290,
  },
  'window-wide': {
    kind: 'window-wide',
    name: 'Panoramic Window',
    width: 220,
    height: 165,
    sillHeight: 45,
    hinge: 'left',
    swing: 'in',
    openAngle: 0,
    archTop: false,
    frameColor: '#2b3036',
    leafColor: '#cde4f5',
    price: 620,
  },
});

export const isPartitionItem = (item: Pick<FurnitureItem, 'type' | 'isPartition'> | null | undefined): boolean =>
  Boolean(item) && (Boolean(item?.isPartition) || (PARTITION_TYPES as readonly string[]).includes(item?.type ?? ''));

export const isSolidCuttablePartition = (item: Pick<FurnitureItem, 'type'> | null | undefined): boolean =>
  Boolean(item) && (SOLID_PARTITION_TYPES as readonly string[]).includes(item?.type ?? '');

export const isFloorDoorKind = (opening: Pick<ArchitecturalOpening, 'sillHeight'> | null | undefined): boolean =>
  Boolean(opening) && (Number(opening?.sillHeight) || 0) <= 2;

export const getOpeningPreset = (kind: string): OpeningDefaultPreset =>
  OPENING_DEFAULTS[kind as OpeningKind] || OPENING_DEFAULTS.door;

const clampNum = (val: unknown, min: number, max: number, fallback: number): number => {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
};

const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim());

export function normalizeOpening(raw: unknown, fallbackId: string | number | null = null): ArchitecturalOpening | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const rawKind = (r.kind || r.type) as string;
  const kind: OpeningKind = rawKind in OPENING_DEFAULTS ? (rawKind as OpeningKind) : 'door';
  const def = OPENING_DEFAULTS[kind];

  const hostType: 'room' | 'partition' = r.hostType === 'partition' ? 'partition' : 'room';
  const rawWall = r.wall as ArchitecturalOpening['wall'];
  const wall: 'top' | 'bottom' | 'left' | 'right' =
    rawWall && ['top', 'bottom', 'left', 'right'].includes(rawWall) ? rawWall : 'bottom';
  const isWindow = kind === 'window' || kind === 'window-wide';

  return {
    id: r.id != null ? (r.id as string | number) : (fallbackId as string | number),
    kind,
    name: typeof r.name === 'string' && r.name.trim() ? r.name.trim() : def.name,
    hostType,
    roomId: hostType === 'room' ? (r.roomId != null ? String(r.roomId) : null) : null,
    wall: hostType === 'room' ? wall : null,
    partitionId:
      hostType === 'partition'
        ? (r.partitionId != null ? (r.partitionId as string | number) : null)
        : null,
    offset: Math.round(clampNum(r.offset, 0, 5000, 100) * 10) / 10,
    width: Math.round(clampNum(r.width, 35, 1000, def.width)),
    height: Math.round(clampNum(r.height, 25, 500, def.height)),
    sillHeight: isWindow
      ? Math.round(clampNum(r.sillHeight, 0, 400, def.sillHeight))
      : Math.round(clampNum(r.sillHeight, 0, 250, def.sillHeight)),
    hinge: r.hinge === 'right' ? 'right' : 'left',
    swing: r.swing === 'out' ? 'out' : 'in',
    openAngle: Math.round(clampNum(r.openAngle, 0, 110, def.openAngle)),
    archTop: typeof r.archTop === 'boolean' ? r.archTop : def.archTop,
    frameColor: isHex(r.frameColor) ? r.frameColor.trim() : def.frameColor,
    leafColor: isHex(r.leafColor) ? r.leafColor.trim() : def.leafColor,
    price: Math.max(0, Number(r.price ?? def.price) || 0),
  };
}

export function cloneOpening(opening: ArchitecturalOpening): ArchitecturalOpening {
  return { ...opening };
}

export interface HostDescriptor {
  hostType: 'room' | 'partition';
  roomId?: string | null;
  wall?: 'top' | 'bottom' | 'left' | 'right' | null;
  partitionId?: string | number | null;
}

export interface HostWallGeometry {
  hostType: 'room' | 'partition';
  roomId?: string;
  wall?: 'top' | 'bottom' | 'left' | 'right';
  partitionId?: string | number;
  length: number;
  height: number;
  thickness: number;
  startX: number;
  startY: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
  inwardSign: number;
  angleDeg: number;
  label: string;
}

export function getHostWallGeometry(
  host: HostDescriptor | null | undefined,
  rooms: Room[] = [],
  furniture: FurnitureItem[] = []
): HostWallGeometry | null {
  if (!host) return null;

  if (host.hostType === 'partition') {
    const part = (furniture || []).find((f) => f.id === host.partitionId);
    if (!part || !isSolidCuttablePartition(part)) return null;
    const yawDeg = normalizeRotation(part.rotation).y;
    const yawRad = (yawDeg * Math.PI) / 180;
    const tx = Math.cos(yawRad);
    const ty = Math.sin(yawRad);
    const nx = -Math.sin(yawRad);
    const ny = Math.cos(yawRad);
    const cx = part.x + part.width / 2;
    const cy = part.y + part.depth / 2;
    const startX = cx - (part.width / 2) * tx;
    const startY = cy - (part.width / 2) * ty;
    return {
      hostType: 'partition',
      partitionId: part.id,
      length: Math.max(20, Number(part.width) || 100),
      height: Math.max(40, Number(part.height) || 260),
      thickness: Math.max(4, Number(part.depth) || WALL_THICKNESS),
      startX,
      startY,
      tx,
      ty,
      nx,
      ny,
      inwardSign: 1,
      angleDeg: yawDeg,
      label: part.name || 'Partition',
    };
  }

  const room = (rooms || []).find((r) => r.id === host.roomId) || rooms?.[0];
  if (!room) return null;
  const wall: 'top' | 'bottom' | 'left' | 'right' =
    host.wall && ['top', 'bottom', 'left', 'right'].includes(host.wall) ? host.wall : 'bottom';

  switch (wall) {
    case 'top':
      return {
        hostType: 'room',
        roomId: room.id,
        wall,
        length: room.width,
        height: room.height,
        thickness: WALL_THICKNESS,
        startX: room.x,
        startY: room.y,
        tx: 1,
        ty: 0,
        nx: 0,
        ny: 1,
        inwardSign: 1,
        angleDeg: 0,
        label: `${room.name} · Top`,
      };
    case 'bottom':
      return {
        hostType: 'room',
        roomId: room.id,
        wall,
        length: room.width,
        height: room.height,
        thickness: WALL_THICKNESS,
        startX: room.x,
        startY: room.y + room.depth,
        tx: 1,
        ty: 0,
        nx: 0,
        ny: -1,
        inwardSign: -1,
        angleDeg: 0,
        label: `${room.name} · Bottom`,
      };
    case 'left':
      return {
        hostType: 'room',
        roomId: room.id,
        wall,
        length: room.depth,
        height: room.height,
        thickness: WALL_THICKNESS,
        startX: room.x,
        startY: room.y,
        tx: 0,
        ty: 1,
        nx: 1,
        ny: 0,
        inwardSign: -1,
        angleDeg: 90,
        label: `${room.name} · Left`,
      };
    case 'right':
    default:
      return {
        hostType: 'room',
        roomId: room.id,
        wall: 'right',
        length: room.depth,
        height: room.height,
        thickness: WALL_THICKNESS,
        startX: room.x + room.width,
        startY: room.y,
        tx: 0,
        ty: 1,
        nx: -1,
        ny: 0,
        inwardSign: 1,
        angleDeg: 90,
        label: `${room.name} · Right`,
      };
  }
}

export interface ResolvedOpeningTransform extends HostWallGeometry {
  opening: ArchitecturalOpening;
  width: number;
  height: number;
  sillHeight: number;
  offset: number;
  centerX: number;
  centerY: number;
  inwardLocalZ: number;
}

export function resolveOpeningTransform(
  opening: ArchitecturalOpening,
  rooms: Room[] = [],
  furniture: FurnitureItem[] = []
): ResolvedOpeningTransform | null {
  const host = getHostWallGeometry(opening, rooms, furniture);
  if (!host) return null;

  const maxW = Math.max(30, host.length - 4);
  const width = Math.min(opening.width, maxW);
  const minOffset = width / 2 + 2;
  const maxOffset = Math.max(minOffset, host.length - width / 2 - 2);
  const offset = Math.max(minOffset, Math.min(maxOffset, Number(opening.offset) || host.length / 2));

  const maxH = Math.max(30, host.height - 2);
  const height = Math.min(opening.height, maxH);
  const sillHeight = Math.max(0, Math.min(host.height - height, Number(opening.sillHeight) || 0));

  const centerX = host.startX + host.tx * offset;
  const centerY = host.startY + host.ty * offset;
  const swingDir = opening.swing === 'out' ? -1 : 1;
  const inwardLocalZ = host.inwardSign * swingDir;

  return {
    ...host,
    opening,
    width,
    height,
    sillHeight,
    offset,
    centerX,
    centerY,
    inwardLocalZ,
  };
}

export function clampOpeningToHost(
  opening: ArchitecturalOpening,
  rooms: Room[] = [],
  furniture: FurnitureItem[] = []
): ArchitecturalOpening | null {
  const host = getHostWallGeometry(opening, rooms, furniture);
  if (!host) return null;
  const maxW = Math.max(30, host.length - 4);
  const width = Math.max(30, Math.min(Number(opening.width) || 90, maxW));
  const minOffset = width / 2 + 2;
  const maxOffset = Math.max(minOffset, host.length - width / 2 - 2);
  const offset = Math.round(Math.max(minOffset, Math.min(maxOffset, Number(opening.offset) || host.length / 2)) * 10) / 10;

  const maxH = Math.max(25, host.height - 2);
  const height = Math.max(25, Math.min(Number(opening.height) || 200, maxH));
  const sillHeight = Math.round(Math.max(0, Math.min(host.height - height, Number(opening.sillHeight) || 0)));

  return {
    ...opening,
    width,
    height,
    sillHeight,
    offset,
  };
}

export function clampOpeningsToHosts(
  openings: unknown[],
  rooms: Room[] = [],
  furniture: FurnitureItem[] = []
): ArchitecturalOpening[] {
  if (!Array.isArray(openings)) return [];
  const usedIds = new Set<string | number>();
  const result: ArchitecturalOpening[] = [];
  for (const raw of openings) {
    const norm = normalizeOpening(raw);
    if (!norm || norm.id == null) continue;
    if (usedIds.has(norm.id)) continue;
    const clamped = clampOpeningToHost(norm, rooms, furniture);
    if (!clamped) continue;
    usedIds.add(clamped.id);
    result.push(clamped);
  }
  return result;
}

export interface NearestWallAnchor extends HostDescriptor {
  offset: number;
  snapX: number;
  snapY: number;
  angleDeg: number;
  distance: number;
  maxWidth: number;
}

export function findNearestWallAnchor(
  x: number,
  y: number,
  rooms: Room[] = [],
  furniture: FurnitureItem[] = [],
  desiredWidth = 90
): NearestWallAnchor | null {
  let best: NearestWallAnchor | null = null;
  let bestDist = Infinity;

  const considerHost = (hostDesc: HostDescriptor) => {
    const geom = getHostWallGeometry(hostDesc, rooms, furniture);
    if (!geom || geom.length < 36) return;
    const vx = x - geom.startX;
    const vy = y - geom.startY;
    const rawProj = vx * geom.tx + vy * geom.ty;
    const effW = Math.min(desiredWidth, geom.length - 4);
    const minOff = effW / 2 + 2;
    const maxOff = Math.max(minOff, geom.length - effW / 2 - 2);
    const offset = Math.round(Math.max(minOff, Math.min(maxOff, rawProj)) * 10) / 10;
    const px = geom.startX + geom.tx * offset;
    const py = geom.startY + geom.ty * offset;
    const dist = Math.hypot(x - px, y - py);

    if (dist < bestDist) {
      bestDist = dist;
      best = {
        ...hostDesc,
        offset,
        snapX: px,
        snapY: py,
        angleDeg: geom.angleDeg,
        distance: dist,
        maxWidth: Math.max(30, geom.length - 4),
      };
    }
  };

  for (const room of rooms || []) {
    for (const wall of ['top', 'bottom', 'left', 'right'] as const) {
      considerHost({ hostType: 'room', roomId: room.id, wall });
    }
  }

  for (const item of furniture || []) {
    if (isSolidCuttablePartition(item)) {
      considerHost({ hostType: 'partition', partitionId: item.id });
    }
  }

  return best as NearestWallAnchor | null;
}

function subtractIntervals(start: number, end: number, cuts: Array<[number, number]> = []): Array<[number, number]> {
  const valid = cuts
    .map(([a, b]): [number, number] => [Math.max(start, a), Math.min(end, b)])
    .filter(([a, b]) => b - a > 0.5)
    .sort((a, b) => a[0] - b[0]);

  if (valid.length === 0) return [[start, end]];

  const merged: Array<[number, number]> = [];
  for (const iv of valid) {
    if (merged.length === 0 || iv[0] > merged[merged.length - 1][1] + 0.25) {
      merged.push([iv[0], iv[1]]);
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], iv[1]);
    }
  }

  const out: Array<[number, number]> = [];
  let cursor = start;
  for (const [a, b] of merged) {
    if (a - cursor > 0.5) out.push([cursor, a]);
    cursor = Math.max(cursor, b);
  }
  if (end - cursor > 0.5) out.push([cursor, end]);
  return out;
}

export interface LineOpening {
  opening: ArchitecturalOpening;
  tr: ResolvedOpeningTransform;
  globalStart: number;
  globalEnd: number;
  sillHeight: number;
  topHeight: number;
  archTop: boolean;
}

export interface SegmentOpening extends LineOpening {
  localStart: number;
  localEnd: number;
}

function findOpeningsOnLine(
  axis: 'h' | 'v',
  coord: number,
  spanStart: number,
  spanEnd: number,
  openings: ArchitecturalOpening[],
  rooms: Room[],
  furniture: FurnitureItem[]
): LineOpening[] {
  const matched: LineOpening[] = [];
  for (const op of openings || []) {
    if (op.hostType === 'partition') continue;
    const tr = resolveOpeningTransform(op, rooms, furniture);
    if (!tr) continue;
    const opAxis: 'h' | 'v' = tr.wall === 'left' || tr.wall === 'right' ? 'v' : 'h';
    if (opAxis !== axis) continue;
    const opCoord = opAxis === 'h' ? tr.startY : tr.startX;
    if (Math.abs(opCoord - coord) > 0.75) continue;

    const opStart = (opAxis === 'h' ? tr.startX : tr.startY) + tr.offset - tr.width / 2;
    const opEnd = opStart + tr.width;
    if (opEnd <= spanStart + 0.5 || opStart >= spanEnd - 0.5) continue;

    matched.push({
      opening: op,
      tr,
      globalStart: opStart,
      globalEnd: opEnd,
      sillHeight: tr.sillHeight,
      topHeight: tr.sillHeight + tr.height,
      archTop: Boolean(op.archTop),
    });
  }
  return matched;
}

export interface WallSegment {
  key: string;
  room: Room;
  wall: 'top' | 'bottom' | 'left' | 'right';
  axis: 'h' | 'v';
  isShared: boolean;
  coord: number;
  start: number;
  end: number;
  length: number;
  height: number;
  thickness: number;
  centerX: number;
  centerZ: number;
  angleRad: number;
  openings: SegmentOpening[];
}

export function buildRoomWallSegments(
  rooms: Room[] = [],
  openings: ArchitecturalOpening[] = [],
  furniture: FurnitureItem[] = []
): WallSegment[] {
  const segments: WallSegment[] = [];
  const emittedSharedKeys = new Set<string>();

  for (const room of rooms) {
    const sides: Array<{
      wall: 'top' | 'bottom' | 'left' | 'right';
      axis: 'h' | 'v';
      coord: number;
      start: number;
      end: number;
    }> = [
      { wall: 'top', axis: 'h', coord: room.y, start: room.x, end: room.x + room.width },
      { wall: 'bottom', axis: 'h', coord: room.y + room.depth, start: room.x, end: room.x + room.width },
      { wall: 'left', axis: 'v', coord: room.x, start: room.y, end: room.y + room.depth },
      { wall: 'right', axis: 'v', coord: room.x + room.width, start: room.y, end: room.y + room.depth },
    ];

    for (const s of sides) {
      const sharedSpans: Array<[number, number]> = [];
      for (const other of rooms) {
        if (other.id === room.id) continue;
        let touches: boolean;
        let oStart: number;
        let oEnd: number;
        if (s.wall === 'left') {
          touches = Math.abs(other.x + other.width - s.coord) < 0.5;
          oStart = other.y;
          oEnd = other.y + other.depth;
        } else if (s.wall === 'right') {
          touches = Math.abs(other.x - s.coord) < 0.5;
          oStart = other.y;
          oEnd = other.y + other.depth;
        } else if (s.wall === 'top') {
          touches = Math.abs(other.y + other.depth - s.coord) < 0.5;
          oStart = other.x;
          oEnd = other.x + other.width;
        } else {
          touches = Math.abs(other.y - s.coord) < 0.5;
          oStart = other.x;
          oEnd = other.x + other.width;
        }
        if (!touches) continue;
        const from = Math.max(s.start, oStart);
        const to = Math.min(s.end, oEnd);
        if (to - from > 0.5) sharedSpans.push([from, to]);
      }

      const exteriorSpans = subtractIntervals(s.start, s.end, sharedSpans);
      for (let i = 0; i < exteriorSpans.length; i += 1) {
        const [a, b] = exteriorSpans[i];
        const len = b - a;
        if (len <= 0.5) continue;
        const ops = findOpeningsOnLine(s.axis, s.coord, a, b, openings, rooms, furniture);
        segments.push({
          key: `${room.id}-${s.wall}-ext-${i}`,
          room,
          wall: s.wall,
          axis: s.axis,
          isShared: false,
          coord: s.coord,
          start: a,
          end: b,
          length: len,
          height: room.height,
          thickness: WALL_THICKNESS,
          centerX: s.axis === 'h' ? (a + b) / 2 : s.coord,
          centerZ: s.axis === 'h' ? s.coord : (a + b) / 2,
          angleRad: s.axis === 'v' ? Math.PI / 2 : 0,
          openings: ops.map((o) => ({
            ...o,
            localStart: Math.max(0, o.globalStart - a),
            localEnd: Math.min(len, o.globalEnd - a),
          })),
        });
      }

      const mergedShared: Array<[number, number]> = [];
      for (const iv of [...sharedSpans].sort((m, n) => m[0] - n[0])) {
        if (mergedShared.length === 0 || iv[0] > mergedShared[mergedShared.length - 1][1] + 0.25) {
          mergedShared.push([iv[0], iv[1]]);
        } else {
          mergedShared[mergedShared.length - 1][1] = Math.max(mergedShared[mergedShared.length - 1][1], iv[1]);
        }
      }
      for (const [a, b] of mergedShared) {
        const canonicalKey = `${s.axis}:${Math.round(s.coord)}:${Math.round(a)}..${Math.round(b)}`;
        if (emittedSharedKeys.has(canonicalKey)) continue;
        const ops = findOpeningsOnLine(s.axis, s.coord, a, b, openings, rooms, furniture);
        if (ops.length === 0) continue;
        emittedSharedKeys.add(canonicalKey);
        const len = b - a;
        segments.push({
          key: `shared-${canonicalKey}`,
          room,
          wall: s.wall,
          axis: s.axis,
          isShared: true,
          coord: s.coord,
          start: a,
          end: b,
          length: len,
          height: room.height,
          thickness: WALL_THICKNESS,
          centerX: s.axis === 'h' ? (a + b) / 2 : s.coord,
          centerZ: s.axis === 'h' ? s.coord : (a + b) / 2,
          angleRad: s.axis === 'v' ? Math.PI / 2 : 0,
          openings: ops.map((o) => ({
            ...o,
            localStart: Math.max(0, o.globalStart - a),
            localEnd: Math.min(len, o.globalEnd - a),
          })),
        });
      }
    }
  }

  return segments;
}

export interface WallCutPiece {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  cx: number;
  cy: number;
  w: number;
  h: number;
}

export function computeWallCutPieces(
  length: number,
  height: number,
  localOpenings: Array<{ localStart: number; localEnd: number; sillHeight: number; topHeight: number }> = []
): WallCutPiece[] {
  if (!localOpenings || localOpenings.length === 0) {
    return [{
      x0: 0,
      x1: length,
      y0: 0,
      y1: height,
      cx: 0,
      cy: height / 2,
      w: length,
      h: height,
    }];
  }

  const xSet = new Set<number>([0, length]);
  for (const op of localOpenings) {
    const s = Math.max(0, Math.min(length, op.localStart));
    const e = Math.max(0, Math.min(length, op.localEnd));
    if (e - s > 0.5) {
      xSet.add(s);
      xSet.add(e);
    }
  }
  const xs = Array.from(xSet).sort((a, b) => a - b);
  const pieces: WallCutPiece[] = [];

  for (let i = 0; i < xs.length - 1; i += 1) {
    const x0 = xs[i];
    const x1 = xs[i + 1];
    const segW = x1 - x0;
    if (segW <= 0.4) continue;
    const midX = (x0 + x1) / 2;

    const holes: Array<[number, number]> = [];
    for (const op of localOpenings) {
      if (midX > op.localStart + 0.05 && midX < op.localEnd - 0.05) {
        holes.push([
          Math.max(0, op.sillHeight),
          Math.min(height, op.topHeight),
        ]);
      }
    }

    const solidY = subtractIntervals(0, height, holes);
    for (const [y0, y1] of solidY) {
      const segH = y1 - y0;
      if (segH <= 0.4) continue;
      pieces.push({
        x0,
        x1,
        y0,
        y1,
        cx: (x0 + x1) / 2 - length / 2,
        cy: (y0 + y1) / 2,
        w: segW,
        h: segH,
      });
    }
  }

  return pieces;
}

export interface BaseboardSegment {
  pos: [number, number, number];
  size: [number, number, number];
  roomId: string;
}

export function buildBaseboardSegments(wallSegments: WallSegment[] = []): BaseboardSegment[] {
  const result: BaseboardSegment[] = [];
  const baseboardH = 10;
  const baseboardT = 10.6;

  for (const seg of wallSegments) {
    const doorCuts = (seg.openings || [])
      .filter((op) => (Number(op.sillHeight) || 0) <= 2)
      .map((op): [number, number] => [op.localStart - 2.5, op.localEnd + 2.5]);

    const spans = subtractIntervals(0, seg.length, doorCuts);
    for (const [a, b] of spans) {
      const spanLen = b - a;
      if (spanLen < 2) continue;
      const worldMid = seg.start + (a + b) / 2;
      if (seg.axis === 'h') {
        result.push({
          pos: [worldMid, baseboardH / 2, seg.coord],
          size: [spanLen + 0.6, baseboardH, baseboardT],
          roomId: seg.room.id,
        });
      } else {
        result.push({
          pos: [seg.coord, baseboardH / 2, worldMid],
          size: [baseboardT, baseboardH, spanLen + 0.6],
          roomId: seg.room.id,
        });
      }
    }
  }

  return result;
}
