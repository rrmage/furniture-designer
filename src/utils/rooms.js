import { ROOM_PRESETS } from './catalog';
import { getFootprint } from './rotation';
import { clampPointToRooms, getItemPolygon } from './measure';
import { normalizeRoomSurface } from './palettes';
import {
  MIN_OVERLAP_AREA,
  clipConvexPolygons,
  getItemOverlapArea,
  isCollisionCandidate,
  polygonArea,
} from './collisions';

// Rooms live in one shared floor plan (world coordinates, centimetres):
//   x, y   -> top-left corner on the floor plan
//   width  -> size along X
//   depth  -> size along Y (floor plan)
//   height -> ceiling height in 3D
// The original single-room project is simply one room at (0, 0).
export const ROOM_LIMITS = Object.freeze({
  minSide: 100,
  maxSide: 1500,
  minHeight: 150,
  maxHeight: 600,
  defaultWidth: 500,
  defaultDepth: 400,
  defaultHeight: 270,
});

export const DEFAULT_ROOM_ID = 'room-1';

export const ROOM_DIRECTIONS = Object.freeze([
  { key: 'right', label: 'Right', icon: '➡️' },
  { key: 'left', label: 'Left', icon: '⬅️' },
  { key: 'below', label: 'Below', icon: '⬇️' },
  { key: 'above', label: 'Above', icon: '⬆️' },
]);

const clampRound = (value, min, max, fallback) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return Math.round(fallback);
  return Math.round(Math.max(min, Math.min(max, num)));
};

const toFallback = (value, fallback) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
};

// Clamp arbitrary/imported room dimensions into the supported range.
export function normalizeRoomDimensions({ width, height, height3D } = {}, fallback = {}) {
  const fbWidth = toFallback(fallback.width, ROOM_LIMITS.defaultWidth);
  const fbDepth = toFallback(fallback.height, ROOM_LIMITS.defaultDepth);
  const fbHeight = toFallback(fallback.height3D, ROOM_LIMITS.defaultHeight);

  return {
    roomWidth: clampRound(width, ROOM_LIMITS.minSide, ROOM_LIMITS.maxSide, fbWidth),
    roomHeight: clampRound(height, ROOM_LIMITS.minSide, ROOM_LIMITS.maxSide, fbDepth),
    roomHeight3D: clampRound(height3D, ROOM_LIMITS.minHeight, ROOM_LIMITS.maxHeight, fbHeight),
  };
}

export function findRoomPreset(width, height, height3D) {
  const w = Math.round(Number(width));
  const d = Math.round(Number(height));
  const h = Math.round(Number(height3D));
  if (![w, d, h].every(Number.isFinite)) return null;
  return ROOM_PRESETS.find(p => p.width === w && p.height === d && p.height3D === h) || null;
}

export function getRoomNameForDimensions(width, height, height3D) {
  return findRoomPreset(width, height, height3D)?.name || 'Custom Room';
}

// Validate and normalise a single room object.
export function normalizeRoom(raw = {}, index = 0) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const dims = normalizeRoomDimensions({
    width: source.width,
    // `depth` is the floor-plan Y size; `height` is the 3D ceiling height.
    // A bare `height` without `depth` is treated as a legacy floor-plan depth.
    height: source.depth !== undefined ? source.depth : source.height,
    height3D: source.height3D !== undefined
      ? source.height3D
      : (source.depth !== undefined ? source.height : undefined),
  });
  const fallbackId = index === 0 ? DEFAULT_ROOM_ID : `room-${index + 1}`;
  const id = source.id != null && String(source.id).trim() !== '' ? source.id : fallbackId;
  const name = typeof source.name === 'string' && source.name.trim()
    ? source.name.trim()
    : getRoomNameForDimensions(dims.roomWidth, dims.roomHeight, dims.roomHeight3D);
  const roundCoord = (value) => {
    const num = Number(value);
    return Number.isFinite(num) ? Math.round(num) : 0;
  };

  const surface = normalizeRoomSurface(source.surface);

  return {
    id,
    name,
    x: roundCoord(source.x),
    y: roundCoord(source.y),
    width: dims.roomWidth,
    depth: dims.roomHeight,
    height: dims.roomHeight3D,
    ...(surface ? { surface } : {}),
  };
}

// Build the one-room layout used by older projects (roomName/roomWidth/...).
export function roomsFromLegacy(legacy = {}) {
  const source = legacy && typeof legacy === 'object' ? legacy : {};
  const dims = normalizeRoomDimensions({
    width: source.roomWidth ?? source.width,
    height: source.roomHeight ?? (source.depth !== undefined ? source.depth : source.height),
    height3D: source.roomHeight3D ?? source.height3D,
  });
  const rawName = source.roomName ?? source.name;
  const name = typeof rawName === 'string' && rawName.trim()
    ? rawName.trim()
    : getRoomNameForDimensions(dims.roomWidth, dims.roomHeight, dims.roomHeight3D);

  return [normalizeRoom({
    id: source.id ?? DEFAULT_ROOM_ID,
    name,
    x: 0,
    y: 0,
    width: dims.roomWidth,
    depth: dims.roomHeight,
    height: dims.roomHeight3D,
  })];
}

export const rectsOverlap = (a, b, eps = 0.01) =>
  Boolean(a) && Boolean(b) &&
  a.x < b.x + b.width - eps &&
  a.x + a.width > b.x + eps &&
  a.y < b.y + b.depth - eps &&
  a.y + a.depth > b.y + eps;

// Push overlapping rooms apart (without moving the anchor room). Later rooms
// give way along the axis where their centres differ the most, and the shift
// is cascaded until no rooms overlap.
function pushOverlappingRooms(inputRooms, anchorId, lockAnchor = true) {
  const rooms = inputRooms.map(room => ({ ...room }));
  const shifts = new Map();
  const recordShift = (id, dx, dy) => {
    const prev = shifts.get(id) || { dx: 0, dy: 0 };
    shifts.set(id, { dx: prev.dx + dx, dy: prev.dy + dy });
  };

  const maxIterations = rooms.length * rooms.length * 6 + 24;
  for (let iter = 0; iter < maxIterations; iter += 1) {
    let resolved = false;
    for (let i = 0; i < rooms.length && !resolved; i += 1) {
      for (let j = i + 1; j < rooms.length && !resolved; j += 1) {
        const a = rooms[i];
        const b = rooms[j];
        if (!rectsOverlap(a, b)) continue;

        let mover = b;
        let obstacle = a;
        if (lockAnchor && b.id === anchorId) {
          mover = a;
          obstacle = b;
        }

        const dxC = (mover.x + mover.width / 2) - (obstacle.x + obstacle.width / 2);
        const dyC = (mover.y + mover.depth / 2) - (obstacle.y + obstacle.depth / 2);
        const horizontal = Math.abs(dxC) >= Math.abs(dyC);

        let dx = 0;
        let dy = 0;
        if (horizontal) {
          const dir = dxC < 0 ? -1 : 1;
          dx = dir > 0
            ? (obstacle.x + obstacle.width) - mover.x
            : obstacle.x - (mover.x + mover.width);
        } else {
          const dir = dyC < 0 ? -1 : 1;
          dy = dir > 0
            ? (obstacle.y + obstacle.depth) - mover.y
            : obstacle.y - (mover.y + mover.depth);
        }

        mover.x += dx;
        mover.y += dy;
        recordShift(mover.id, dx, dy);
        resolved = true;
      }
    }
    if (!resolved) break;
  }

  return { rooms, shifts };
}

// Validate a room list. Missing/empty lists fall back to the legacy single
// room fields, so old projects and imports keep working.
export function normalizeRooms(rawRooms, legacy = {}) {
  const list = Array.isArray(rawRooms) && rawRooms.length > 0 ? rawRooms : null;
  if (!list) return roomsFromLegacy(legacy);

  const usedIds = new Set();
  const rooms = list.map((raw, index) => {
    const room = normalizeRoom(raw, index);
    if (usedIds.has(room.id)) {
      let n = index + 1;
      let candidate = `room-${n}`;
      while (usedIds.has(candidate)) {
        n += 1;
        candidate = `room-${n}`;
      }
      room.id = candidate;
    }
    usedIds.add(room.id);
    return room;
  });

  const { rooms: separated } = pushOverlappingRooms(rooms, rooms[0].id, true);
  return separated;
}

export function getUniqueRoomName(baseName, rooms, ignoreId = null) {
  const base = typeof baseName === 'string' && baseName.trim() ? baseName.trim() : 'Room';
  const used = new Set((rooms || []).filter(room => room.id !== ignoreId).map(room => room.name));
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base} ${n}`)) n += 1;
  return `${base} ${n}`;
}

export function getActiveRoom(rooms, activeRoomId) {
  const list = Array.isArray(rooms) ? rooms : [];
  return list.find(room => room.id === activeRoomId) || list[0] || null;
}

// Bounding box of the whole multi-room floor plan (world coordinates).
export function getRoomsBounds(rooms) {
  const list = Array.isArray(rooms) ? rooms : [];
  if (list.length === 0) {
    return {
      minX: 0, minY: 0, maxX: 0, maxY: 0,
      width: 0, depth: 0, height: 0,
      centerX: 0, centerY: 0,
    };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let height = 0;
  for (const room of list) {
    if (room.x < minX) minX = room.x;
    if (room.y < minY) minY = room.y;
    if (room.x + room.width > maxX) maxX = room.x + room.width;
    if (room.y + room.depth > maxY) maxY = room.y + room.depth;
    if (room.height > height) height = room.height;
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    depth: maxY - minY,
    height,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
  };
}

export function getTotalFloorArea(rooms) {
  return (rooms || []).reduce((sum, room) => sum + room.width * room.depth, 0) / 10000;
}

export function getRoomCenter(room) {
  return { x: room.x + room.width / 2, y: room.y + room.depth / 2 };
}

export function isPointInRoom(room, x, y, eps = 0.01) {
  return Boolean(room) &&
    x >= room.x - eps &&
    x <= room.x + room.width + eps &&
    y >= room.y - eps &&
    y <= room.y + room.depth + eps;
}

export function findRoomForPoint(rooms, x, y) {
  return (rooms || []).find(room => isPointInRoom(room, x, y)) || null;
}

const roomPolygon = (room) => [
  { x: room.x, y: room.y },
  { x: room.x + room.width, y: room.y },
  { x: room.x + room.width, y: room.y + room.depth },
  { x: room.x, y: room.y + room.depth },
];

// Area of a convex polygon covered by the union of the (non-overlapping) rooms.
export function getPolygonCoveredArea(polygon, rooms) {
  let covered = 0;
  for (const room of rooms || []) {
    covered += polygonArea(clipConvexPolygons(polygon, roomPolygon(room)));
  }
  return covered;
}

// True when the item's rotated footprint lies completely inside the room
// layout. Furniture may straddle two adjacent rooms when the union covers it.
export function isItemInsideRooms(item, rooms) {
  if (!Array.isArray(rooms) || rooms.length === 0) return true;
  const polygon = getItemPolygon(item);
  const total = polygonArea(polygon);
  if (total <= 1e-6) return true;
  const covered = getPolygonCoveredArea(polygon, rooms);
  return covered >= total - Math.max(0.05, total * 1e-5);
}

// Room an item belongs to: the room containing its centre, otherwise the room
// with the largest overlap, otherwise the nearest room.
export function findRoomForItem(rooms, item) {
  const list = Array.isArray(rooms) ? rooms : [];
  if (list.length === 0 || !item) return null;

  const cx = item.x + (Number(item.width) || 0) / 2;
  const cy = item.y + (Number(item.depth) || 0) / 2;
  const byCenter = findRoomForPoint(list, cx, cy);
  if (byCenter) return byCenter;

  const polygon = getItemPolygon(item);
  let best = null;
  let bestArea = -1;
  for (const room of list) {
    const area = polygonArea(clipConvexPolygons(polygon, roomPolygon(room)));
    if (area > bestArea + 1e-6) {
      bestArea = area;
      best = room;
    }
  }
  if (best && bestArea > 0.01) return best;

  let nearest = list[0];
  let nearestDist = Infinity;
  for (const room of list) {
    const center = getRoomCenter(room);
    const d = Math.hypot(center.x - cx, center.y - cy);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = room;
    }
  }
  return nearest;
}

// Keep an item inside the room layout. Items already covered by the layout are
// left alone; otherwise the item is clamped into the preferred room (resize)
// or the room it belongs to.
export function clampItemToRooms(item, rooms, preferredRoomId = null) {
  if (!Array.isArray(rooms) || rooms.length === 0) return item;
  if (isItemInsideRooms(item, rooms)) {
    return { ...item, x: Math.round(item.x), y: Math.round(item.y) };
  }

  const preferred = preferredRoomId != null
    ? rooms.find(room => room.id === preferredRoomId)
    : null;
  const target = preferred || findRoomForItem(rooms, item);
  if (!target) return item;

  const footprint = getFootprint(item);
  let x = item.x;
  let y = item.y;
  const minX = target.x;
  const maxX = target.x + target.width;
  const minY = target.y;
  const maxY = target.y + target.depth;

  // Items larger than the room align to its top/left edge.
  if (footprint.maxX - footprint.minX >= target.width) {
    x += minX - footprint.minX;
  } else if (footprint.minX < minX) {
    x += minX - footprint.minX;
  } else if (footprint.maxX > maxX) {
    x += maxX - footprint.maxX;
  }

  if (footprint.maxY - footprint.minY >= target.depth) {
    y += minY - footprint.minY;
  } else if (footprint.minY < minY) {
    y += minY - footprint.minY;
  } else if (footprint.maxY > maxY) {
    y += maxY - footprint.maxY;
  }

  return { ...item, x: Math.round(x), y: Math.round(y) };
}

// Grid step and preferred free gap (cm) when looking for a spot for a new item.
const PLACEMENT_STEP = 20;
const PLACEMENT_GAP = 10;

// Pick a spot for a new item inside one room (used when adding an item by
// clicking the catalog instead of dropping it). The room centre is used when
// it is free; otherwise the closest grid position that does not overlap
// existing furniture is chosen. Flat items (rugs) always go to the centre.
export function findRoomPlacement(room, item, furniture = []) {
  if (!room) return { x: 0, y: 0 };
  const width = Math.max(1, Number(item?.width) || 50);
  const depth = Math.max(1, Number(item?.depth) || 50);
  const minX = room.x;
  const maxX = Math.max(room.x, room.x + room.width - width);
  const minY = room.y;
  const maxY = Math.max(room.y, room.y + room.depth - depth);
  const clampX = (value) => Math.max(minX, Math.min(maxX, value));
  const clampY = (value) => Math.max(minY, Math.min(maxY, value));
  const centreX = room.x + room.width / 2 - width / 2;
  const centreY = room.y + room.depth / 2 - depth / 2;
  const base = { x: Math.round(clampX(centreX)), y: Math.round(clampY(centreY)) };

  if (!isCollisionCandidate(item)) return base;

  const blockers = (Array.isArray(furniture) ? furniture : []).filter(isCollisionCandidate);
  if (blockers.length === 0) return base;

  // Positions on a PLACEMENT_STEP grid anchored at the preferred centre (so
  // repeated clicks line items up next to each other), plus the room edges.
  const axisValues = (anchor, min, max) => {
    const values = new Set([Math.round(min), Math.round(max)]);
    for (let v = anchor; v >= min - 0.001; v -= PLACEMENT_STEP) values.add(Math.round(v));
    for (let v = anchor + PLACEMENT_STEP; v <= max + 0.001; v += PLACEMENT_STEP) values.add(Math.round(v));
    return [...values];
  };
  const xs = axisValues(base.x, minX, maxX);
  const ys = axisValues(base.y, minY, maxY);

  const candidates = [];
  for (const x of xs) {
    for (const y of ys) {
      candidates.push({ x, y, distance: Math.hypot(x - base.x, y - base.y) });
    }
  }
  candidates.sort((a, b) => a.distance - b.distance || a.y - b.y || a.x - b.x);

  // Prefer a small gap between items, then allow touching edges.
  const fits = (spot, gap) => {
    const probe = {
      ...item,
      x: spot.x - gap,
      y: spot.y - gap,
      width: width + gap * 2,
      depth: depth + gap * 2,
      rotation: { x: 0, y: 0, z: 0 },
    };
    return blockers.every(other => getItemOverlapArea(probe, other) < MIN_OVERLAP_AREA);
  };

  for (const gap of [PLACEMENT_GAP, 0]) {
    const free = candidates.find(spot => fits(spot, gap));
    if (free) return { x: free.x, y: free.y };
  }

  // The room is full: use the spot with the least overlap (the new item is
  // selected, so it is easy to drag into place).
  const zeroRotation = { x: 0, y: 0, z: 0 };
  let best = base;
  let bestOverlap = Infinity;
  for (const spot of candidates) {
    const probe = { ...item, x: spot.x, y: spot.y, rotation: zeroRotation };
    let overlap = 0;
    for (const other of blockers) {
      overlap += getItemOverlapArea(probe, other);
      if (overlap >= bestOverlap - 1e-6) break;
    }
    if (overlap < bestOverlap - 1e-6) {
      bestOverlap = overlap;
      best = spot;
    }
  }
  return { x: best.x, y: best.y };
}

const round1 = (value) => Math.round(value * 10) / 10;

// Clamp every ruler endpoint to the room layout; collapsed rulers are dropped.
export function clampRulerMeasurementsToRooms(measurements, rooms) {
  const result = [];
  for (const measurement of measurements || []) {
    if (measurement.type !== 'ruler') {
      result.push(measurement);
      continue;
    }
    const p1 = clampPointToRooms(measurement.x1, measurement.y1, rooms);
    const p2 = clampPointToRooms(measurement.x2, measurement.y2, rooms);
    const x1 = round1(p1.x);
    const y1 = round1(p1.y);
    const x2 = round1(p2.x);
    const y2 = round1(p2.y);
    if (Math.hypot(x2 - x1, y2 - y1) < 0.5) continue;
    result.push({ ...measurement, x1, y1, x2, y2 });
  }
  return result;
}

// Where a new room is attached relative to the bounding box of the layout.
export function placeNewRoom(rooms, { width, depth }, direction = 'right') {
  const bounds = getRoomsBounds(rooms);
  const w = Number(width) || ROOM_LIMITS.defaultWidth;
  const d = Number(depth) || ROOM_LIMITS.defaultDepth;

  switch (direction) {
    case 'left':
      return { x: bounds.minX - w, y: bounds.minY };
    case 'above':
      return { x: bounds.minX, y: bounds.minY - d };
    case 'below':
      return { x: bounds.minX, y: bounds.maxY };
    case 'right':
    default:
      return { x: bounds.maxX, y: bounds.minY };
  }
}

// Resize one room and push any rooms it would overlap away from it. Returns
// the new room list plus the total shift applied to every moved room.
export function planRoomResize(rooms, roomId, { width, height, height3D, name } = {}) {
  const list = Array.isArray(rooms) ? rooms : [];
  const target = list.find(room => room.id === roomId) || list[0];
  if (!target) {
    return { rooms: list, shifts: new Map(), target: null };
  }

  const dims = normalizeRoomDimensions(
    {
      width: width ?? target.width,
      height: height ?? target.depth,
      height3D: height3D ?? target.height,
    },
    { width: target.width, height: target.depth, height3D: target.height }
  );
  const nextName = typeof name === 'string' && name.trim()
    ? name.trim()
    : getRoomNameForDimensions(dims.roomWidth, dims.roomHeight, dims.roomHeight3D);

  const updated = {
    ...target,
    name: nextName,
    width: dims.roomWidth,
    depth: dims.roomHeight,
    height: dims.roomHeight3D,
  };
  const updatedRooms = list.map(room => (room.id === target.id ? updated : { ...room }));
  const { rooms: separated, shifts } = pushOverlappingRooms(updatedRooms, target.id, true);
  return {
    rooms: separated,
    shifts,
    target: separated.find(room => room.id === target.id) || updated,
  };
}

// How many items would have to be moved when resizing one room to width x depth,
// and how many of them are larger than the new room.
export function getRoomChangeImpact(furniture, rooms, roomId, width, depth) {
  const list = Array.isArray(rooms) ? rooms : [];
  const target = list.find(room => room.id === roomId) || list[0];
  if (!target) return { moved: 0, tooLarge: 0, shiftedRooms: 0 };

  const w = Number(width);
  const d = Number(depth);
  if (!Number.isFinite(w) || !Number.isFinite(d)) {
    return { moved: 0, tooLarge: 0, shiftedRooms: 0 };
  }

  const dims = normalizeRoomDimensions(
    { width: w, height: d, height3D: target.height },
    { width: target.width, height: target.depth, height3D: target.height }
  );
  const plan = planRoomResize(list, target.id, {
    width: dims.roomWidth,
    height: dims.roomHeight,
    height3D: dims.roomHeight3D,
    name: target.name,
  });

  let moved = 0;
  let tooLarge = 0;
  for (const item of furniture || []) {
    const oldRoom = findRoomForItem(list, item);
    if (!oldRoom || oldRoom.id !== target.id) continue;
    if (!isItemInsideRooms(item, plan.rooms)) {
      moved += 1;
      const footprint = getFootprint(item);
      if (footprint.width > dims.roomWidth + 0.01 || footprint.depth > dims.roomHeight + 0.01) {
        tooLarge += 1;
      }
    }
  }

  return { moved, tooLarge, shiftedRooms: plan.shifts.size };
}
