import { normalizeRotation } from './rotation';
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
// (rooms + furniture + measurements). Used by the store and the history engine.

export const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

export const normalizeItem = (item) => ({
  ...item,
  x: Number(item.x) || 0,
  y: Number(item.y) || 0,
  width: Number(item.width) || 50,
  depth: Number(item.depth) || 50,
  height: Number(item.height) || 50,
  price: Number(item.price) || 0,
  rotation: normalizeRotation(item.rotation),
});

// Validate and normalise a measurement. Ruler measurements store their two
// endpoints; furniture measurements reference two item ids and are resolved
// live (so the gap follows items when they move).
export const normalizeMeasurementData = (measurement, fallbackId = null) => {
  if (!measurement || typeof measurement !== 'object') return null;
  const id = measurement.id != null ? measurement.id : fallbackId;

  if (measurement.type === 'ruler') {
    const x1 = Number(measurement.x1);
    const y1 = Number(measurement.y1);
    const x2 = Number(measurement.x2);
    const y2 = Number(measurement.y2);
    if (![x1, y1, x2, y2].every(Number.isFinite)) return null;
    if (Math.hypot(x2 - x1, y2 - y1) < 0.5) return null;
    const round1 = (value) => Math.round(value * 10) / 10;
    return {
      id,
      type: 'ruler',
      x1: round1(x1),
      y1: round1(y1),
      x2: round1(x2),
      y2: round1(y2),
    };
  }

  if (measurement.type === 'furniture') {
    const { itemA, itemB } = measurement;
    if (itemA == null || itemB == null || itemA === itemB) return null;
    return { id, type: 'furniture', itemA, itemB };
  }

  return null;
};

export const cloneItem = (item) => ({
  ...item,
  ...(item.rotation && typeof item.rotation === 'object'
    ? { rotation: { ...item.rotation } }
    : {}),
});

export const cloneMeasurement = (measurement) => ({ ...measurement });

export const cloneRoom = (room) => ({ ...room });

const getItemCenterPoint = (item) => ({
  x: item.x + (Number(item.width) || 0) / 2,
  y: item.y + (Number(item.depth) || 0) / 2,
});

// Plain, detached snapshot of everything that undo/redo and selective history
// edits operate on (selection, view mode etc. are intentionally excluded).
export const createDocSnapshot = (source = {}) => {
  const rooms = Array.isArray(source.rooms) && source.rooms.length > 0
    ? normalizeRooms(source.rooms)
    : normalizeRooms(null, {
        roomName: source.roomName,
        roomWidth: source.roomWidth,
        roomHeight: source.roomHeight,
        roomHeight3D: source.roomHeight3D,
      });

  return {
    rooms,
    furniture: Array.isArray(source.furniture) ? source.furniture.map(cloneItem) : [],
    measurements: Array.isArray(source.measurements)
      ? source.measurements.map(cloneMeasurement)
      : [],
  };
};

// Resize one room, push neighbouring rooms that would overlap it and keep
// furniture / ruler annotations inside the updated layout.
export const applyRoomResizeToDoc = (doc, { roomId, width, height, height3D, name }) => {
  const rooms = Array.isArray(doc.rooms) && doc.rooms.length > 0
    ? doc.rooms
    : normalizeRooms(null, doc);
  const targetId = roomId != null && rooms.some(room => room.id === roomId)
    ? roomId
    : rooms[0].id;

  const plan = planRoomResize(rooms, targetId, { width, height, height3D, name });
  const shiftFor = (id) => plan.shifts.get(id) || { dx: 0, dy: 0 };

  const furniture = doc.furniture.map((item) => {
    const oldRoom = findRoomForItem(rooms, item);
    const delta = oldRoom ? shiftFor(oldRoom.id) : { dx: 0, dy: 0 };
    const shifted = delta.dx || delta.dy
      ? { ...item, x: item.x + delta.dx, y: item.y + delta.dy }
      : item;
    return clampItemToRooms(shifted, plan.rooms, oldRoom ? oldRoom.id : targetId);
  });

  // Points inside a pushed room move together with that room; remaining
  // outliers are clamped to the closest room afterwards.
  const shiftedMeasurements = doc.measurements.map((measurement) => {
    if (measurement.type !== 'ruler') return measurement;
    const shiftPoint = (x, y) => {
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
    measurements: clampRulerMeasurementsToRooms(shiftedMeasurements, plan.rooms),
  };
};

export const applyRoomAddToDoc = (doc, rawRoom) => {
  const room = normalizeRoom(rawRoom, doc.rooms.length);
  return { ...doc, rooms: [...doc.rooms, room] };
};

// Remove a room together with the furniture whose centre is inside it, ruler
// measurements located there and furniture gaps that referenced removed items.
export const applyRoomRemoveToDoc = (doc, roomId) => {
  const rooms = Array.isArray(doc.rooms) ? doc.rooms : [];
  if (rooms.length <= 1) return doc;
  const target = rooms.find(room => room.id === roomId);
  if (!target) return doc;

  const remainingRooms = rooms.filter(room => room.id !== roomId);
  const removedItemIds = new Set();
  const furniture = doc.furniture
    .filter((item) => {
      const center = getItemCenterPoint(item);
      if (isPointInRoom(target, center.x, center.y)) {
        removedItemIds.add(item.id);
        return false;
      }
      return true;
    })
    // Items that straddled the removed room are kept inside what is left.
    .map(item => clampItemToRooms(item, remainingRooms));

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
    measurements,
  };
};

export const docsEqual = (a, b) =>
  JSON.stringify(a.rooms) === JSON.stringify(b.rooms) &&
  JSON.stringify(a.furniture) === JSON.stringify(b.furniture) &&
  JSON.stringify(a.measurements) === JSON.stringify(b.measurements);
