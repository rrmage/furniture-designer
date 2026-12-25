import { normalizeRotation } from './rotation';
import {
  clampItemToRooms,
  clampRulerMeasurementsToRooms,
  normalizeRoom,
  normalizeRooms,
} from './rooms';
import {
  applyRoomRemoveToDoc,
  applyRoomResizeToDoc,
  createDocSnapshot,
  docsEqual,
  normalizeItem,
  normalizeMeasurementData,
} from './document';

// History entries describe edits to the project document. The current document
// is always reproducible by replaying the applied entries on top of historyBase.
// This is what makes selective undo (reverting / removing a single edit while
// keeping the others) safe: the remaining edits are simply replayed.

export const HISTORY_ACTIONS = Object.freeze({
  ADD_ITEM: 'item.add',
  REMOVE_ITEM: 'item.remove',
  UPDATE_ITEM: 'item.update',
  MOVE_ITEMS: 'items.move',
  RESIZE_ROOM: 'room.resize',
  ADD_ROOM: 'room.add',
  REMOVE_ROOM: 'room.remove',
  GROUP_ITEMS: 'items.group',
  UNGROUP_ITEMS: 'items.ungroup',
  ADD_MEASUREMENT: 'measurement.add',
  REMOVE_MEASUREMENT: 'measurement.remove',
  CLEAR_MEASUREMENTS: 'measurements.clear',
  CLEAR_FURNITURE: 'furniture.clear',
  REPLACE_PROJECT: 'project.replace',
});

export const HISTORY_STATUS = Object.freeze({
  APPLIED: 'applied',
  UNDONE: 'undone',
  REVERTED: 'reverted',
});

export const MAX_HISTORY_ENTRIES = 60;
export const COALESCE_WINDOW_MS = 800;

const STATUS_VALUES = new Set(Object.values(HISTORY_STATUS));
const ACTION_VALUES = new Set(Object.values(HISTORY_ACTIONS));

const fail = (doc, reason, reasonLabel) => ({
  doc,
  changed: false,
  reason,
  reasonLabel: reasonLabel || null,
});

const sameId = (a, b) => a === b;

// Validate and normalise a complete document payload (used for the history
// base and for "replace project" edits).
export const normalizeDocSnapshot = (raw) => {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.furniture)) return null;

  // New snapshots store `rooms`; older ones only have the single-room fields.
  const rooms = normalizeRooms(raw.rooms, {
    roomName: raw.roomName,
    roomWidth: raw.roomWidth,
    roomHeight: raw.roomHeight,
    roomHeight3D: raw.roomHeight3D,
  });

  const furniture = raw.furniture
    .filter((item) => item && typeof item === 'object' && item.id != null)
    .map((item) => normalizeItem(item))
    .map((item) => clampItemToRooms(item, rooms));

  const itemIds = new Set(furniture.map((item) => item.id));
  const usedMeasurementIds = new Set();
  const measurements = [];
  if (Array.isArray(raw.measurements)) {
    for (const rawMeasurement of raw.measurements) {
      const measurement = normalizeMeasurementData(rawMeasurement);
      if (!measurement || measurement.id == null) continue;
      if (usedMeasurementIds.has(measurement.id)) continue;
      if (
        measurement.type === 'furniture' &&
        (!itemIds.has(measurement.itemA) || !itemIds.has(measurement.itemB))
      ) {
        continue;
      }
      usedMeasurementIds.add(measurement.id);
      measurements.push(measurement);
    }
  }

  return {
    rooms,
    furniture,
    measurements: clampRulerMeasurementsToRooms(measurements, rooms),
  };
};

// Apply one history entry to a document snapshot. Returns a new document plus
// whether the entry actually changed anything (and why not, if it didn't).
export function applyHistoryEntry(doc, entry) {
  switch (entry.action) {
    case HISTORY_ACTIONS.ADD_ITEM: {
      if (!entry.item || entry.item.id == null) return fail(doc, 'invalid', 'Invalid entry');
      if (doc.furniture.some((item) => sameId(item.id, entry.item.id))) {
        return fail(doc, 'item-exists', 'Item already exists');
      }
      const item = clampItemToRooms(normalizeItem(entry.item), doc.rooms);
      return { doc: { ...doc, furniture: [...doc.furniture, item] }, changed: true };
    }

    case HISTORY_ACTIONS.REMOVE_ITEM: {
      if (!doc.furniture.some((item) => sameId(item.id, entry.itemId))) {
        return fail(doc, 'missing-item', 'Item no longer exists');
      }
      return {
        doc: {
          ...doc,
          furniture: doc.furniture.filter((item) => !sameId(item.id, entry.itemId)),
          measurements: doc.measurements.filter(
            (measurement) =>
              !(
                measurement.type === 'furniture' &&
                (sameId(measurement.itemA, entry.itemId) ||
                  sameId(measurement.itemB, entry.itemId))
              )
          ),
        },
        changed: true,
      };
    }

    case HISTORY_ACTIONS.UPDATE_ITEM: {
      const index = doc.furniture.findIndex((item) => sameId(item.id, entry.itemId));
      if (index < 0) return fail(doc, 'missing-item', 'Item no longer exists');

      const previous = doc.furniture[index];
      let next = { ...previous };
      for (const [key, value] of Object.entries(entry.fields || {})) {
        if (value === null) {
          delete next[key];
        } else if (value && typeof value === 'object') {
          next[key] = { ...value };
        } else {
          next[key] = value;
        }
      }
      if (entry.fields && 'rotation' in entry.fields) {
        next.rotation = normalizeRotation(next.rotation);
      }
      if (
        ['width', 'depth', 'height', 'rotation', 'x', 'y'].some(
          (key) => entry.fields && key in entry.fields
        )
      ) {
        next = clampItemToRooms(next, doc.rooms);
      }

      if (JSON.stringify(previous) === JSON.stringify(next)) {
        return fail(doc, 'unchanged', 'No change at this point');
      }
      return {
        doc: {
          ...doc,
          furniture: doc.furniture.map((item, i) => (i === index ? next : item)),
        },
        changed: true,
      };
    }

    case HISTORY_ACTIONS.MOVE_ITEMS: {
      if (!Array.isArray(entry.moves) || entry.moves.length === 0) {
        return fail(doc, 'invalid', 'Invalid entry');
      }
      const moves = new Map(entry.moves.map((move) => [move.id, move]));
      let found = false;
      let changed = false;
      const furniture = doc.furniture.map((item) => {
        const move = moves.get(item.id);
        if (!move) return item;
        found = true;
        const next = clampItemToRooms({ ...item, x: move.x, y: move.y }, doc.rooms);
        if (next.x !== item.x || next.y !== item.y) changed = true;
        return next;
      });
      if (!found) return fail(doc, 'missing-item', 'Item no longer exists');
      if (!changed) return fail(doc, 'unchanged', 'Items are already at this position');
      return { doc: { ...doc, furniture }, changed: true };
    }

    case HISTORY_ACTIONS.RESIZE_ROOM: {
      const nextDoc = applyRoomResizeToDoc(doc, {
        roomId: entry.roomId ?? doc.rooms[0]?.id,
        width: entry.width,
        height: entry.height,
        height3D: entry.height3D,
        name: entry.name,
      });
      if (docsEqual(doc, nextDoc)) return fail(doc, 'unchanged', 'No change at this point');
      return { doc: nextDoc, changed: true };
    }

    case HISTORY_ACTIONS.ADD_ROOM: {
      if (!entry.room || entry.room.id == null) {
        return fail(doc, 'invalid', 'Invalid entry');
      }
      if (doc.rooms.some((room) => sameId(room.id, entry.room.id))) {
        return fail(doc, 'room-exists', 'Room already exists');
      }
      const room = normalizeRoom(entry.room, doc.rooms.length);
      return { doc: { ...doc, rooms: [...doc.rooms, room] }, changed: true };
    }

    case HISTORY_ACTIONS.REMOVE_ROOM: {
      if (doc.rooms.length <= 1) {
        return fail(doc, 'last-room', 'At least one room is required');
      }
      if (!doc.rooms.some((room) => sameId(room.id, entry.roomId))) {
        return fail(doc, 'missing-room', 'Room no longer exists');
      }
      const nextDoc = applyRoomRemoveToDoc(doc, entry.roomId);
      if (docsEqual(doc, nextDoc)) {
        return fail(doc, 'unchanged', 'Room could not be removed');
      }
      return { doc: nextDoc, changed: true };
    }

    case HISTORY_ACTIONS.GROUP_ITEMS: {
      const ids = new Set(entry.ids || []);
      let found = false;
      let changed = false;
      const furniture = doc.furniture.map((item) => {
        if (!ids.has(item.id)) return item;
        found = true;
        if (item.groupId === entry.groupId) return item;
        changed = true;
        return { ...item, groupId: entry.groupId };
      });
      if (!found) return fail(doc, 'missing-item', 'Items no longer exist');
      if (!changed) return fail(doc, 'unchanged', 'Items are already grouped');
      return { doc: { ...doc, furniture }, changed: true };
    }

    case HISTORY_ACTIONS.UNGROUP_ITEMS: {
      let found = false;
      const furniture = doc.furniture.map((item) => {
        if (item.groupId !== entry.groupId) return item;
        found = true;
        const { groupId: _removed, ...rest } = item;
        return rest;
      });
      if (!found) return fail(doc, 'missing-item', 'Group no longer exists');
      return { doc: { ...doc, furniture }, changed: true };
    }

    case HISTORY_ACTIONS.ADD_MEASUREMENT: {
      const measurement = normalizeMeasurementData(entry.measurement);
      if (!measurement || measurement.id == null) {
        return fail(doc, 'invalid', 'Invalid measurement');
      }
      if (doc.measurements.some((m) => sameId(m.id, measurement.id))) {
        return fail(doc, 'measurement-exists', 'Measurement already exists');
      }

      let nextMeasurement = measurement;
      if (measurement.type === 'ruler') {
        const [clamped] = clampRulerMeasurementsToRooms([measurement], doc.rooms);
        if (!clamped) return fail(doc, 'out-of-bounds', 'Ruler no longer fits in the room');
        nextMeasurement = clamped;
      } else {
        const itemIds = new Set(doc.furniture.map((item) => item.id));
        if (!itemIds.has(measurement.itemA) || !itemIds.has(measurement.itemB)) {
          return fail(doc, 'missing-item', 'Measured item no longer exists');
        }
      }

      return {
        doc: { ...doc, measurements: [...doc.measurements, nextMeasurement] },
        changed: true,
      };
    }

    case HISTORY_ACTIONS.REMOVE_MEASUREMENT: {
      if (!doc.measurements.some((m) => sameId(m.id, entry.measurementId))) {
        return fail(doc, 'missing-measurement', 'Measurement no longer exists');
      }
      return {
        doc: {
          ...doc,
          measurements: doc.measurements.filter(
            (m) => !sameId(m.id, entry.measurementId)
          ),
        },
        changed: true,
      };
    }

    case HISTORY_ACTIONS.CLEAR_MEASUREMENTS: {
      if (doc.measurements.length === 0) return fail(doc, 'unchanged', 'No measurements to clear');
      return { doc: { ...doc, measurements: [] }, changed: true };
    }

    case HISTORY_ACTIONS.CLEAR_FURNITURE: {
      const hasGaps = doc.measurements.some((m) => m.type !== 'ruler');
      if (doc.furniture.length === 0 && !hasGaps) {
        return fail(doc, 'unchanged', 'Nothing to clear');
      }
      return {
        doc: {
          ...doc,
          furniture: [],
          // Ruler annotations are independent of furniture; gaps are not.
          measurements: doc.measurements.filter((m) => m.type === 'ruler'),
        },
        changed: true,
      };
    }

    case HISTORY_ACTIONS.REPLACE_PROJECT: {
      const nextDoc = normalizeDocSnapshot(entry.doc);
      if (!nextDoc) return fail(doc, 'invalid', 'Invalid project data');
      if (docsEqual(doc, nextDoc)) return fail(doc, 'unchanged', 'Project is already identical');
      return { doc: nextDoc, changed: true };
    }

    default:
      return fail(doc, 'invalid', 'Unknown edit type');
  }
}

// Recompute the document from the history base and every entry that is
// currently applied. `results` reports, per entry id, whether an applied entry
// had an effect (or why it was skipped).
export function replayHistory(baseDoc, entries) {
  let doc = createDocSnapshot(baseDoc);
  const results = {};

  for (const entry of entries || []) {
    if (entry.status === HISTORY_STATUS.APPLIED) {
      const outcome = applyHistoryEntry(doc, entry);
      doc = outcome.doc;
      results[entry.id] = {
        status: entry.status,
        effective: Boolean(outcome.changed),
        reason: outcome.reason || null,
        reasonLabel: outcome.reasonLabel || null,
      };
    } else {
      results[entry.id] = {
        status: entry.status,
        effective: false,
        reason: null,
        reasonLabel: null,
      };
    }
  }

  return { doc, results };
}

// The edit that Undo would step back over. When replay `results` are given,
// applied entries that currently have no effect (e.g. edits to an item whose
// "add" was reverted) are skipped so that Undo always does something visible.
export function getUndoEntry(entries, results = null) {
  for (let i = (entries || []).length - 1; i >= 0; i -= 1) {
    const entry = entries[i];
    if (entry.status !== HISTORY_STATUS.APPLIED) continue;
    if (results && !results[entry.id]?.effective) continue;
    return entry;
  }
  return null;
}

export function getRedoEntry(entries) {
  for (let i = 0; i < entries.length; i += 1) {
    if (entries[i].status === HISTORY_STATUS.UNDONE) return entries[i];
  }
  return null;
}

// Keep only the newest `max` entries; older applied entries are folded into a
// new base snapshot so the current document stays identical.
export function trimHistory(baseDoc, entries, max = MAX_HISTORY_ENTRIES) {
  if (!entries || entries.length <= max) {
    return { base: baseDoc, entries: entries || [] };
  }
  const overflow = entries.length - max;
  const dropped = entries.slice(0, overflow);
  const kept = entries.slice(overflow);
  const { doc: nextBase } = replayHistory(baseDoc, dropped);
  return { base: nextBase, entries: kept };
}

// Add a freshly performed edit to the history. Undone (redoable) entries are
// discarded, consecutive edits with the same coalesceKey are merged when they
// arrive quickly (e.g. typing in a number field), and the history is capped.
export function appendHistoryEntry(baseDoc, entries, entry, now = Date.now()) {
  let nextEntries = (entries || []).filter(
    (item) => item.status !== HISTORY_STATUS.UNDONE
  );
  const last = nextEntries[nextEntries.length - 1];
  const canCoalesce =
    last &&
    entry.coalesceKey &&
    last.status === HISTORY_STATUS.APPLIED &&
    last.action === entry.action &&
    last.coalesceKey === entry.coalesceKey &&
    now - (last.timestamp || 0) <= COALESCE_WINDOW_MS;

  if (canCoalesce) {
    const merged = {
      ...last,
      ...entry,
      id: last.id,
      timestamp: now,
      status: HISTORY_STATUS.APPLIED,
    };
    nextEntries = [...nextEntries.slice(0, -1), merged];
  } else {
    nextEntries = [
      ...nextEntries,
      {
        ...entry,
        id: entry.id ?? `edit-${now}-${nextEntries.length + 1}`,
        timestamp: now,
        status: HISTORY_STATUS.APPLIED,
      },
    ];
  }

  const trimmed = trimHistory(baseDoc, nextEntries);
  return { base: trimmed.base, entries: trimmed.entries };
}

const normalizeHistoryFields = (raw) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const fields = {};
  let count = 0;

  for (const [key, value] of Object.entries(raw)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    if (value === undefined || value === null) {
      fields[key] = null;
      count += 1;
    } else if (typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean') {
      fields[key] = value;
      count += 1;
    } else if (typeof value === 'object' && !Array.isArray(value)) {
      fields[key] = { ...value };
      count += 1;
    }
  }

  return count > 0 ? fields : null;
};

// Validate an entry loaded from localStorage / JSON. Returns null for entries
// that cannot be replayed safely.
export function normalizeHistoryEntry(raw, fallbackId = null) {
  if (!raw || typeof raw !== 'object' || !ACTION_VALUES.has(raw.action)) return null;

  const id = raw.id != null ? raw.id : fallbackId;
  if (id == null) return null;

  const base = {
    id,
    action: raw.action,
    label:
      typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim() : 'Edit',
    icon: typeof raw.icon === 'string' && raw.icon ? raw.icon : '•',
    timestamp: Number.isFinite(raw.timestamp) ? raw.timestamp : 0,
    status: STATUS_VALUES.has(raw.status) ? raw.status : HISTORY_STATUS.APPLIED,
    ...(typeof raw.coalesceKey === 'string' ? { coalesceKey: raw.coalesceKey } : {}),
  };

  switch (raw.action) {
    case HISTORY_ACTIONS.ADD_ITEM: {
      if (!raw.item || typeof raw.item !== 'object' || raw.item.id == null) return null;
      return { ...base, item: normalizeItem(raw.item) };
    }

    case HISTORY_ACTIONS.REMOVE_ITEM: {
      if (raw.itemId == null) return null;
      return { ...base, itemId: raw.itemId };
    }

    case HISTORY_ACTIONS.UPDATE_ITEM: {
      if (raw.itemId == null) return null;
      const fields = normalizeHistoryFields(raw.fields);
      if (!fields) return null;
      return { ...base, itemId: raw.itemId, fields };
    }

    case HISTORY_ACTIONS.MOVE_ITEMS: {
      if (!Array.isArray(raw.moves)) return null;
      const moves = raw.moves
        .filter(
          (move) =>
            move &&
            move.id != null &&
            Number.isFinite(Number(move.x)) &&
            Number.isFinite(Number(move.y))
        )
        .map((move) => ({ id: move.id, x: Number(move.x), y: Number(move.y) }));
      if (moves.length === 0) return null;
      return {
        ...base,
        moves,
        ...(raw.itemId != null ? { itemId: raw.itemId } : {}),
      };
    }

    case HISTORY_ACTIONS.RESIZE_ROOM: {
      const width = Number(raw.width);
      const height = Number(raw.height);
      const height3D = Number(raw.height3D);
      if (![width, height, height3D].every(Number.isFinite)) return null;
      return {
        ...base,
        ...(raw.roomId != null ? { roomId: raw.roomId } : {}),
        width,
        height,
        height3D,
        ...(typeof raw.name === 'string' && raw.name.trim()
          ? { name: raw.name.trim() }
          : {}),
      };
    }

    case HISTORY_ACTIONS.ADD_ROOM: {
      if (!raw.room || typeof raw.room !== 'object' || raw.room.id == null) return null;
      return { ...base, room: normalizeRoom(raw.room) };
    }

    case HISTORY_ACTIONS.REMOVE_ROOM: {
      if (raw.roomId == null) return null;
      return { ...base, roomId: raw.roomId };
    }

    case HISTORY_ACTIONS.GROUP_ITEMS: {
      if (!Array.isArray(raw.ids) || raw.groupId == null) return null;
      const ids = Array.from(
        new Set(raw.ids.filter((id) => id != null))
      );
      if (ids.length === 0) return null;
      return { ...base, ids, groupId: raw.groupId };
    }

    case HISTORY_ACTIONS.UNGROUP_ITEMS: {
      if (raw.groupId == null) return null;
      return { ...base, groupId: raw.groupId };
    }

    case HISTORY_ACTIONS.ADD_MEASUREMENT: {
      const measurement = normalizeMeasurementData(raw.measurement);
      if (!measurement || measurement.id == null) return null;
      return { ...base, measurement };
    }

    case HISTORY_ACTIONS.REMOVE_MEASUREMENT: {
      if (raw.measurementId == null) return null;
      return { ...base, measurementId: raw.measurementId };
    }

    case HISTORY_ACTIONS.CLEAR_MEASUREMENTS:
    case HISTORY_ACTIONS.CLEAR_FURNITURE:
      return base;

    case HISTORY_ACTIONS.REPLACE_PROJECT: {
      const doc = normalizeDocSnapshot(raw.doc);
      if (!doc) return null;
      return { ...base, doc };
    }

    default:
      return null;
  }
}
