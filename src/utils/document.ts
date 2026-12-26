import type { DocSnapshot, FurnitureItem, Measurement, Room, RoomSurface } from '../types/domain';
import { normalizeRotation } from './rotation';
import { normalizeRoomSurface } from './palettes';
import {
  clampOpeningsToHosts,
  cloneOpening,
  isPartitionItem,
  normalizeOpening,
} from './architecture';
import {
  clampItemToRooms,
  clampRulerMeasurementsToRooms,
  findRoomForItem,
  findRoomForPoint,
  isPointInRoom,
  normalizeRoom,
  normalizeRooms,
  planRoomResize,
} from './rooms';

// Shared helpers for the editable project document
// (rooms + furniture + openings + measurements). Used by the store and the history engine.

export const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(value, max));

export const normalizeItem = (item: Partial<FurnitureItem> & Record<string, unknown>): FurnitureItem => ({
  ...(item as FurnitureItem),
  x: Number(item.x) || 0,
  y: Number(item.y) || 0,
  width: Number(item.width) || 50,
  depth: Number(item.depth) || 50,
  height: Number(item.height) || 50,
  price: Number(item.price) || 0,
  rotation: normalizeRotation(item.rotation),
});

export const normalizeMeasurementData = (
  measurement: unknown,
  fallbackId: string | null = null
): Measurement | null => {
  if (!measurement || typeof measurement !== 'object') return null;
  const m = measurement as Record<string, unknown>;
  const id = (m.id != null ? String(m.id) : fallbackId) as string;

  if (m.type === 'ruler') {
    const x1 = Number(m.x1);
    const y1 = Number(m.y1);
    const x2 = Number(m.x2);
    const y2 = Number(m.y2);
    if (![x1, y1, x2, y2].every(Number.isFinite)) return null;
    if (Math.hypot(x2 - x1, y2 - y1) < 0.5) return null;
    const round1 = (value: number) => Math.round(value * 10) / 10;
    return {
      id,
      type: 'ruler',
      x1: round1(x1),
      y1: round1(y1),
      x2: round1(x2),
      y2: round1(y2),
    };
  }

  if (m.type === 'furniture') {
    const itemA = m.itemA as string | number | undefined;
    const itemB = m.itemB as string | number | undefined;
    if (itemA == null || itemB == null || itemA === itemB) return null;
    return { id, type: 'furniture', itemA, itemB };
  }

  return null;
};

export const cloneItem = (item: FurnitureItem): FurnitureItem => ({
  ...item,
  ...(item.rotation && typeof item.rotation === 'object'
    ? { rotation: { ...item.rotation } }
    : {}),
  ...(item.customBuild
    ? {
        customBuild: {
          ...item.customBuild,
          parts: item.customBuild.parts.map((p) => ({ ...p })),
          joints: item.customBuild.joints.map((j) => ({ ...j })),
        },
      }
    : {}),
});

export const cloneMeasurement = (measurement: Measurement): Measurement => ({ ...measurement });

export const cloneRoom = (room: Room): Room => ({
  ...room,
  ...(room.surface && typeof room.surface === 'object'
    ? { surface: { ...room.surface } }
    : {}),
});

const getItemCenterPoint = (item: Pick<FurnitureItem, 'x' | 'y' | 'width' | 'depth'>) => ({
  x: item.x + (Number(item.width) || 0) / 2,
  y: item.y + (Number(item.depth) || 0) / 2,
});

export interface DocSnapshotSource {
  rooms?: unknown[];
  roomName?: string;
  roomWidth?: number;
  roomHeight?: number;
  roomHeight3D?: number;
  furniture?: FurnitureItem[];
  openings?: DocSnapshot['openings'];
  measurements?: Measurement[];
}

export const createDocSnapshot = (source: DocSnapshotSource = {}): DocSnapshot => {
  const rooms = Array.isArray(source.rooms) && source.rooms.length > 0
    ? normalizeRooms(source.rooms)
    : normalizeRooms(null, {
        roomName: source.roomName,
        roomWidth: source.roomWidth,
        roomHeight: source.roomHeight,
        roomHeight3D: source.roomHeight3D,
      });

  const furniture = Array.isArray(source.furniture) ? source.furniture.map(cloneItem) : [];

  return {
    rooms,
    furniture,
    openings: Array.isArray(source.openings) ? source.openings.map(cloneOpening) : [],
    measurements: Array.isArray(source.measurements)
      ? source.measurements.map(cloneMeasurement)
      : [],
  };
};

export const applyRoomResizeToDoc = (
  doc: DocSnapshot,
  {
    roomId,
    width,
    height,
    height3D,
    name,
  }: { roomId?: string; width?: number; height?: number; height3D?: number; name?: string }
): DocSnapshot => {
  const rooms = Array.isArray(doc.rooms) && doc.rooms.length > 0
    ? doc.rooms
    : normalizeRooms(null, doc as unknown as Record<string, unknown>);
  const targetId = roomId != null && rooms.some((room) => room.id === roomId)
    ? roomId
    : rooms[0].id;

  const plan = planRoomResize(rooms, targetId, { width, height, height3D, name });
  const shiftFor = (id: string) => plan.shifts.get(id) || { dx: 0, dy: 0 };

  const furniture = doc.furniture.map((item) => {
    const oldRoom = findRoomForItem(rooms, item);
    const delta = oldRoom ? shiftFor(oldRoom.id) : { dx: 0, dy: 0 };
    const shifted = delta.dx || delta.dy
      ? { ...item, x: item.x + delta.dx, y: item.y + delta.dy }
      : item;
    return clampItemToRooms(shifted, plan.rooms, oldRoom ? oldRoom.id : targetId);
  });

  const openings = clampOpeningsToHosts(doc.openings || [], plan.rooms, furniture);

  const shiftedMeasurements = doc.measurements.map((measurement): Measurement => {
    if (measurement.type !== 'ruler') return measurement;
    const shiftPoint = (x: number, y: number) => {
      const oldRoom = findRoomForPoint(rooms, x, y);
      const delta = oldRoom ? shiftFor(oldRoom.id) : { dx: 0, dy: 0 };
      return { x: x + delta.dx, y: y + delta.dy };
    };
    const p1 = shiftPoint(measurement.x1, measurement.y1);
    const p2 = shiftPoint(measurement.x2, measurement.y2);
    return {
      ...measurement,
      x1: p1.x,
      y1: p1.y,
      x2: p2.x,
      y2: p2.y,
    };
  });

  return {
    rooms: plan.rooms,
    furniture,
    openings,
    measurements: clampRulerMeasurementsToRooms(shiftedMeasurements, plan.rooms),
  };
};

export const applyRoomAddToDoc = (doc: DocSnapshot, rawRoom: unknown): DocSnapshot => {
  const room = normalizeRoom(rawRoom as Record<string, unknown> | undefined, doc.rooms.length);
  return { ...doc, rooms: [...doc.rooms, room] };
};

export const applyRoomRemoveToDoc = (doc: DocSnapshot, roomId: string): DocSnapshot => {
  const roomList = Array.isArray(doc.rooms) ? doc.rooms : [];
  if (roomList.length <= 1) return doc;
  const target = roomList.find((room) => room.id === roomId);
  if (!target) return doc;

  const remainingRooms = roomList.filter((room) => room.id !== roomId);
  const removedItemIds = new Set<string | number>();
  const furniture = doc.furniture
    .filter((item) => {
      const center = getItemCenterPoint(item);
      if (isPointInRoom(target, center.x, center.y)) {
        removedItemIds.add(item.id);
        return false;
      }
      return true;
    })
    .map((item) => clampItemToRooms(item, remainingRooms));

  const remainingPartitionIds = new Set(
    furniture.filter(isPartitionItem).map((item) => item.id)
  );
  const rawOpenings = (doc.openings || []).filter((op) => {
    if (op.hostType === 'partition') {
      return op.partitionId != null && remainingPartitionIds.has(op.partitionId);
    }
    return op.roomId !== roomId;
  });
  const openings = clampOpeningsToHosts(rawOpenings, remainingRooms, furniture);

  const remainingMeasurements = doc.measurements.filter((measurement) => {
    if (measurement.type === 'ruler') {
      const mx = (measurement.x1 + measurement.x2) / 2;
      const my = (measurement.y1 + measurement.y2) / 2;
      return !isPointInRoom(target, mx, my);
    }
    return !removedItemIds.has(measurement.itemA) && !removedItemIds.has(measurement.itemB);
  });

  const measurements = clampRulerMeasurementsToRooms(remainingMeasurements, remainingRooms);

  return {
    rooms: remainingRooms,
    furniture,
    openings,
    measurements,
  };
};

export const applyRoomSurfaceToDoc = (
  doc: DocSnapshot,
  roomId: string,
  surfacePatch: Partial<RoomSurface> | Record<string, unknown> | null
): DocSnapshot => {
  const rooms = doc.rooms.map((room) => {
    if (room.id !== roomId) return room;
    if (surfacePatch === null) {
      const { surface: _removed, ...rest } = room;
      return rest;
    }
    const merged: Record<string, unknown> = { ...(room.surface || {}) };
    for (const [k, v] of Object.entries(surfacePatch || {})) {
      if (v === undefined) delete merged[k];
      else merged[k] = v;
    }
    const clean = normalizeRoomSurface(merged);
    if (!clean) {
      const { surface: _removed, ...rest } = room;
      return rest;
    }
    return { ...room, surface: clean };
  });
  return { ...doc, rooms };
};

export const docsEqual = (a: DocSnapshot, b: DocSnapshot): boolean =>
  JSON.stringify(a.rooms) === JSON.stringify(b.rooms) &&
  JSON.stringify(a.furniture) === JSON.stringify(b.furniture) &&
  JSON.stringify(a.openings || []) === JSON.stringify(b.openings || []) &&
  JSON.stringify(a.measurements) === JSON.stringify(b.measurements);

export { normalizeOpening };
