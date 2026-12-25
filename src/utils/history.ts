import type {
  DocSnapshot,
  HistoryEntry,
  HistoryResultEntry,
  HistoryStatus,
  Measurement,
  Rotation3D,
} from '../types/domain';
import { normalizeRotation } from './rotation';
import {
  clampOpeningToHost,
  clampOpeningsToHosts,
  normalizeOpening,
} from './architecture';
import {
  clampItemToRooms,
  clampRulerMeasurementsToRooms,
  normalizeRoom,
  normalizeRooms,
} from './rooms';
import {
  applyRoomRemoveToDoc,
  applyRoomResizeToDoc,
  applyRoomSurfaceToDoc,
  createDocSnapshot,
  docsEqual,
  normalizeItem,
  normalizeMeasurementData,
} from './document';

export const HISTORY_ACTIONS = Object.freeze({
  ADD_ITEM: 'item.add',
  REMOVE_ITEM: 'item.remove',
  UPDATE_ITEM: 'item.update',
  MOVE_ITEMS: 'items.move',
  RESIZE_ROOM: 'room.resize',
  ADD_ROOM: 'room.add',
  REMOVE_ROOM: 'room.remove',
  UPDATE_ROOM_SURFACE: 'room.surface',
  GROUP_ITEMS: 'items.group',
  UNGROUP_ITEMS: 'items.ungroup',
  ADD_OPENING: 'opening.add',
  UPDATE_OPENING: 'opening.update',
  MOVE_OPENING: 'opening.move',
  REMOVE_OPENING: 'opening.remove',
  ADD_MEASUREMENT: 'measurement.add',
  REMOVE_MEASUREMENT: 'measurement.remove',
  CLEAR_MEASUREMENTS: 'measurements.clear',
  CLEAR_FURNITURE: 'furniture.clear',
  REPLACE_PROJECT: 'project.replace',
} as const);

export const HISTORY_STATUS = Object.freeze({
  APPLIED: 'applied',
  UNDONE: 'undone',
  REVERTED: 'reverted',
} as const);

export const MAX_HISTORY_ENTRIES = 60;
export const COALESCE_WINDOW_MS = 800;

const STATUS_VALUES = new Set<string>(Object.values(HISTORY_STATUS));
const ACTION_VALUES = new Set<string>(Object.values(HISTORY_ACTIONS));

export interface ApplyHistoryOutcome {
  doc: DocSnapshot;
  changed: boolean;
  reason?: string;
  reasonLabel?: string | null;
}

const fail = (doc: DocSnapshot, reason: string, reasonLabel?: string | null): ApplyHistoryOutcome => ({
  doc,
  changed: false,
  reason,
  reasonLabel: reasonLabel || null,
});

const sameId = (a: unknown, b: unknown): boolean => a === b;

export const normalizeDocSnapshot = (raw: unknown): DocSnapshot | null => {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.furniture)) return null;

  const rooms = normalizeRooms(r.rooms, {
    roomName: typeof r.roomName === 'string' ? r.roomName : undefined,
    roomWidth: typeof r.roomWidth === 'number' ? r.roomWidth : undefined,
    roomHeight: typeof r.roomHeight === 'number' ? r.roomHeight : undefined,
    roomHeight3D: typeof r.roomHeight3D === 'number' ? r.roomHeight3D : undefined,
  });

  const furniture = r.furniture
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object' && (item as Record<string, unknown>).id != null)
    .map((item) => normalizeItem(item))
    .map((item) => clampItemToRooms(item, rooms));

  const openings = clampOpeningsToHosts(Array.isArray(r.openings) ? r.openings : [], rooms, furniture);

  const itemIds = new Set(furniture.map((item) => item.id));
  const usedMeasurementIds = new Set<string | number>();
  const measurements: Measurement[] = [];
  if (Array.isArray(r.measurements)) {
    for (const rawMeasurement of r.measurements) {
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
    openings,
    measurements: clampRulerMeasurementsToRooms(measurements, rooms),
  };
};

export function applyHistoryEntry(doc: DocSnapshot, entry: HistoryEntry): ApplyHistoryOutcome {
  const openingsList = Array.isArray(doc.openings) ? doc.openings : [];
  const e = entry as Record<string, unknown>;

  switch (entry.action) {
    case HISTORY_ACTIONS.ADD_ITEM: {
      const rawItem = e.item as Record<string, unknown> | undefined;
      if (!rawItem || rawItem.id == null) return fail(doc, 'invalid', 'Invalid entry');
      if (doc.furniture.some((item) => sameId(item.id, rawItem.id))) {
        return fail(doc, 'item-exists', 'Item already exists');
      }
      const item = clampItemToRooms(normalizeItem(rawItem), doc.rooms);
      return { doc: { ...doc, furniture: [...doc.furniture, item] }, changed: true };
    }

    case HISTORY_ACTIONS.REMOVE_ITEM: {
      if (!doc.furniture.some((item) => sameId(item.id, e.itemId))) {
        return fail(doc, 'missing-item', 'Item no longer exists');
      }
      const furniture = doc.furniture.filter((item) => !sameId(item.id, e.itemId));
      const openings = openingsList.filter(
        (op) => !(op.hostType === 'partition' && sameId(op.partitionId, e.itemId))
      );
      return {
        doc: {
          ...doc,
          furniture,
          openings,
          measurements: doc.measurements.filter(
            (measurement) =>
              !(
                measurement.type === 'furniture' &&
                (sameId(measurement.itemA, e.itemId) ||
                  sameId(measurement.itemB, e.itemId))
              )
          ),
        },
        changed: true,
      };
    }

    case HISTORY_ACTIONS.UPDATE_ITEM: {
      const index = doc.furniture.findIndex((item) => sameId(item.id, e.itemId));
      if (index < 0) return fail(doc, 'missing-item', 'Item no longer exists');

      const previous = doc.furniture[index];
      const fields = (e.fields as Record<string, unknown>) || {};
      const nextObj: Record<string, unknown> = { ...previous };
      for (const [key, value] of Object.entries(fields)) {
        if (value === null) {
          delete nextObj[key];
        } else if (value && typeof value === 'object') {
          nextObj[key] = { ...(value as Record<string, unknown>) };
        } else {
          nextObj[key] = value;
        }
      }
      if ('rotation' in fields) {
        nextObj.rotation = normalizeRotation(
          nextObj.rotation as Rotation3D | number | null | undefined
        );
      }
      let next = nextObj as unknown as typeof previous;
      if (['width', 'depth', 'height', 'rotation', 'x', 'y'].some((key) => key in fields)) {
        next = clampItemToRooms(next, doc.rooms);
      }

      if (JSON.stringify(previous) === JSON.stringify(next)) {
        return fail(doc, 'unchanged', 'No change at this point');
      }
      const furniture = doc.furniture.map((item, i) => (i === index ? next : item));
      const openings = clampOpeningsToHosts(openingsList, doc.rooms, furniture);
      return {
        doc: {
          ...doc,
          furniture,
          openings,
        },
        changed: true,
      };
    }

    case HISTORY_ACTIONS.MOVE_ITEMS: {
      const movesArr = e.moves as Array<{ id: string | number; x: number; y: number }> | undefined;
      if (!Array.isArray(movesArr) || movesArr.length === 0) {
        return fail(doc, 'invalid', 'Invalid entry');
      }
      const moves = new Map(movesArr.map((move) => [move.id, move]));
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
        roomId: (e.roomId as string | undefined) ?? doc.rooms[0]?.id,
        width: e.width as number | undefined,
        height: e.height as number | undefined,
        height3D: e.height3D as number | undefined,
        name: e.name as string | undefined,
      });
      if (docsEqual(doc, nextDoc)) return fail(doc, 'unchanged', 'No change at this point');
      return { doc: nextDoc, changed: true };
    }

    case HISTORY_ACTIONS.ADD_ROOM: {
      const rawRoom = e.room as Record<string, unknown> | undefined;
      if (!rawRoom || rawRoom.id == null) {
        return fail(doc, 'invalid', 'Invalid entry');
      }
      if (doc.rooms.some((room) => sameId(room.id, rawRoom.id))) {
        return fail(doc, 'room-exists', 'Room already exists');
      }
      const room = normalizeRoom(rawRoom, doc.rooms.length);
      return { doc: { ...doc, rooms: [...doc.rooms, room] }, changed: true };
    }

    case HISTORY_ACTIONS.REMOVE_ROOM: {
      if (doc.rooms.length <= 1) {
        return fail(doc, 'last-room', 'At least one room is required');
      }
      if (!doc.rooms.some((room) => sameId(room.id, e.roomId))) {
        return fail(doc, 'missing-room', 'Room no longer exists');
      }
      const nextDoc = applyRoomRemoveToDoc(doc, e.roomId as string);
      if (docsEqual(doc, nextDoc)) {
        return fail(doc, 'unchanged', 'Room could not be removed');
      }
      return { doc: nextDoc, changed: true };
    }

    case HISTORY_ACTIONS.UPDATE_ROOM_SURFACE: {
      if (Array.isArray(e.updates)) {
        let nextDoc = doc;
        for (const u of e.updates as Array<{ roomId: string; surface: Record<string, unknown> | null }>) {
          nextDoc = applyRoomSurfaceToDoc(nextDoc, u.roomId, u.surface);
        }
        if (docsEqual(doc, nextDoc)) return fail(doc, 'unchanged', 'No change at this point');
        return { doc: nextDoc, changed: true };
      }
      if (!doc.rooms.some((r) => sameId(r.id, e.roomId))) {
        return fail(doc, 'missing-room', 'Room no longer exists');
      }
      const nextDoc = applyRoomSurfaceToDoc(
        doc,
        e.roomId as string,
        e.surface as Record<string, unknown> | null
      );
      if (docsEqual(doc, nextDoc)) return fail(doc, 'unchanged', 'No change at this point');
      return { doc: nextDoc, changed: true };
    }

    case HISTORY_ACTIONS.ADD_OPENING: {
      const opening = normalizeOpening(e.opening);
      if (!opening || opening.id == null) return fail(doc, 'invalid', 'Invalid opening');
      if (openingsList.some((o) => sameId(o.id, opening.id))) {
        return fail(doc, 'opening-exists', 'Opening already exists');
      }
      const clamped = clampOpeningToHost(opening, doc.rooms, doc.furniture);
      if (!clamped) return fail(doc, 'missing-host', 'Target wall no longer exists');
      return {
        doc: { ...doc, openings: [...openingsList, clamped] },
        changed: true,
      };
    }

    case HISTORY_ACTIONS.UPDATE_OPENING: {
      const idx = openingsList.findIndex((o) => sameId(o.id, e.openingId));
      if (idx < 0) return fail(doc, 'missing-opening', 'Opening no longer exists');
      const prev = openingsList[idx];
      const nextObj: Record<string, unknown> = { ...prev };
      for (const [k, v] of Object.entries((e.fields as Record<string, unknown>) || {})) {
        if (v === null) delete nextObj[k];
        else nextObj[k] = v;
      }
      const normalized = normalizeOpening(nextObj, prev.id);
      const next = normalized ? clampOpeningToHost(normalized, doc.rooms, doc.furniture) : null;
      if (!next) return fail(doc, 'missing-host', 'Target wall no longer exists');
      if (JSON.stringify(prev) === JSON.stringify(next)) {
        return fail(doc, 'unchanged', 'No change at this point');
      }
      return {
        doc: {
          ...doc,
          openings: openingsList.map((o, i) => (i === idx ? next : o)),
        },
        changed: true,
      };
    }

    case HISTORY_ACTIONS.MOVE_OPENING: {
      const idx = openingsList.findIndex((o) => sameId(o.id, e.openingId));
      if (idx < 0) return fail(doc, 'missing-opening', 'Opening no longer exists');
      const prev = openingsList[idx];
      const merged = normalizeOpening({
        ...prev,
        hostType: e.hostType ?? prev.hostType,
        roomId: e.roomId !== undefined ? e.roomId : prev.roomId,
        wall: e.wall !== undefined ? e.wall : prev.wall,
        partitionId: e.partitionId !== undefined ? e.partitionId : prev.partitionId,
        offset: e.offset,
      }, prev.id);
      const next = merged ? clampOpeningToHost(merged, doc.rooms, doc.furniture) : null;
      if (!next) return fail(doc, 'missing-host', 'Target wall no longer exists');
      if (JSON.stringify(prev) === JSON.stringify(next)) {
        return fail(doc, 'unchanged', 'Opening is already at this position');
      }
      return {
        doc: {
          ...doc,
          openings: openingsList.map((o, i) => (i === idx ? next : o)),
        },
        changed: true,
      };
    }

    case HISTORY_ACTIONS.REMOVE_OPENING: {
      if (!openingsList.some((o) => sameId(o.id, e.openingId))) {
        return fail(doc, 'missing-opening', 'Opening no longer exists');
      }
      return {
        doc: {
          ...doc,
          openings: openingsList.filter((o) => !sameId(o.id, e.openingId)),
        },
        changed: true,
      };
    }

    case HISTORY_ACTIONS.GROUP_ITEMS: {
      const ids = new Set((e.ids as Array<string | number>) || []);
      let found = false;
      let changed = false;
      const furniture = doc.furniture.map((item) => {
        if (!ids.has(item.id)) return item;
        found = true;
        if (item.groupId === e.groupId) return item;
        changed = true;
        return { ...item, groupId: e.groupId as string | null };
      });
      if (!found) return fail(doc, 'missing-item', 'Items no longer exist');
      if (!changed) return fail(doc, 'unchanged', 'Items are already grouped');
      return { doc: { ...doc, furniture }, changed: true };
    }

    case HISTORY_ACTIONS.UNGROUP_ITEMS: {
      let found = false;
      const furniture = doc.furniture.map((item) => {
        if (item.groupId !== e.groupId) return item;
        found = true;
        const { groupId: _removed, ...rest } = item;
        return rest;
      });
      if (!found) return fail(doc, 'missing-item', 'Group no longer exists');
      return { doc: { ...doc, furniture }, changed: true };
    }

    case HISTORY_ACTIONS.ADD_MEASUREMENT: {
      const measurement = normalizeMeasurementData(e.measurement);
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
      if (!doc.measurements.some((m) => sameId(m.id, e.measurementId))) {
        return fail(doc, 'missing-measurement', 'Measurement no longer exists');
      }
      return {
        doc: {
          ...doc,
          measurements: doc.measurements.filter(
            (m) => !sameId(m.id, e.measurementId)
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
      const hasPartitionOpenings = openingsList.some((op) => op.hostType === 'partition');
      if (doc.furniture.length === 0 && !hasGaps && !hasPartitionOpenings) {
        return fail(doc, 'unchanged', 'Nothing to clear');
      }
      return {
        doc: {
          ...doc,
          furniture: [],
          openings: openingsList.filter((op) => op.hostType !== 'partition'),
          measurements: doc.measurements.filter((m) => m.type === 'ruler'),
        },
        changed: true,
      };
    }

    case HISTORY_ACTIONS.REPLACE_PROJECT: {
      const nextDoc = normalizeDocSnapshot(e.doc);
      if (!nextDoc) return fail(doc, 'invalid', 'Invalid project data');
      if (docsEqual(doc, nextDoc)) return fail(doc, 'unchanged', 'Project is already identical');
      return { doc: nextDoc, changed: true };
    }

    default:
      return fail(doc, 'invalid', 'Unknown edit type');
  }
}

export function replayHistory(
  baseDoc: DocSnapshot,
  entries: HistoryEntry[]
): { doc: DocSnapshot; results: Record<string, HistoryResultEntry> } {
  let doc = createDocSnapshot(baseDoc);
  const results: Record<string, HistoryResultEntry> = {};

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

export function getUndoEntry(
  entries: HistoryEntry[],
  results: Record<string, HistoryResultEntry> | null = null
): HistoryEntry | null {
  for (let i = (entries || []).length - 1; i >= 0; i -= 1) {
    const entry = entries[i];
    if (entry.status !== HISTORY_STATUS.APPLIED) continue;
    if (results && !results[entry.id]?.effective) continue;
    return entry;
  }
  return null;
}

export function getRedoEntry(entries: HistoryEntry[]): HistoryEntry | null {
  for (let i = 0; i < entries.length; i += 1) {
    if (entries[i].status === HISTORY_STATUS.UNDONE) return entries[i];
  }
  return null;
}

export function trimHistory(
  baseDoc: DocSnapshot,
  entries: HistoryEntry[],
  max = MAX_HISTORY_ENTRIES
): { base: DocSnapshot; entries: HistoryEntry[] } {
  if (!entries || entries.length <= max) {
    return { base: baseDoc, entries: entries || [] };
  }
  const overflow = entries.length - max;
  const dropped = entries.slice(0, overflow);
  const kept = entries.slice(overflow);
  const { doc: nextBase } = replayHistory(baseDoc, dropped);
  return { base: nextBase, entries: kept };
}

export interface NewHistoryEntryInput {
  action: string;
  label: string;
  icon: string;
  coalesceKey?: string;
  id?: string | number;
  timestamp?: number;
  status?: HistoryStatus;
  [key: string]: unknown;
}

export function appendHistoryEntry(
  baseDoc: DocSnapshot,
  entries: HistoryEntry[],
  entry: NewHistoryEntryInput,
  now = Date.now()
): { base: DocSnapshot; entries: HistoryEntry[] } {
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
    const merged: HistoryEntry = {
      ...last,
      ...entry,
      id: last.id,
      timestamp: now,
      status: HISTORY_STATUS.APPLIED,
    };
    nextEntries = [...nextEntries.slice(0, -1), merged];
  } else {
    const added: HistoryEntry = {
      ...entry,
      id: entry.id ?? `edit-${now}-${nextEntries.length + 1}`,
      timestamp: now,
      status: HISTORY_STATUS.APPLIED,
    };
    nextEntries = [...nextEntries, added];
  }

  const trimmed = trimHistory(baseDoc, nextEntries);
  return { base: trimmed.base, entries: trimmed.entries };
}

const normalizeHistoryFields = (raw: unknown): Record<string, unknown> | null => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const fields: Record<string, unknown> = {};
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
      fields[key] = { ...(value as Record<string, unknown>) };
      count += 1;
    }
  }

  return count > 0 ? fields : null;
};

export function normalizeHistoryEntry(raw: unknown, fallbackId: string | null = null): HistoryEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.action !== 'string' || !ACTION_VALUES.has(r.action)) return null;

  const id = r.id != null ? String(r.id) : fallbackId;
  if (id == null) return null;

  const base: HistoryEntry = {
    id,
    action: r.action,
    label: typeof r.label === 'string' && r.label.trim() ? r.label.trim() : 'Edit',
    icon: typeof r.icon === 'string' && r.icon ? r.icon : '•',
    timestamp: typeof r.timestamp === 'number' && Number.isFinite(r.timestamp) ? r.timestamp : 0,
    status: (typeof r.status === 'string' && STATUS_VALUES.has(r.status) ? r.status : HISTORY_STATUS.APPLIED) as HistoryStatus,
    ...(typeof r.coalesceKey === 'string' ? { coalesceKey: r.coalesceKey } : {}),
  };

  switch (r.action) {
    case HISTORY_ACTIONS.ADD_ITEM: {
      if (!r.item || typeof r.item !== 'object' || (r.item as Record<string, unknown>).id == null) return null;
      return { ...base, item: normalizeItem(r.item as Record<string, unknown>) };
    }

    case HISTORY_ACTIONS.REMOVE_ITEM: {
      if (r.itemId == null) return null;
      return { ...base, itemId: r.itemId };
    }

    case HISTORY_ACTIONS.UPDATE_ITEM: {
      if (r.itemId == null) return null;
      const fields = normalizeHistoryFields(r.fields);
      if (!fields) return null;
      return { ...base, itemId: r.itemId, fields };
    }

    case HISTORY_ACTIONS.MOVE_ITEMS: {
      if (!Array.isArray(r.moves)) return null;
      const moves = r.moves
        .filter(
          (move): move is Record<string, unknown> =>
            Boolean(move) &&
            typeof move === 'object' &&
            (move as Record<string, unknown>).id != null &&
            Number.isFinite(Number((move as Record<string, unknown>).x)) &&
            Number.isFinite(Number((move as Record<string, unknown>).y))
        )
        .map((move) => ({ id: move.id, x: Number(move.x), y: Number(move.y) }));
      if (moves.length === 0) return null;
      return {
        ...base,
        moves,
        ...(r.itemId != null ? { itemId: r.itemId } : {}),
      };
    }

    case HISTORY_ACTIONS.RESIZE_ROOM: {
      const width = Number(r.width);
      const height = Number(r.height);
      const height3D = Number(r.height3D);
      if (![width, height, height3D].every(Number.isFinite)) return null;
      return {
        ...base,
        ...(r.roomId != null ? { roomId: r.roomId } : {}),
        width,
        height,
        height3D,
        ...(typeof r.name === 'string' && r.name.trim()
          ? { name: r.name.trim() }
          : {}),
      };
    }

    case HISTORY_ACTIONS.ADD_ROOM: {
      if (!r.room || typeof r.room !== 'object' || (r.room as Record<string, unknown>).id == null) return null;
      return { ...base, room: normalizeRoom(r.room as Record<string, unknown>) };
    }

    case HISTORY_ACTIONS.REMOVE_ROOM: {
      if (r.roomId == null) return null;
      return { ...base, roomId: r.roomId };
    }

    case HISTORY_ACTIONS.UPDATE_ROOM_SURFACE: {
      if (Array.isArray(r.updates)) {
        const updates = r.updates.filter((u): u is Record<string, unknown> => Boolean(u) && typeof u === 'object' && (u as Record<string, unknown>).roomId != null);
        if (updates.length === 0) return null;
        return { ...base, updates };
      }
      if (r.roomId == null) return null;
      return { ...base, roomId: r.roomId, surface: r.surface === null ? null : (normalizeHistoryFields(r.surface) || null) };
    }

    case HISTORY_ACTIONS.ADD_OPENING: {
      const opening = normalizeOpening(r.opening);
      if (!opening || opening.id == null) return null;
      return { ...base, opening };
    }

    case HISTORY_ACTIONS.UPDATE_OPENING: {
      if (r.openingId == null) return null;
      const fields = normalizeHistoryFields(r.fields);
      if (!fields) return null;
      return { ...base, openingId: r.openingId, fields };
    }

    case HISTORY_ACTIONS.MOVE_OPENING: {
      if (r.openingId == null || !Number.isFinite(Number(r.offset))) return null;
      return {
        ...base,
        openingId: r.openingId,
        hostType: r.hostType === 'partition' ? 'partition' : 'room',
        roomId: r.roomId ?? null,
        wall: r.wall ?? null,
        partitionId: r.partitionId ?? null,
        offset: Number(r.offset),
      };
    }

    case HISTORY_ACTIONS.REMOVE_OPENING: {
      if (r.openingId == null) return null;
      return { ...base, openingId: r.openingId };
    }

    case HISTORY_ACTIONS.GROUP_ITEMS: {
      if (!Array.isArray(r.ids) || r.groupId == null) return null;
      const ids = Array.from(new Set(r.ids.filter((itemId) => itemId != null)));
      if (ids.length === 0) return null;
      return { ...base, ids, groupId: r.groupId };
    }

    case HISTORY_ACTIONS.UNGROUP_ITEMS: {
      if (r.groupId == null) return null;
      return { ...base, groupId: r.groupId };
    }

    case HISTORY_ACTIONS.ADD_MEASUREMENT: {
      const measurement = normalizeMeasurementData(r.measurement);
      if (!measurement || measurement.id == null) return null;
      return { ...base, measurement };
    }

    case HISTORY_ACTIONS.REMOVE_MEASUREMENT: {
      if (r.measurementId == null) return null;
      return { ...base, measurementId: r.measurementId };
    }

    case HISTORY_ACTIONS.CLEAR_MEASUREMENTS:
    case HISTORY_ACTIONS.CLEAR_FURNITURE:
      return base;

    case HISTORY_ACTIONS.REPLACE_PROJECT: {
      const doc = normalizeDocSnapshot(r.doc);
      if (!doc) return null;
      return { ...base, doc };
    }

    default:
      return null;
  }
}
