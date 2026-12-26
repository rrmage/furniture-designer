import type { PersistStorage, StorageValue } from 'zustand/middleware';
import type {
  CustomFurnitureBlueprint,
  CustomModelEntry,
  CustomTextureEntry,
  DocSnapshot,
  FurnitureItem,
  HistoryEntry,
} from '../types/domain';
import {
  DEFAULT_EXPLODE_SETTINGS,
  type ExplodeSettings,
} from '../utils/customFurniture';
import {
  IDB_STORES,
  getAllModelEntries,
  getAllTextureEntries,
  getUnderlayDataUrl,
  idbDelete,
  idbGet,
  idbPut,
  isIndexedDBAvailable,
  syncTextureRecords,
} from '../utils/idb';
import { normalizeUnderlayMeta } from '../utils/underlay';
import {
  clampItemToRooms,
  clampRulerMeasurementsToRooms,
  normalizeRooms,
} from '../utils/rooms';
import { ROOM_PALETTES, isValidHexColor } from '../utils/palettes';
import { FLOOR_TEXTURES, WALL_TEXTURES } from '../utils/primitives';
import { docsEqual, normalizeItem } from '../utils/document';
import { clampOpeningsToHosts } from '../utils/architecture';
import {
  MAX_HISTORY_ENTRIES,
  normalizeDocSnapshot,
  normalizeHistoryEntry,
  replayHistory,
  trimHistory,
} from '../utils/history';
import {
  generateId,
  normalizeMeasurements,
  resolveActiveRoomId,
} from './storeHelpers';
import type { PersistedState, StoreState } from './types';

export function createProjectIDBStorage(): PersistStorage<PersistedState> {
  const WRITE_DEBOUNCE_MS = 250;
  let pendingTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingWrite: { name: string; value: StorageValue<PersistedState> } | null = null;
  let flushHookInstalled = false;

  const flushPendingWrite = () => {
    if (pendingTimer !== null) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }
    if (!pendingWrite) return;
    const { name, value } = pendingWrite;
    pendingWrite = null;
    if (isIndexedDBAvailable()) {
      idbPut(IDB_STORES.KV, value, name).catch((err) => {
        console.warn('Failed to persist project state in IndexedDB:', err);
      });
    } else {
      try {
        localStorage.setItem(name, JSON.stringify(value));
      } catch {
        // Ignore fallback quota failures
      }
    }
  };

  const installFlushHook = () => {
    if (flushHookInstalled || typeof window === 'undefined') return;
    flushHookInstalled = true;
    window.addEventListener('pagehide', flushPendingWrite);
    window.addEventListener('beforeunload', flushPendingWrite);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushPendingWrite();
    });
  };

  const migrateFromLegacyLocalStorage = async (
    name: string
  ): Promise<{ cleaned: StorageValue<PersistedState>; textures: CustomTextureEntry[] } | null> => {
    let raw: string | null;
    try {
      raw = localStorage.getItem(name);
    } catch {
      return null;
    }
    if (!raw) return null;

    try {
      const parsed = JSON.parse(raw) as StorageValue<PersistedState> | null;
      if (!parsed || typeof parsed !== 'object') return null;
      const legacyState: PersistedState =
        parsed.state && typeof parsed.state === 'object' ? { ...parsed.state } : {};
      const legacyTextures: CustomTextureEntry[] = Array.isArray(legacyState.customTextures)
        ? legacyState.customTextures.filter(
            (t): t is CustomTextureEntry =>
              Boolean(t) && typeof t.id === 'string' && typeof t.dataUrl === 'string'
          )
        : [];
      delete legacyState.customTextures;

      const cleaned: StorageValue<PersistedState> = { ...parsed, state: legacyState };
      if (legacyTextures.length > 0) {
        await syncTextureRecords(legacyTextures);
      }
      await idbPut(IDB_STORES.KV, cleaned, name);
      try {
        localStorage.removeItem(name);
      } catch {
        // Ignore cleanup failures
      }
      return { cleaned, textures: legacyTextures };
    } catch (err) {
      console.warn('Legacy localStorage migration skipped:', err);
      return null;
    }
  };

  return {
    getItem: async (name: string): Promise<StorageValue<PersistedState> | null> => {
      installFlushHook();
      if (!isIndexedDBAvailable()) {
        try {
          const raw = localStorage.getItem(name);
          return raw ? (JSON.parse(raw) as StorageValue<PersistedState>) : null;
        } catch {
          return null;
        }
      }

      try {
        let stored = await idbGet<StorageValue<PersistedState>>(IDB_STORES.KV, name);
        let textures: CustomTextureEntry[] | null = null;

        if (!stored) {
          const migrated = await migrateFromLegacyLocalStorage(name);
          if (migrated) {
            stored = migrated.cleaned;
            textures = migrated.textures;
          }
        }

        const [loadedTextures, loadedModels, loadedUnderlayDataUrl] = await Promise.all([
          textures === null ? getAllTextureEntries() : Promise.resolve(textures),
          getAllModelEntries().catch((): CustomModelEntry[] => []),
          getUnderlayDataUrl().catch(() => null),
        ]);
        textures = loadedTextures;

        if (!stored && textures.length === 0 && loadedModels.length === 0 && !loadedUnderlayDataUrl) {
          return null;
        }

        const base: StorageValue<PersistedState> =
          stored && typeof stored === 'object' ? stored : { state: {}, version: 0 };
        return {
          ...base,
          state: {
            ...(base.state && typeof base.state === 'object' ? base.state : {}),
            customTextures: textures,
            customModels: loadedModels,
            underlayDataUrl: loadedUnderlayDataUrl,
          },
        };
      } catch (err) {
        console.warn('Failed to hydrate project from IndexedDB:', err);
        return null;
      }
    },

    setItem: (name: string, value: StorageValue<PersistedState>) => {
      installFlushHook();
      const safeState: PersistedState =
        value?.state && typeof value.state === 'object' ? { ...value.state } : {};
      delete safeState.customTextures;
      delete safeState.customModels;
      delete safeState.underlayDataUrl;

      const nextValue: StorageValue<PersistedState> =
        value && typeof value === 'object' ? { ...value, state: safeState } : value;

      pendingWrite = { name, value: nextValue };
      if (pendingTimer !== null) clearTimeout(pendingTimer);
      pendingTimer = setTimeout(flushPendingWrite, WRITE_DEBOUNCE_MS);
    },

    removeItem: async (name: string) => {
      if (pendingWrite?.name === name) {
        pendingWrite = null;
        if (pendingTimer !== null) {
          clearTimeout(pendingTimer);
          pendingTimer = null;
        }
      }
      if (isIndexedDBAvailable()) {
        await idbDelete(IDB_STORES.KV, name);
      } else {
        try {
          localStorage.removeItem(name);
        } catch {
          // Ignore
        }
      }
    },
  };
}

export function mergePersistedState(
  persistedRaw: unknown,
  current: StoreState
): StoreState {
  const persisted = persistedRaw as PersistedState | undefined;
  if (!persisted || typeof persisted !== 'object') return current;

  const rooms = normalizeRooms(
    Array.isArray(persisted.rooms) && persisted.rooms.length > 0 ? persisted.rooms : null,
    {
      roomName: persisted.roomName as string | undefined,
      roomWidth: persisted.roomWidth as number | undefined,
      roomHeight: persisted.roomHeight as number | undefined,
      roomHeight3D: persisted.roomHeight3D as number | undefined,
    }
  );
  const furniture = (Array.isArray(persisted.furniture)
    ? persisted.furniture.map((item) => normalizeItem(item as Partial<FurnitureItem> & Record<string, unknown>))
    : current.furniture
  ).map((item) => clampItemToRooms(item, rooms));
  const openings = clampOpeningsToHosts(
    Array.isArray(persisted.openings) ? persisted.openings : [],
    rooms,
    furniture
  );
  const measurements = clampRulerMeasurementsToRooms(
    normalizeMeasurements(persisted.measurements, furniture),
    rooms
  );

  const savedDoc: DocSnapshot = {
    rooms,
    furniture,
    openings,
    measurements,
  };

  let base = savedDoc;
  let entries: HistoryEntry[] = [];
  let finalDoc = savedDoc;
  const storedBase = normalizeDocSnapshot(persisted.historyBase);
  if (storedBase && Array.isArray(persisted.historyEntries)) {
    const usedIds = new Set<string | number>();
    const normalizedEntries: HistoryEntry[] = [];
    for (let i = 0; i < persisted.historyEntries.length; i += 1) {
      let entry = normalizeHistoryEntry(
        persisted.historyEntries[i],
        `restored-${i + 1}`
      );
      if (!entry) continue;
      if (usedIds.has(entry.id)) {
        entry = { ...entry, id: generateId() };
      }
      usedIds.add(entry.id);
      normalizedEntries.push(entry);
    }

    if (normalizedEntries.length > 0 || docsEqual(storedBase, savedDoc)) {
      const trimmed = trimHistory(storedBase, normalizedEntries, MAX_HISTORY_ENTRIES);
      const replayed = replayHistory(trimmed.base, trimmed.entries);
      base = trimmed.base;
      entries = trimmed.entries;
      finalDoc = replayed.doc;
    }
  }

  const customTextures = Array.isArray(persisted.customTextures)
    ? (persisted.customTextures as unknown[])
        .filter(
          (t): t is CustomTextureEntry =>
            Boolean(t) &&
            typeof t === 'object' &&
            typeof (t as CustomTextureEntry).id === 'string' &&
            typeof (t as CustomTextureEntry).dataUrl === 'string'
        )
        .slice(0, 100)
    : [];

  const floorTexId = typeof persisted.floorTextureId === 'string' && (
    FLOOR_TEXTURES.some((t) => t.id === persisted.floorTextureId) ||
    (persisted.floorTextureId.startsWith('custom:') &&
      customTextures.some((c) => `custom:${c.id}` === persisted.floorTextureId))
  )
    ? persisted.floorTextureId
    : 'hardwood';

  const wallTexId = typeof persisted.wallTextureId === 'string' && (
    WALL_TEXTURES.some((t) => t.id === persisted.wallTextureId) ||
    (persisted.wallTextureId.startsWith('custom:') &&
      customTextures.some((c) => `custom:${c.id}` === persisted.wallTextureId))
  )
    ? persisted.wallTextureId
    : 'plaster';

  return {
    ...current,
    ...finalDoc,
    activeRoomId: resolveActiveRoomId(finalDoc.rooms, persisted.activeRoomId as string | undefined),
    historyBase: base,
    historyEntries: entries,
    interactionActive: false,
    draggingIds: [],
    draggingOpeningId: null,
    selectedId: null,
    selectedIds: [],
    selectedOpeningId: null,
    viewMode: current.viewMode,
    renderMode: current.renderMode,
    lightingMode: current.lightingMode,
    shadowsEnabled: current.shadowsEnabled,
    sunIntensity: current.sunIntensity,
    ambientIntensity: current.ambientIntensity,
    sunAzimuth: current.sunAzimuth,
    sunElevation: current.sunElevation,
    shadowSoftness: current.shadowSoftness,
    shadowIntensity: current.shadowIntensity,
    snapToGrid: current.snapToGrid,
    smartSnap: typeof persisted.smartSnap === 'boolean'
      ? persisted.smartSnap
      : current.smartSnap,
    gridSize: current.gridSize,
    showDimensions: typeof persisted.showDimensions === 'boolean'
      ? persisted.showDimensions
      : current.showDimensions,
    showErgonomics: typeof persisted.showErgonomics === 'boolean'
      ? persisted.showErgonomics
      : current.showErgonomics,
    animateSelection: typeof persisted.animateSelection === 'boolean'
      ? persisted.animateSelection
      : current.animateSelection,
    activeSnapGuides: [],
    walkthroughMode: false,
    eyeHeight: current.eyeHeight,
    roomPaletteId: ROOM_PALETTES.some((p) => p.id === persisted.roomPaletteId)
      ? String(persisted.roomPaletteId)
      : current.roomPaletteId,
    customWallColor: isValidHexColor(persisted.customWallColor)
      ? persisted.customWallColor.trim().toLowerCase()
      : null,
    customFloorColor: isValidHexColor(persisted.customFloorColor)
      ? persisted.customFloorColor.trim().toLowerCase()
      : null,
    customTextures,
    customBlueprints: Array.isArray(persisted.customBlueprints)
      ? (persisted.customBlueprints as unknown[]).filter(
          (bp): bp is CustomFurnitureBlueprint =>
            Boolean(bp) &&
            typeof bp === 'object' &&
            typeof (bp as CustomFurnitureBlueprint).id === 'string' &&
            Array.isArray((bp as CustomFurnitureBlueprint).spec?.parts)
        )
      : [],
    builderOpen: false,
    builderEditingItemId: null,
    builderEditingBlueprintId: null,
    explodedItemId: null,
    explodeSettings: persisted.explodeSettings && typeof persisted.explodeSettings === 'object'
      ? { ...DEFAULT_EXPLODE_SETTINGS, ...(persisted.explodeSettings as Partial<ExplodeSettings>) }
      : DEFAULT_EXPLODE_SETTINGS,
    materialStudioOpen: false,
    materialStudioTarget: 'furniture',
    customModels: Array.isArray(persisted.customModels)
      ? (persisted.customModels as unknown[]).filter(
          (m): m is CustomModelEntry =>
            Boolean(m) &&
            typeof m === 'object' &&
            typeof (m as CustomModelEntry).id === 'string' &&
            (m as CustomModelEntry).blob instanceof Blob
        )
      : [],
    underlayDataUrl: typeof persisted.underlayDataUrl === 'string'
      ? persisted.underlayDataUrl
      : null,
    underlay: persisted.underlayDataUrl
      ? normalizeUnderlayMeta(persisted.underlay)
      : null,
    floorTextureId: floorTexId,
    wallTextureId: wallTexId,
    floorTextureRepeat: Number.isFinite(Number(persisted.floorTextureRepeat))
      ? Math.max(1, Math.min(8, Number(persisted.floorTextureRepeat)))
      : 3,
    wallTextureRepeat: Number.isFinite(Number(persisted.wallTextureRepeat))
      ? Math.max(1, Math.min(6, Number(persisted.wallTextureRepeat)))
      : 2,
    editMode: current.editMode,
    measureMode: current.measureMode,
  };
}
