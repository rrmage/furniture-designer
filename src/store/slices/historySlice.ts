import type {
  CustomTextureEntry,
  DocSnapshot,
  HistoryEntry,
} from '../../types/domain';
import { isIndexedDBAvailable, syncTextureRecords } from '../../utils/idb';
import {
  clampItemToRooms,
  clampRulerMeasurementsToRooms,
  getActiveRoom,
  normalizeRooms,
} from '../../utils/rooms';
import { ROOM_PALETTES, isValidHexColor } from '../../utils/palettes';
import { FLOOR_TEXTURES, WALL_TEXTURES } from '../../utils/primitives';
import { createDocSnapshot, docsEqual, normalizeItem } from '../../utils/document';
import { clampOpeningsToHosts } from '../../utils/architecture';
import {
  HISTORY_ACTIONS,
  HISTORY_STATUS,
  getRedoEntry,
  getUndoEntry,
  replayHistory,
} from '../../utils/history';
import {
  INITIAL_DOC,
  applyReplayResult,
  countLaterSkipped,
  generateId,
  normalizeMeasurements,
  resolveActiveRoomId,
  selectionForDoc,
  setActiveMove,
  setActiveOpeningMove,
} from '../storeHelpers';
import type { StoreSliceCreator, StoreState } from '../types';

export type HistorySlice = Pick<
  StoreState,
  | 'historyBase'
  | 'historyEntries'
  | 'undo'
  | 'redo'
  | 'revertHistoryEntry'
  | 'restoreHistoryEntry'
  | 'deleteHistoryEntry'
  | 'clearHistory'
  | 'exportToJSON'
  | 'importFromJSON'
>;

export const createHistorySlice: StoreSliceCreator<HistorySlice> = (set, get) => ({
  historyBase: INITIAL_DOC,
  historyEntries: [],

  undo: () => set((state) => {
    if (state.interactionActive) return state;
    const { results } = replayHistory(state.historyBase, state.historyEntries);
    const target = getUndoEntry(state.historyEntries, results);
    if (!target) return state;
    const entries = state.historyEntries.map((entry) =>
      entry.id === target.id
        ? { ...entry, status: HISTORY_STATUS.UNDONE }
        : entry
    );
    return applyReplayResult(state, state.historyBase, entries);
  }),

  redo: () => set((state) => {
    if (state.interactionActive) return state;
    const target = getRedoEntry(state.historyEntries);
    if (!target) return state;
    const entries = state.historyEntries.map((entry) =>
      entry.id === target.id
        ? { ...entry, status: HISTORY_STATUS.APPLIED }
        : entry
    );
    return applyReplayResult(state, state.historyBase, entries);
  }),

  revertHistoryEntry: (id) => {
    const state = get();
    if (state.interactionActive) return { ok: false, reason: 'busy' };
    const targetIndex = state.historyEntries.findIndex(
      (entry) => entry.id === id && entry.status === HISTORY_STATUS.APPLIED
    );
    if (targetIndex < 0) return { ok: false, reason: 'not-found' };

    const beforeDoc = createDocSnapshot(state);
    const beforeResults = replayHistory(state.historyBase, state.historyEntries).results;
    const nextEntries = state.historyEntries
      .filter((entry) => entry.status !== HISTORY_STATUS.UNDONE)
      .map((entry) =>
        entry.id === id
          ? { ...entry, status: HISTORY_STATUS.REVERTED }
          : entry
      );
    const { doc, results } = replayHistory(state.historyBase, nextEntries);
    const selection = selectionForDoc(state, doc);
    set({
      ...doc,
      activeRoomId: resolveActiveRoomId(doc.rooms, state.activeRoomId),
      historyBase: state.historyBase,
      historyEntries: nextEntries,
      ...selection,
    });
    return {
      ok: true,
      changed: !docsEqual(beforeDoc, doc),
      laterSkipped: countLaterSkipped(state.historyEntries, beforeResults, results, targetIndex),
    };
  },

  restoreHistoryEntry: (id) => {
    const state = get();
    if (state.interactionActive) return { ok: false, reason: 'busy' };
    const targetIndex = state.historyEntries.findIndex(
      (entry) => entry.id === id && entry.status === HISTORY_STATUS.REVERTED
    );
    if (targetIndex < 0) return { ok: false, reason: 'not-found' };

    const beforeDoc = createDocSnapshot(state);
    const beforeResults = replayHistory(state.historyBase, state.historyEntries).results;
    const nextEntries = state.historyEntries
      .filter((entry) => entry.status !== HISTORY_STATUS.UNDONE)
      .map((entry) =>
        entry.id === id
          ? { ...entry, status: HISTORY_STATUS.APPLIED }
          : entry
      );
    const { doc, results } = replayHistory(state.historyBase, nextEntries);
    const selection = selectionForDoc(state, doc);
    set({
      ...doc,
      activeRoomId: resolveActiveRoomId(doc.rooms, state.activeRoomId),
      historyBase: state.historyBase,
      historyEntries: nextEntries,
      ...selection,
    });
    return {
      ok: true,
      changed: !docsEqual(beforeDoc, doc),
      laterSkipped: countLaterSkipped(state.historyEntries, beforeResults, results, targetIndex),
    };
  },

  deleteHistoryEntry: (id) => {
    const state = get();
    if (state.interactionActive) return { ok: false, reason: 'busy' };
    const targetIndex = state.historyEntries.findIndex((entry) => entry.id === id);
    if (targetIndex < 0) return { ok: false, reason: 'not-found' };
    const target = state.historyEntries[targetIndex];

    if (target.status !== HISTORY_STATUS.APPLIED) {
      const nextEntries = state.historyEntries.filter((entry) => entry.id !== id);
      set({ historyEntries: nextEntries });
      return {
        ok: true,
        changed: false,
        laterSkipped: 0,
        removedOnly: true,
        status: target.status,
      };
    }

    const beforeDoc = createDocSnapshot(state);
    const beforeResults = replayHistory(state.historyBase, state.historyEntries).results;
    const nextEntries = state.historyEntries.filter(
      (entry) => entry.status !== HISTORY_STATUS.UNDONE && entry.id !== id
    );
    const { doc, results } = replayHistory(state.historyBase, nextEntries);
    const selection = selectionForDoc(state, doc);
    set({
      ...doc,
      activeRoomId: resolveActiveRoomId(doc.rooms, state.activeRoomId),
      historyBase: state.historyBase,
      historyEntries: nextEntries,
      ...selection,
    });
    return {
      ok: true,
      changed: !docsEqual(beforeDoc, doc),
      laterSkipped: countLaterSkipped(state.historyEntries, beforeResults, results, targetIndex),
      removedOnly: false,
      status: target.status,
    };
  },

  clearHistory: () => {
    const state = get();
    if (state.interactionActive) return { ok: false, reason: 'busy' };
    const doc = createDocSnapshot(state);
    setActiveMove(null);
    set({ historyBase: doc, historyEntries: [] });
    return { ok: true };
  },

  exportToJSON: () => {
    const state = get();
    const active = getActiveRoom(state.rooms, state.activeRoomId) || state.rooms[0];
    return JSON.stringify({
      version: 2,
      rooms: state.rooms,
      room: {
        name: active?.name || 'Room',
        width: active?.width || 500,
        height: active?.depth || 400,
        height3D: active?.height || 270,
      },
      furniture: state.furniture,
      openings: state.openings,
      measurements: state.measurements,
      palette: {
        id: state.roomPaletteId,
        customWallColor: state.customWallColor,
        customFloorColor: state.customFloorColor,
        floorTextureId: state.floorTextureId,
        wallTextureId: state.wallTextureId,
        floorTextureRepeat: state.floorTextureRepeat,
        wallTextureRepeat: state.wallTextureRepeat,
      },
      customTextures: state.customTextures,
    }, null, 2);
  },

  importFromJSON: (json) => {
    const data = (typeof json === 'string' ? JSON.parse(json) : json) as Record<string, unknown>;
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid project file');
    }
    if (!Array.isArray(data.furniture)) {
      throw new Error('Invalid project: furniture list is missing');
    }
    const legacyRoom = (data.room && typeof data.room === 'object' ? data.room : {}) as Record<string, unknown>;
    const rooms = normalizeRooms(
      Array.isArray(data.rooms) && data.rooms.length > 0 ? data.rooms : null,
      {
        roomName: legacyRoom.name as string | undefined,
        roomWidth: legacyRoom.width as number | undefined,
        roomHeight: legacyRoom.height as number | undefined,
        roomHeight3D: legacyRoom.height3D as number | undefined,
      }
    );

    const furniture = data.furniture
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map(normalizeItem)
      .map((item) => clampItemToRooms(item, rooms));
    const openings = clampOpeningsToHosts(
      Array.isArray(data.openings) ? data.openings : [],
      rooms,
      furniture
    );
    const measurements = clampRulerMeasurementsToRooms(
      normalizeMeasurements(data.measurements, furniture),
      rooms
    );
    const importedDoc: DocSnapshot = {
      rooms,
      furniture,
      openings,
      measurements,
    };

    const previousDoc = createDocSnapshot(get());
    setActiveMove(null);
    setActiveOpeningMove(null);
    const entry: HistoryEntry = {
      id: generateId(),
      action: HISTORY_ACTIONS.REPLACE_PROJECT,
      icon: '📂',
      label: 'Imported project',
      status: HISTORY_STATUS.APPLIED,
      timestamp: Date.now(),
      doc: importedDoc,
    };

    const importedPalette = (data.palette && typeof data.palette === 'object' ? data.palette : null) as Record<string, unknown> | null;
    const nextPaletteId = importedPalette && ROOM_PALETTES.some((p) => p.id === importedPalette.id)
      ? String(importedPalette.id)
      : get().roomPaletteId;
    const nextCustomWall = importedPalette && isValidHexColor(importedPalette.customWallColor)
      ? importedPalette.customWallColor.trim().toLowerCase()
      : (importedPalette ? null : get().customWallColor);
    const nextCustomFloor = importedPalette && isValidHexColor(importedPalette.customFloorColor)
      ? importedPalette.customFloorColor.trim().toLowerCase()
      : (importedPalette ? null : get().customFloorColor);

    const importedCustomTextures: CustomTextureEntry[] = Array.isArray(data.customTextures)
      ? (data.customTextures as unknown[])
          .filter(
            (t): t is CustomTextureEntry =>
              Boolean(t) &&
              typeof t === 'object' &&
              typeof (t as CustomTextureEntry).id === 'string' &&
              typeof (t as CustomTextureEntry).dataUrl === 'string'
          )
          .slice(0, 100)
      : get().customTextures;
    if (Array.isArray(data.customTextures) && isIndexedDBAvailable()) {
      syncTextureRecords(importedCustomTextures).catch((err) => {
        console.warn('Failed to sync imported custom textures to IndexedDB:', err);
      });
    }
    const validFloorTex = (id: unknown): id is string =>
      typeof id === 'string' && (
        FLOOR_TEXTURES.some((t) => t.id === id) ||
        (id.startsWith('custom:') && importedCustomTextures.some((c) => `custom:${c.id}` === id))
      );
    const validWallTex = (id: unknown): id is string =>
      typeof id === 'string' && (
        WALL_TEXTURES.some((t) => t.id === id) ||
        (id.startsWith('custom:') && importedCustomTextures.some((c) => `custom:${c.id}` === id))
      );

    set({
      ...importedDoc,
      activeRoomId: rooms[0]?.id ?? null,
      roomPaletteId: nextPaletteId,
      customWallColor: nextCustomWall,
      customFloorColor: nextCustomFloor,
      customTextures: importedCustomTextures,
      floorTextureId: importedPalette && validFloorTex(importedPalette.floorTextureId)
        ? importedPalette.floorTextureId
        : get().floorTextureId,
      wallTextureId: importedPalette && validWallTex(importedPalette.wallTextureId)
        ? importedPalette.wallTextureId
        : get().wallTextureId,
      floorTextureRepeat: importedPalette && Number.isFinite(Number(importedPalette.floorTextureRepeat))
        ? Math.max(1, Math.min(8, Number(importedPalette.floorTextureRepeat)))
        : get().floorTextureRepeat,
      wallTextureRepeat: importedPalette && Number.isFinite(Number(importedPalette.wallTextureRepeat))
        ? Math.max(1, Math.min(6, Number(importedPalette.wallTextureRepeat)))
        : get().wallTextureRepeat,
      selectedId: null,
      selectedIds: [],
      selectedOpeningId: null,
      measureMode: false,
      interactionActive: false,
      draggingIds: [],
      draggingOpeningId: null,
      historyBase: previousDoc,
      historyEntries: [entry],
    });
  },
});
