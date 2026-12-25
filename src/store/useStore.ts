import { create } from 'zustand';
import { persist, type PersistStorage, type StorageValue } from 'zustand/middleware';
import type {
  ArchitecturalOpening,
  CalibrationPoints,
  CustomModelEntry,
  CustomTextureEntry,
  DocSnapshot,
  FurnitureItem,
  HistoryEntry,
  HistoryStatus,
  LightingMode,
  Measurement,
  RenderMode,
  Room,
  RoomSurface,
  TracedRoomRect,
  UnderlayMeta,
  UnderlayTool,
  ViewMode,
} from '../types/domain';
import { normalizeRotation } from '../utils/rotation';
import {
  IDB_STORES,
  deleteModelRecord,
  deleteTextureRecord,
  deleteUnderlayBlob,
  getAllModelEntries,
  getAllTextureEntries,
  getUnderlayDataUrl,
  idbDelete,
  idbGet,
  idbPut,
  isIndexedDBAvailable,
  putModelRecord,
  putTextureRecord,
  putUnderlayBlob,
  syncTextureRecords,
} from '../utils/idb';
import { disposeCachedModel } from '../utils/customModels';
import {
  UNDERLAY_PDF_BLOB_KEY,
  computeCalibratedUnderlay,
  createInitialUnderlayMeta,
  normalizeUnderlayMeta,
  renderPdfUnderlayPage,
} from '../utils/underlay';
import {
  type RoomDirection,
  clampItemToRooms,
  clampRulerMeasurementsToRooms,
  findRoomPlacement,
  getActiveRoom,
  getRoomNameForDimensions,
  getRoomsBounds,
  getUniqueRoomName,
  isItemInsideRooms,
  normalizeRoom,
  normalizeRoomDimensions,
  normalizeRooms,
  placeNewRoom,
  roomsFromLegacy,
} from '../utils/rooms';
import { formatDistance } from '../utils/measure';
import {
  DEFAULT_PALETTE_ID,
  ROOM_PALETTES,
  isValidHexColor,
  normalizeRoomSurface,
  resolveRoomSurface,
} from '../utils/palettes';
import { FLOOR_TEXTURES, WALL_TEXTURES } from '../utils/primitives';
import {
  applyRoomRemoveToDoc,
  applyRoomResizeToDoc,
  applyRoomSurfaceToDoc,
  createDocSnapshot,
  docsEqual,
  normalizeItem,
  normalizeMeasurementData,
} from '../utils/document';
import {
  clampOpeningToHost,
  clampOpeningsToHosts,
  findNearestWallAnchor,
  getHostWallGeometry,
  normalizeOpening,
} from '../utils/architecture';
import {
  HISTORY_ACTIONS,
  HISTORY_STATUS,
  MAX_HISTORY_ENTRIES,
  type NewHistoryEntryInput,
  appendHistoryEntry,
  getRedoEntry,
  getUndoEntry,
  normalizeDocSnapshot,
  normalizeHistoryEntry,
  replayHistory,
  trimHistory,
} from '../utils/history';

let lastId = 0;
const generateId = (): number => {
  const now = Date.now();
  lastId = now > lastId ? now : lastId + 1;
  return lastId;
};

export interface LightingPresetInput {
  lightingMode?: LightingMode;
  sunIntensity?: number;
  ambientIntensity?: number;
  sunAzimuth?: number;
  sunElevation?: number;
  shadowSoftness?: number;
  shadowIntensity?: number;
}

export interface AddRoomOptions {
  width?: number;
  depth?: number;
  height?: number;
  name?: string;
  id?: string;
}

export interface UnderlayImageInput {
  dataUrl: string;
  blob?: Blob | null;
  pdfBlob?: Blob | null;
  naturalWidth: number;
  naturalHeight: number;
  fileName: string;
  fileType: 'image' | 'pdf';
  pageNumber?: number;
  pageCount?: number;
}

export interface HistoryMutationResult {
  ok: boolean;
  reason?: string;
  changed?: boolean;
  laterSkipped?: number;
  removedOnly?: boolean;
  status?: HistoryStatus;
}

export interface MoveOpeningTarget {
  hostType?: 'room' | 'partition';
  roomId?: string | null;
  wall?: 'top' | 'bottom' | 'left' | 'right' | null;
  partitionId?: string | number | null;
  offset?: number;
  x?: number;
  y?: number;
}

export interface StoreState {
  rooms: Room[];
  activeRoomId: string | null;
  furniture: FurnitureItem[];
  selectedId: string | number | null;
  selectedIds: Array<string | number>;
  openings: ArchitecturalOpening[];
  selectedOpeningId: string | number | null;
  draggingOpeningId: string | number | null;
  measurements: Measurement[];
  historyBase: DocSnapshot;
  historyEntries: HistoryEntry[];
  interactionActive: boolean;
  draggingIds: Array<string | number>;
  viewMode: ViewMode;
  renderMode: RenderMode;
  lightingMode: LightingMode;
  shadowsEnabled: boolean;
  sunIntensity: number;
  ambientIntensity: number;
  sunAzimuth: number;
  sunElevation: number;
  shadowSoftness: number;
  shadowIntensity: number;
  snapToGrid: boolean;
  gridSize: number;
  showDimensions: boolean;
  walkthroughMode: boolean;
  eyeHeight: number;
  roomPaletteId: string;
  customWallColor: string | null;
  customFloorColor: string | null;
  floorTextureId: string;
  wallTextureId: string;
  floorTextureRepeat: number;
  wallTextureRepeat: number;
  customTextures: CustomTextureEntry[];
  customModels: CustomModelEntry[];
  underlay: UnderlayMeta | null;
  underlayDataUrl: string | null;
  underlayTool: UnderlayTool;
  underlayPanelOpen: boolean;
  underlayCalibrationPoints: CalibrationPoints | null;
  editMode: boolean;
  measureMode: boolean;

  setActiveRoom: (roomId: string) => void;
  addRoom: (direction?: RoomDirection, options?: AddRoomOptions) => void;
  removeRoom: (roomId?: string | null) => void;
  setRoomDimensions: (
    width?: number,
    height?: number,
    height3D?: number,
    name?: string,
    roomId?: string
  ) => void;
  setRenderMode: (mode: RenderMode) => void;
  setLightingMode: (mode: LightingMode) => void;
  setShadowsEnabled: (enabled: boolean) => void;
  setSunIntensity: (value: number) => void;
  setAmbientIntensity: (value: number) => void;
  setSunAzimuth: (value: number) => void;
  setSunElevation: (value: number) => void;
  setShadowSoftness: (value: number) => void;
  setShadowIntensity: (value: number) => void;
  applyLightingPreset: (preset: LightingPresetInput) => void;
  resetLightingSettings: () => void;
  setSnapToGrid: (enabled: boolean) => void;
  setShowDimensions: (enabled: boolean) => void;
  setGridSize: (size: number) => void;
  setWalkthroughMode: (enabled: boolean) => void;
  setEyeHeight: (height: number) => void;
  setRoomSurface: (
    roomId: string | null | undefined,
    surfacePatch: Partial<RoomSurface> | null,
    actionLabel?: string | null,
    coalesceTopic?: string | null
  ) => void;
  setRoomPalette: (paletteId: string, roomId?: string | null) => void;
  setCustomWallColor: (color: string | null, roomId?: string | null) => void;
  setCustomFloorColor: (color: string | null, roomId?: string | null) => void;
  resetRoomPalette: (roomId?: string | null) => void;
  resetRoomSurface: (roomId?: string | null) => void;
  applyRoomSurfaceToAll: (sourceRoomId?: string | null) => void;
  setFloorTextureId: (textureId: string, roomId?: string | null) => void;
  setWallTextureId: (textureId: string, roomId?: string | null) => void;
  setFloorTextureRepeat: (repeat: number, roomId?: string | null) => void;
  setWallTextureRepeat: (repeat: number, roomId?: string | null) => void;
  addCustomTexture: (input: { name?: string; dataUrl: string }) => CustomTextureEntry | null;
  removeCustomTexture: (id: string) => void;
  addCustomModel: (input: {
    name?: string;
    blob: Blob;
    defaultWidth?: number;
    defaultDepth?: number;
    defaultHeight?: number;
    price?: number;
    meshCount?: number;
    sizeBytes?: number;
  }) => CustomModelEntry | null;
  removeCustomModel: (id: string) => void;
  addCustomModelToRoom: (modelOrId: CustomModelEntry | string) => void;
  setUnderlayPanelOpen: (open: boolean) => void;
  setUnderlayTool: (tool: UnderlayTool) => void;
  setUnderlayCalibrationPoints: (points: CalibrationPoints | null) => void;
  setUnderlayImage: (input: UnderlayImageInput) => void;
  setUnderlayPdfPage: (requestedPage: number) => Promise<void>;
  updateUnderlay: (patch: Partial<UnderlayMeta>) => void;
  calibrateUnderlayScale: (realDistanceCm: number) => boolean;
  clearUnderlay: () => void;
  addTracedRoom: (rect: TracedRoomRect, options?: { height?: number; name?: string }) => void;
  setEditMode: (enabled: boolean) => void;
  setMeasureMode: (enabled: boolean) => void;
  addFurniture: (item: Partial<FurnitureItem>) => void;
  addFurnitureToActiveRoom: (item: Partial<FurnitureItem>) => void;
  updateFurniture: (id: string | number, updates: Partial<FurnitureItem> & Record<string, unknown>) => void;
  updateFurniturePrice: (id: string | number, price: number | string) => void;
  beginMove: (itemId: string | number) => void;
  endMove: () => void;
  moveFurniture: (id: string | number, x: number, y: number) => void;
  removeFurniture: (id: string | number) => void;
  clearFurniture: () => void;
  selectOpening: (id: string | number | null) => void;
  getSelectedOpening: () => ArchitecturalOpening | null;
  addOpening: (openingData: Partial<ArchitecturalOpening>) => void;
  addOpeningToActiveRoom: (catalogItem: Partial<ArchitecturalOpening>) => void;
  updateOpening: (id: string | number, updates: Partial<ArchitecturalOpening>) => void;
  beginOpeningMove: (id: string | number) => void;
  endOpeningMove: () => void;
  moveOpening: (id: string | number, target: MoveOpeningTarget) => void;
  removeOpening: (id: string | number) => void;
  addMeasurement: (measurement: Omit<Measurement, 'id'> | Record<string, unknown>) => void;
  removeMeasurement: (id: string | number) => void;
  clearMeasurements: () => void;
  selectFurniture: (id: string | number) => void;
  toggleSelectFurniture: (id: string | number) => void;
  clearSelection: () => void;
  setViewMode: (mode: ViewMode) => void;
  getTotalPrice: () => number;
  rotateFurniture: (id: string | number, axis: 'x' | 'y' | 'z', angle: number) => void;
  groupSelected: () => void;
  ungroupSelected: (id: string | number) => void;
  undo: () => void;
  redo: () => void;
  revertHistoryEntry: (id: string | number) => HistoryMutationResult;
  restoreHistoryEntry: (id: string | number) => HistoryMutationResult;
  deleteHistoryEntry: (id: string | number) => HistoryMutationResult;
  clearHistory: () => HistoryMutationResult;
  getSelectedFurniture: () => FurnitureItem | undefined;
  exportToJSON: () => string;
  importFromJSON: (json: string | Record<string, unknown>) => void;
}

type PersistedState = Partial<StoreState> & Record<string, unknown>;

function createProjectIDBStorage(): PersistStorage<PersistedState> {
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

let activeMove: { before: Map<string | number, { x: number; y: number }> } | null = null;
let activeOpeningMove: {
  before: {
    hostType: 'room' | 'partition';
    roomId: string | null;
    wall: 'top' | 'bottom' | 'left' | 'right' | null;
    partitionId: string | number | null;
    offset: number;
  };
} | null = null;

const INITIAL_DOC: DocSnapshot = {
  rooms: roomsFromLegacy({
    roomName: 'Medium Room',
    roomWidth: 500,
    roomHeight: 400,
    roomHeight3D: 270,
  }),
  furniture: [],
  openings: [],
  measurements: [],
};

const normalizeMeasurements = (list: unknown, furniture: FurnitureItem[]): Measurement[] => {
  if (!Array.isArray(list)) return [];
  const itemIds = new Set(furniture.map((item) => item.id));
  const usedIds = new Set<string | number>();

  const result: Measurement[] = [];
  for (const raw of list) {
    let normalized = normalizeMeasurementData(raw);
    if (!normalized) continue;
    if (normalized.type === 'furniture' && (!itemIds.has(normalized.itemA) || !itemIds.has(normalized.itemB))) {
      continue;
    }
    if (normalized.id == null || usedIds.has(normalized.id)) {
      normalized = { ...normalized, id: generateId() };
    }
    usedIds.add(normalized.id);
    result.push(normalized);
  }
  return result;
};

const resolveActiveRoomId = (rooms: Room[], preferred: string | null | undefined): string | null => {
  const list = Array.isArray(rooms) ? rooms : [];
  if (list.length === 0) return null;
  return preferred && list.some((room) => room.id === preferred) ? preferred : list[0].id;
};

const shiftItems = (items: FurnitureItem[], dx: number, dy: number): FurnitureItem[] =>
  items.map((item) => ({ ...item, x: item.x + dx, y: item.y + dy }));

const itemsFitRooms = (items: FurnitureItem[], dx: number, dy: number, rooms: Room[]): boolean => {
  if (!Array.isArray(rooms) || rooms.length === 0) return true;
  return items.every((item) =>
    isItemInsideRooms({ ...item, x: item.x + dx, y: item.y + dy }, rooms)
  );
};

const clampTranslation = (
  items: FurnitureItem[],
  dx: number,
  dy: number,
  rooms: Room[]
): { dx: number; dy: number } => {
  if (items.length === 0 || !Array.isArray(rooms) || rooms.length === 0) {
    return { dx: 0, dy: 0 };
  }
  if (itemsFitRooms(items, dx, dy, rooms)) return { dx, dy };

  const maxStep = (baseItems: FurnitureItem[], stepX: number, stepY: number): number => {
    if (stepX === 0 && stepY === 0) return 1;
    if (itemsFitRooms(baseItems, stepX, stepY, rooms)) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 16; i += 1) {
      const mid = (lo + hi) / 2;
      if (itemsFitRooms(baseItems, stepX * mid, stepY * mid, rooms)) lo = mid;
      else hi = mid;
    }
    return lo;
  };

  const tx = dx === 0 ? 1 : maxStep(items, dx, 0);
  const xShift = dx * tx;
  const movedX = xShift === 0 ? items : shiftItems(items, xShift, 0);
  const ty = dy === 0 ? 1 : maxStep(movedX, 0, dy);
  const yShift = dy * ty;
  return { dx: xShift, dy: yShift };
};

const toHistoryFields = (updates: Record<string, unknown> | null | undefined): Record<string, unknown> => {
  const fields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(updates || {})) {
    if (value === undefined || value === null) {
      fields[key] = null;
    } else if (typeof value === 'object') {
      fields[key] = { ...(value as Record<string, unknown>) };
    } else {
      fields[key] = value;
    }
  }
  return fields;
};

const describeItemUpdate = (
  name: string,
  fields: Record<string, unknown>
): { icon: string; label: string } => {
  const keys = Object.keys(fields);
  if (keys.some((key) => ['width', 'depth', 'height'].includes(key))) {
    const dims = ['width', 'depth', 'height']
      .filter((key) => keys.includes(key))
      .map((key) => key[0].toUpperCase() + key.slice(1));
    return {
      icon: '📐',
      label: `Resized ${name} (${dims.join(', ').toLowerCase()})`,
    };
  }
  if (keys.includes('rotation')) {
    return { icon: '🔄', label: `Rotated ${name}` };
  }
  if (keys.includes('material') && fields.material !== null) {
    return { icon: '🎨', label: `Changed material of ${name}` };
  }
  if (keys.includes('color')) {
    return { icon: '🎨', label: `Changed color of ${name}` };
  }
  return { icon: '✏️', label: `Edited ${name}` };
};

const buildHistoryEntry = (
  action: string,
  icon: string,
  label: string,
  payload: Record<string, unknown> = {}
): NewHistoryEntryInput => ({
  id: generateId(),
  action,
  icon,
  label,
  ...payload,
});

interface SelectionExtras {
  selectedId?: string | number | null;
  selectedIds?: Array<string | number>;
  selectedOpeningId?: string | number | null;
  activeRoomId?: string | null;
}

const selectionForDoc = (state: StoreState, doc: DocSnapshot, extras: SelectionExtras = {}) => {
  const ids = new Set(doc.furniture.map((item) => item.id));
  const selectedIds = (extras.selectedIds ?? state.selectedIds).filter((id) => ids.has(id));
  let selectedId = extras.selectedId !== undefined ? extras.selectedId : state.selectedId;
  if (selectedId != null && !ids.has(selectedId)) selectedId = null;
  if (
    selectedId == null &&
    extras.selectedId === undefined &&
    selectedIds.length > 0
  ) {
    selectedId = selectedIds[selectedIds.length - 1];
  }
  const openingIds = new Set((doc.openings || []).map((op) => op.id));
  let selectedOpeningId = extras.selectedOpeningId !== undefined
    ? extras.selectedOpeningId
    : state.selectedOpeningId;
  if (selectedOpeningId != null && !openingIds.has(selectedOpeningId)) {
    selectedOpeningId = null;
  }
  if (selectedId != null || selectedIds.length > 0) {
    if (extras.selectedOpeningId === undefined) selectedOpeningId = null;
  }
  return { selectedId, selectedIds, selectedOpeningId };
};

const commitDocEdit = (
  state: StoreState,
  nextDoc: DocSnapshot,
  entry: NewHistoryEntryInput,
  extras: SelectionExtras = {}
): Partial<StoreState> => {
  const { base, entries } = appendHistoryEntry(
    state.historyBase,
    state.historyEntries,
    entry
  );
  const selection = selectionForDoc(state, nextDoc, extras);
  const activeRoomId = resolveActiveRoomId(
    nextDoc.rooms,
    extras.activeRoomId !== undefined ? extras.activeRoomId : state.activeRoomId
  );
  return {
    ...nextDoc,
    activeRoomId,
    historyBase: base,
    historyEntries: entries,
    ...selection,
  };
};

const applyReplayResult = (
  state: StoreState,
  base: DocSnapshot,
  entries: HistoryEntry[]
): Partial<StoreState> => {
  const { doc } = replayHistory(base, entries);
  const selection = selectionForDoc(state, doc);
  const activeRoomId = resolveActiveRoomId(doc.rooms, state.activeRoomId);
  return {
    ...doc,
    activeRoomId,
    historyBase: base,
    historyEntries: entries,
    ...selection,
  };
};

const addItemToState = (state: StoreState, item: Partial<FurnitureItem>): Partial<StoreState> => {
  const newItem = normalizeItem({
    x: 0,
    y: 0,
    width: 50,
    depth: 50,
    height: 50,
    ...item,
    id: generateId(),
    rotation: normalizeRotation(item.rotation),
  });

  newItem.x = Number(newItem.x) || 0;
  newItem.y = Number(newItem.y) || 0;
  const placed = clampItemToRooms(newItem, state.rooms);

  const nextDoc: DocSnapshot = {
    ...createDocSnapshot(state),
    furniture: [...state.furniture, placed],
  };
  const entry = buildHistoryEntry(
    HISTORY_ACTIONS.ADD_ITEM,
    '➕',
    `Added ${placed.name}`,
    { item: placed }
  );
  return commitDocEdit(state, nextDoc, entry, {
    selectedId: placed.id,
    selectedIds: [placed.id],
  });
};

const countLaterSkipped = (
  oldEntries: HistoryEntry[],
  beforeResults: Record<string, { effective?: boolean }>,
  afterResults: Record<string, { effective?: boolean }>,
  targetIndex: number
): number => {
  let count = 0;
  for (let i = targetIndex + 1; i < oldEntries.length; i += 1) {
    const entry = oldEntries[i];
    if (entry.status !== HISTORY_STATUS.APPLIED) continue;
    const key = String(entry.id);
    const was = beforeResults?.[key]?.effective;
    const isNow = afterResults?.[key]?.effective;
    if (was && !isNow) count += 1;
  }
  return count;
};

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      rooms: INITIAL_DOC.rooms,
      activeRoomId: INITIAL_DOC.rooms[0]?.id ?? null,

      furniture: [],
      selectedId: null,
      selectedIds: [],

      openings: [],
      selectedOpeningId: null,
      draggingOpeningId: null,

      measurements: [],

      historyBase: INITIAL_DOC,
      historyEntries: [],
      interactionActive: false,
      draggingIds: [],

      viewMode: '3d',
      renderMode: 'schematic',
      lightingMode: 'day',
      shadowsEnabled: true,
      sunIntensity: 1.0,
      ambientIntensity: 1.0,
      sunAzimuth: 38,
      sunElevation: 52,
      shadowSoftness: 3,
      shadowIntensity: 1.0,
      snapToGrid: false,
      gridSize: 10,
      showDimensions: true,
      walkthroughMode: false,
      eyeHeight: 165,
      roomPaletteId: DEFAULT_PALETTE_ID,
      customWallColor: null,
      customFloorColor: null,
      floorTextureId: 'hardwood',
      wallTextureId: 'plaster',
      floorTextureRepeat: 3,
      wallTextureRepeat: 2,
      customTextures: [],
      customModels: [],
      underlay: null,
      underlayDataUrl: null,
      underlayTool: 'none',
      underlayPanelOpen: false,
      underlayCalibrationPoints: null,
      editMode: false,
      measureMode: false,

      setActiveRoom: (roomId) => set((state) => (
        state.rooms.some((room) => room.id === roomId) ? { activeRoomId: roomId } : state
      )),

      addRoom: (direction = 'right', options = {}) => set((state) => {
        const active = getActiveRoom(state.rooms, state.activeRoomId);
        const dims = normalizeRoomDimensions(
          {
            width: options.width ?? active?.width ?? 500,
            height: options.depth ?? active?.depth ?? 400,
            height3D: options.height ?? active?.height ?? 270,
          },
          active
            ? { width: active.width, height: active.depth, height3D: active.height }
            : {}
        );
        const position = placeNewRoom(
          state.rooms,
          { width: dims.roomWidth, depth: dims.roomHeight },
          direction
        );
        const presetName = getRoomNameForDimensions(
          dims.roomWidth,
          dims.roomHeight,
          dims.roomHeight3D
        );
        const requestedName =
          typeof options.name === 'string' && options.name.trim()
            ? options.name.trim()
            : presetName;
        const name = getUniqueRoomName(requestedName, state.rooms);
        let id = options.id != null ? options.id : `room-${generateId()}`;
        if (state.rooms.some((room) => room.id === id)) id = `room-${generateId()}`;

        const room = normalizeRoom({
          id,
          name,
          x: position.x,
          y: position.y,
          width: dims.roomWidth,
          depth: dims.roomHeight,
          height: dims.roomHeight3D,
        }, state.rooms.length);

        const nextDoc: DocSnapshot = {
          ...createDocSnapshot(state),
          rooms: [...state.rooms, room],
        };
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.ADD_ROOM,
          '🏠',
          `Added room ${room.name} (${room.width} × ${room.depth} × ${room.height} cm)`,
          { room }
        );
        return commitDocEdit(state, nextDoc, entry, { activeRoomId: room.id });
      }),

      removeRoom: (roomId) => set((state) => {
        const targetId = roomId ?? state.activeRoomId;
        if (state.rooms.length <= 1 || !targetId) return state;
        const target = state.rooms.find((room) => room.id === targetId);
        if (!target) return state;

        const before = createDocSnapshot(state);
        const nextDoc = applyRoomRemoveToDoc(before, targetId);
        if (docsEqual(before, nextDoc)) return state;

        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.REMOVE_ROOM,
          '🗑️',
          `Removed room ${target.name}`,
          { roomId: targetId }
        );
        return commitDocEdit(state, nextDoc, entry);
      }),

      setRoomDimensions: (width, height, height3D, name, roomId) => set((state) => {
        const targetId = resolveActiveRoomId(state.rooms, roomId ?? state.activeRoomId);
        if (!targetId) return state;
        const target = state.rooms.find((room) => room.id === targetId);
        if (!target) return state;

        const before = createDocSnapshot(state);
        const nextDoc = applyRoomResizeToDoc(before, {
          roomId: targetId,
          width,
          height,
          height3D,
          name,
        });
        if (docsEqual(before, nextDoc)) return state;

        const resized = nextDoc.rooms.find((room) => room.id === targetId) || target;
        const dimsText = `${resized.width} × ${resized.depth} × ${resized.height} cm`;
        const label = state.rooms.length > 1
          ? (target.name !== resized.name
              ? `Resized ${target.name} → ${resized.name} (${dimsText})`
              : `Resized ${resized.name} (${dimsText})`)
          : `Resized room → ${resized.name} (${dimsText})`;
        const entry = buildHistoryEntry(HISTORY_ACTIONS.RESIZE_ROOM, '🏠', label, {
          roomId: targetId,
          width: resized.width,
          height: resized.depth,
          height3D: resized.height,
          name: resized.name,
        });
        return commitDocEdit(state, nextDoc, entry);
      }),

      setRenderMode: (mode) => set({ renderMode: mode }),

      setLightingMode: (mode) => set({ lightingMode: mode === 'evening' ? 'evening' : 'day' }),

      setShadowsEnabled: (enabled) => set({ shadowsEnabled: Boolean(enabled) }),

      setSunIntensity: (value) => {
        const next = Number(value);
        if (!Number.isFinite(next)) return;
        set({ sunIntensity: Math.max(0, Math.min(2.5, Math.round(next * 100) / 100)) });
      },

      setAmbientIntensity: (value) => {
        const next = Number(value);
        if (!Number.isFinite(next)) return;
        set({ ambientIntensity: Math.max(0.2, Math.min(2, Math.round(next * 100) / 100)) });
      },

      setSunAzimuth: (value) => {
        const next = Number(value);
        if (!Number.isFinite(next)) return;
        set({ sunAzimuth: Math.max(-180, Math.min(180, Math.round(next))) });
      },

      setSunElevation: (value) => {
        const next = Number(value);
        if (!Number.isFinite(next)) return;
        set({ sunElevation: Math.max(15, Math.min(85, Math.round(next))) });
      },

      setShadowSoftness: (value) => {
        const next = Number(value);
        if (!Number.isFinite(next)) return;
        set({ shadowSoftness: Math.max(0, Math.min(8, Math.round(next * 2) / 2)) });
      },

      setShadowIntensity: (value) => {
        const next = Number(value);
        if (!Number.isFinite(next)) return;
        set({ shadowIntensity: Math.max(0.25, Math.min(1.5, Math.round(next * 100) / 100)) });
      },

      applyLightingPreset: (preset) => {
        if (!preset || typeof preset !== 'object') return;
        set({
          lightingMode: preset.lightingMode === 'evening' ? 'evening' : 'day',
          sunIntensity: preset.sunIntensity ?? 1.0,
          ambientIntensity: preset.ambientIntensity ?? 1.0,
          sunAzimuth: preset.sunAzimuth ?? 38,
          sunElevation: preset.sunElevation ?? 52,
          shadowSoftness: preset.shadowSoftness ?? 3,
          shadowIntensity: preset.shadowIntensity ?? 1.0,
        });
      },

      resetLightingSettings: () => set({
        sunIntensity: 1.0,
        ambientIntensity: 1.0,
        sunAzimuth: 38,
        sunElevation: 52,
        shadowSoftness: 3,
        shadowIntensity: 1.0,
        shadowsEnabled: true,
      }),

      setSnapToGrid: (enabled) => set({ snapToGrid: Boolean(enabled) }),

      setShowDimensions: (enabled) => set({ showDimensions: Boolean(enabled) }),

      setGridSize: (size) => {
        const next = Math.round(Number(size));
        if (!Number.isFinite(next)) return;
        set({ gridSize: Math.max(1, Math.min(100, next)) });
      },

      setWalkthroughMode: (enabled) => set(() => (
        enabled
          ? {
              walkthroughMode: true,
              viewMode: '3d',
              editMode: false,
              measureMode: false,
              underlayTool: 'none',
              selectedId: null,
              selectedIds: [],
              selectedOpeningId: null,
            }
          : { walkthroughMode: false }
      )),

      setEyeHeight: (height) => {
        const next = Math.round(Number(height));
        if (!Number.isFinite(next)) return;
        set({ eyeHeight: Math.max(80, Math.min(220, next)) });
      },

      setRoomSurface: (roomId, surfacePatch, actionLabel = null, coalesceTopic = null) => set((state) => {
        const targetId = resolveActiveRoomId(state.rooms, roomId ?? state.activeRoomId);
        if (!targetId) return state;
        const target = state.rooms.find((r) => r.id === targetId);
        if (!target) return state;

        const before = createDocSnapshot(state);
        const nextDoc = applyRoomSurfaceToDoc(before, targetId, surfacePatch);

        const defaultMirror: Partial<StoreState> = {};
        if (state.rooms.length === 1 && surfacePatch && typeof surfacePatch === 'object') {
          if (surfacePatch.paletteId !== undefined) defaultMirror.roomPaletteId = surfacePatch.paletteId;
          if (surfacePatch.wallColor !== undefined) defaultMirror.customWallColor = surfacePatch.wallColor;
          if (surfacePatch.floorColor !== undefined) defaultMirror.customFloorColor = surfacePatch.floorColor;
          if (surfacePatch.floorTextureId !== undefined) defaultMirror.floorTextureId = surfacePatch.floorTextureId;
          if (surfacePatch.wallTextureId !== undefined) defaultMirror.wallTextureId = surfacePatch.wallTextureId;
          if (surfacePatch.floorTextureRepeat !== undefined) defaultMirror.floorTextureRepeat = surfacePatch.floorTextureRepeat;
          if (surfacePatch.wallTextureRepeat !== undefined) defaultMirror.wallTextureRepeat = surfacePatch.wallTextureRepeat;
        } else if (state.rooms.length === 1 && surfacePatch === null) {
          defaultMirror.customWallColor = null;
          defaultMirror.customFloorColor = null;
        }

        if (docsEqual(before, nextDoc)) {
          return Object.keys(defaultMirror).length > 0 ? defaultMirror : state;
        }

        const label = actionLabel || `Updated finish · ${target.name}`;
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.UPDATE_ROOM_SURFACE,
          '🎨',
          label,
          {
            roomId: targetId,
            surface: surfacePatch,
            ...(coalesceTopic ? { coalesceKey: `surface:${targetId}:${coalesceTopic}` } : {}),
          }
        );
        return {
          ...commitDocEdit(state, nextDoc, entry),
          ...defaultMirror,
        };
      }),

      setRoomPalette: (paletteId, roomId) => {
        const preset = ROOM_PALETTES.find((p) => p.id === paletteId);
        if (!preset) return;
        get().setRoomSurface(
          roomId,
          { paletteId, wallColor: null, floorColor: null },
          `Applied ${preset.name} palette`
        );
      },

      setCustomWallColor: (color, roomId) => {
        if (color === null) {
          get().setRoomSurface(roomId, { wallColor: null }, 'Reset wall color');
          return;
        }
        if (isValidHexColor(color)) {
          get().setRoomSurface(
            roomId,
            { wallColor: color.trim().toLowerCase() },
            'Changed wall color',
            'wallColor'
          );
        }
      },

      setCustomFloorColor: (color, roomId) => {
        if (color === null) {
          get().setRoomSurface(roomId, { floorColor: null }, 'Reset floor color');
          return;
        }
        if (isValidHexColor(color)) {
          get().setRoomSurface(
            roomId,
            { floorColor: color.trim().toLowerCase() },
            'Changed floor color',
            'floorColor'
          );
        }
      },

      resetRoomPalette: (roomId) => {
        get().setRoomSurface(roomId, { wallColor: null, floorColor: null }, 'Reset custom colors');
      },

      resetRoomSurface: (roomId) => {
        get().setRoomSurface(roomId, null, 'Reset room surfaces to defaults');
      },

      applyRoomSurfaceToAll: (sourceRoomId) => set((state) => {
        const targetId = resolveActiveRoomId(state.rooms, sourceRoomId ?? state.activeRoomId);
        const sourceRoom = state.rooms.find((r) => r.id === targetId) || state.rooms[0];
        if (!sourceRoom) return state;

        const resolved = resolveRoomSurface(
          sourceRoom,
          {
            roomPaletteId: state.roomPaletteId,
            customWallColor: state.customWallColor,
            customFloorColor: state.customFloorColor,
            floorTextureId: state.floorTextureId,
            wallTextureId: state.wallTextureId,
            floorTextureRepeat: state.floorTextureRepeat,
            wallTextureRepeat: state.wallTextureRepeat,
          },
          'day',
          state.customTextures
        );
        const uniformSurface = normalizeRoomSurface({
          paletteId: resolved.paletteId,
          wallColor: sourceRoom.surface?.wallColor !== undefined
            ? sourceRoom.surface.wallColor
            : (resolved.isCustomColors ? resolved.wallBase : null),
          floorColor: sourceRoom.surface?.floorColor !== undefined
            ? sourceRoom.surface.floorColor
            : (resolved.isCustomColors ? resolved.floorBase : null),
          floorTextureId: resolved.floorTextureId,
          wallTextureId: resolved.wallTextureId,
          floorTextureRepeat: resolved.floorTextureRepeat,
          wallTextureRepeat: resolved.wallTextureRepeat,
        });

        const updates = state.rooms.map((r) => ({ roomId: r.id, surface: uniformSurface }));
        const before = createDocSnapshot(state);
        let nextDoc = before;
        for (const u of updates) {
          nextDoc = applyRoomSurfaceToDoc(nextDoc, u.roomId, u.surface);
        }

        const defaultUpdates: Partial<StoreState> = {
          roomPaletteId: resolved.paletteId,
          customWallColor: uniformSurface?.wallColor ?? null,
          customFloorColor: uniformSurface?.floorColor ?? null,
          floorTextureId: resolved.floorTextureId,
          wallTextureId: resolved.wallTextureId,
          floorTextureRepeat: resolved.floorTextureRepeat,
          wallTextureRepeat: resolved.wallTextureRepeat,
        };

        if (docsEqual(before, nextDoc)) return defaultUpdates;

        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.UPDATE_ROOM_SURFACE,
          '🎨',
          `Applied ${sourceRoom.name} finish to all rooms`,
          { updates }
        );
        return {
          ...commitDocEdit(state, nextDoc, entry),
          ...defaultUpdates,
        };
      }),

      setFloorTextureId: (textureId, roomId) => {
        if (typeof textureId !== 'string') return;
        const validBuiltIn = FLOOR_TEXTURES.some((t) => t.id === textureId);
        const validCustom = textureId.startsWith('custom:') &&
          get().customTextures.some((c) => `custom:${c.id}` === textureId);
        if (validBuiltIn || validCustom) {
          get().setRoomSurface(roomId, { floorTextureId: textureId }, 'Changed floor texture');
        }
      },

      setWallTextureId: (textureId, roomId) => {
        if (typeof textureId !== 'string') return;
        const validBuiltIn = WALL_TEXTURES.some((t) => t.id === textureId);
        const validCustom = textureId.startsWith('custom:') &&
          get().customTextures.some((c) => `custom:${c.id}` === textureId);
        if (validBuiltIn || validCustom) {
          get().setRoomSurface(roomId, { wallTextureId: textureId }, 'Changed wall texture');
        }
      },

      setFloorTextureRepeat: (repeat, roomId) => {
        const next = Number(repeat);
        if (!Number.isFinite(next)) return;
        const clamped = Math.max(1, Math.min(8, Math.round(next * 2) / 2));
        get().setRoomSurface(roomId, { floorTextureRepeat: clamped }, 'Adjusted floor texture scale', 'floorRepeat');
      },

      setWallTextureRepeat: (repeat, roomId) => {
        const next = Number(repeat);
        if (!Number.isFinite(next)) return;
        const clamped = Math.max(1, Math.min(6, Math.round(next * 2) / 2));
        get().setRoomSurface(roomId, { wallTextureRepeat: clamped }, 'Adjusted wall texture scale', 'wallRepeat');
      },

      addCustomTexture: ({ name, dataUrl }) => {
        if (!dataUrl || typeof dataUrl !== 'string') return null;
        const entry: CustomTextureEntry = {
          id: `tex-${generateId()}`,
          name: (typeof name === 'string' && name.trim() ? name.trim() : 'Custom Pattern').slice(0, 28),
          dataUrl,
          createdAt: Date.now(),
        };
        set((state) => ({
          customTextures: [entry, ...state.customTextures].slice(0, 100),
        }));
        if (isIndexedDBAvailable()) {
          putTextureRecord(entry).catch((err) => {
            console.warn('Failed to persist custom texture in IndexedDB:', err);
          });
        }
        return entry;
      },

      removeCustomTexture: (id) => {
        set((state) => {
          const customKey = `custom:${id}`;
          const stripRoomTex = (room: Room): Room => {
            if (!room.surface) return room;
            const nextSurf = { ...room.surface };
            let modified = false;
            if (nextSurf.floorTextureId === customKey) {
              delete nextSurf.floorTextureId;
              modified = true;
            }
            if (nextSurf.wallTextureId === customKey) {
              delete nextSurf.wallTextureId;
              modified = true;
            }
            if (!modified) return room;
            if (Object.keys(nextSurf).length === 0) {
              const { surface: _r, ...rest } = room;
              return rest;
            }
            return { ...room, surface: nextSurf };
          };
          return {
            customTextures: state.customTextures.filter((t) => t.id !== id),
            floorTextureId: state.floorTextureId === customKey ? 'hardwood' : state.floorTextureId,
            wallTextureId: state.wallTextureId === customKey ? 'plaster' : state.wallTextureId,
            rooms: state.rooms.map(stripRoomTex),
            furniture: state.furniture.map((item) => {
              if (item.customTextureId !== id) return item;
              const { customTextureId: _removed, ...rest } = item;
              return rest;
            }),
          };
        });
        if (isIndexedDBAvailable()) {
          deleteTextureRecord(id).catch((err) => {
            console.warn('Failed to delete custom texture from IndexedDB:', err);
          });
        }
      },

      addCustomModel: ({ name, blob, defaultWidth, defaultDepth, defaultHeight, price, meshCount, sizeBytes }) => {
        if (!(blob instanceof Blob)) return null;
        const entry: CustomModelEntry = {
          id: `model-${generateId()}`,
          name: (typeof name === 'string' && name.trim() ? name.trim() : 'Custom 3D Model').slice(0, 40),
          defaultWidth: Math.max(5, Math.min(1200, Math.round(Number(defaultWidth) || 80))),
          defaultDepth: Math.max(5, Math.min(1200, Math.round(Number(defaultDepth) || 80))),
          defaultHeight: Math.max(5, Math.min(1200, Math.round(Number(defaultHeight) || 80))),
          price: Math.max(0, Number(price) || 0),
          meshCount: Math.max(1, Number(meshCount) || 1),
          sizeBytes: Number(sizeBytes) || blob.size || 0,
          createdAt: Date.now(),
          blob,
        };
        set((state) => ({
          customModels: [entry, ...state.customModels].slice(0, 60),
        }));
        if (isIndexedDBAvailable()) {
          putModelRecord(entry).catch((err) => {
            console.warn('Failed to persist custom 3D model in IndexedDB:', err);
          });
        }
        return entry;
      },

      removeCustomModel: (id) => {
        disposeCachedModel(id);
        set((state) => ({
          customModels: state.customModels.filter((m) => m.id !== id),
        }));
        if (isIndexedDBAvailable()) {
          deleteModelRecord(id).catch((err) => {
            console.warn('Failed to delete custom 3D model from IndexedDB:', err);
          });
        }
      },

      addCustomModelToRoom: (modelOrId) => {
        const state = get();
        const entry = typeof modelOrId === 'string'
          ? state.customModels.find((m) => m.id === modelOrId)
          : modelOrId;
        if (!entry) return;
        state.addFurnitureToActiveRoom({
          type: 'custom-model',
          customModelId: entry.id,
          name: entry.name,
          width: entry.defaultWidth,
          depth: entry.defaultDepth,
          height: entry.defaultHeight,
          price: entry.price || 0,
          color: '#cbd5e1',
          useOriginalMaterial: true,
        });
      },

      setUnderlayPanelOpen: (open) => set(() => ({
        underlayPanelOpen: Boolean(open),
        ...(open ? {} : { underlayTool: 'none' as UnderlayTool, underlayCalibrationPoints: null }),
      })),

      setUnderlayTool: (tool) => set(() => {
        const nextTool: UnderlayTool = ['none', 'move', 'calibrate', 'trace-room'].includes(tool)
          ? tool
          : 'none';
        if (nextTool === 'none') {
          return { underlayTool: 'none', underlayCalibrationPoints: null };
        }
        return {
          underlayTool: nextTool,
          viewMode: '2d',
          measureMode: false,
          walkthroughMode: false,
          editMode: false,
          selectedId: null,
          selectedIds: [],
          selectedOpeningId: null,
          ...(nextTool !== 'calibrate' ? { underlayCalibrationPoints: null } : {}),
        };
      }),

      setUnderlayCalibrationPoints: (points) => set({ underlayCalibrationPoints: points }),

      setUnderlayImage: ({ dataUrl, blob, pdfBlob, naturalWidth, naturalHeight, fileName, fileType, pageNumber, pageCount }) => {
        if (!dataUrl || typeof dataUrl !== 'string') return;
        const state = get();
        const roomsBounds = getRoomsBounds(state.rooms);
        const meta = createInitialUnderlayMeta(
          { naturalWidth, naturalHeight, fileName, fileType, pageNumber, pageCount },
          roomsBounds
        );
        set({
          underlay: meta,
          underlayDataUrl: dataUrl,
          underlayPanelOpen: true,
          underlayTool: 'calibrate',
          underlayCalibrationPoints: null,
          viewMode: '2d',
          measureMode: false,
          walkthroughMode: false,
          editMode: false,
        });
        if (isIndexedDBAvailable()) {
          putUnderlayBlob(blob || dataUrl).catch((err) => {
            console.warn('Failed to store underlay image in IndexedDB:', err);
          });
          if (pdfBlob instanceof Blob) {
            idbPut(IDB_STORES.KV, pdfBlob, UNDERLAY_PDF_BLOB_KEY).catch(() => {});
          } else {
            idbDelete(IDB_STORES.KV, UNDERLAY_PDF_BLOB_KEY).catch(() => {});
          }
        }
      },

      setUnderlayPdfPage: async (requestedPage) => {
        const state = get();
        if (!state.underlay || state.underlay.fileType !== 'pdf') return;
        const pdfBlob = isIndexedDBAvailable()
          ? await idbGet<Blob>(IDB_STORES.KV, UNDERLAY_PDF_BLOB_KEY)
          : null;
        if (!(pdfBlob instanceof Blob)) {
          throw new Error('Original PDF source is unavailable. Please upload the PDF again to switch pages.');
        }
        const rendered = await renderPdfUnderlayPage(pdfBlob, requestedPage, state.underlay.fileName);
        const cur = get().underlay;
        if (!cur) return;
        const prevCx = cur.x + cur.widthCm / 2;
        const prevCy = cur.y + cur.heightCm / 2;
        const nextAspect = rendered.naturalWidth / Math.max(1, rendered.naturalHeight);
        const nextHeightCm = cur.widthCm / Math.max(0.05, nextAspect);
        const nextMeta = normalizeUnderlayMeta({
          ...cur,
          heightCm: Math.round(nextHeightCm * 10) / 10,
          y: Math.round((prevCy - nextHeightCm / 2) * 10) / 10,
          x: Math.round((prevCx - cur.widthCm / 2) * 10) / 10,
          naturalWidth: rendered.naturalWidth,
          naturalHeight: rendered.naturalHeight,
          pageNumber: rendered.pageNumber,
          pageCount: rendered.pageCount,
        });
        set({
          underlay: nextMeta,
          underlayDataUrl: rendered.dataUrl,
          underlayCalibrationPoints: null,
        });
        if (isIndexedDBAvailable()) {
          putUnderlayBlob(rendered.blob || rendered.dataUrl).catch(() => {});
        }
      },

      updateUnderlay: (patch) => set((state) => {
        if (!state.underlay || !patch || typeof patch !== 'object') return state;
        const next = normalizeUnderlayMeta({ ...state.underlay, ...patch });
        return next ? { underlay: next } : state;
      }),

      calibrateUnderlayScale: (realDistanceCm) => {
        const state = get();
        const pts = state.underlayCalibrationPoints;
        if (!state.underlay || !pts?.p1 || !pts?.p2) return false;
        const next = computeCalibratedUnderlay(state.underlay, pts.p1, pts.p2, realDistanceCm);
        if (!next) return false;
        set({
          underlay: next,
          underlayCalibrationPoints: null,
          underlayTool: 'trace-room',
        });
        return true;
      },

      clearUnderlay: () => {
        set({
          underlay: null,
          underlayDataUrl: null,
          underlayTool: 'none',
          underlayCalibrationPoints: null,
        });
        if (isIndexedDBAvailable()) {
          deleteUnderlayBlob().catch(() => {});
          idbDelete(IDB_STORES.KV, UNDERLAY_PDF_BLOB_KEY).catch(() => {});
        }
      },

      addTracedRoom: (rect, options = {}) => set((state) => {
        if (!rect || typeof rect !== 'object') return state;
        const active = getActiveRoom(state.rooms, state.activeRoomId);
        const height = Number(options.height) || active?.height || 270;
        const presetName = getRoomNameForDimensions(rect.width, rect.depth, height);
        const requestedName =
          typeof options.name === 'string' && options.name.trim()
            ? options.name.trim()
            : (presetName === 'Custom Room' ? `Room ${state.rooms.length + 1}` : presetName);
        const name = getUniqueRoomName(requestedName, state.rooms);
        const room = normalizeRoom({
          id: `room-${generateId()}`,
          name,
          x: rect.x,
          y: rect.y,
          width: rect.width,
          depth: rect.depth,
          height,
        }, state.rooms.length);

        const nextDoc: DocSnapshot = {
          ...createDocSnapshot(state),
          rooms: [...state.rooms, room],
        };
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.ADD_ROOM,
          '🏠',
          `Traced ${room.name} (${room.width} × ${room.depth} cm)`,
          { room }
        );
        return commitDocEdit(state, nextDoc, entry, { activeRoomId: room.id });
      }),

      setEditMode: (enabled) => set(() => ({
        editMode: enabled,
        ...(enabled ? { measureMode: false, walkthroughMode: false, underlayTool: 'none' as UnderlayTool, underlayCalibrationPoints: null } : {}),
      })),

      setMeasureMode: (enabled) => set(() => (
        enabled
          ? {
              measureMode: true,
              viewMode: '2d',
              editMode: false,
              walkthroughMode: false,
              underlayTool: 'none',
              underlayCalibrationPoints: null,
              selectedId: null,
              selectedIds: [],
              selectedOpeningId: null,
            }
          : { measureMode: false }
      )),

      addFurniture: (item) => set((state) => addItemToState(state, item)),

      addFurnitureToActiveRoom: (item) => set((state) => {
        const room = getActiveRoom(state.rooms, state.activeRoomId) || state.rooms[0];
        if (!room) return state;
        const spot = findRoomPlacement(room, item, state.furniture);
        return addItemToState(state, {
          ...item,
          x: spot.x,
          y: spot.y,
          rotation: { x: 0, y: 0, z: 0 },
        });
      }),

      updateFurniture: (id, updates) => set((state) => {
        const previous = state.furniture.find((item) => item.id === id);
        if (!previous) return state;

        const nextObj: Record<string, unknown> = { ...previous, ...updates };
        for (const key of Object.keys(updates || {})) {
          if (updates[key] === undefined) delete nextObj[key];
        }
        if (updates.rotation !== undefined) {
          nextObj.rotation = normalizeRotation(nextObj.rotation as FurnitureItem['rotation']);
        }
        let next = nextObj as unknown as FurnitureItem;
        if (['width', 'depth', 'height', 'rotation', 'x', 'y'].some((key) => key in updates)) {
          next = clampItemToRooms(next, state.rooms);
        }
        if (JSON.stringify(previous) === JSON.stringify(next)) return state;

        const furniture = state.furniture.map((item) => (item.id === id ? next : item));
        const openings = clampOpeningsToHosts(state.openings, state.rooms, furniture);
        const nextDoc: DocSnapshot = {
          ...createDocSnapshot(state),
          furniture,
          openings,
        };
        const fields = toHistoryFields(updates);
        const { icon, label } = describeItemUpdate(previous.name || 'item', fields);
        const keys = Object.keys(updates).sort().join(',');
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.UPDATE_ITEM,
          icon,
          label,
          {
            itemId: id,
            fields,
            coalesceKey: `item:${id}:${keys}`,
          }
        );
        return commitDocEdit(state, nextDoc, entry);
      }),

      updateFurniturePrice: (id, price) => set((state) => {
        const previous = state.furniture.find((item) => item.id === id);
        if (!previous) return state;
        const newPrice = parseFloat(String(price)) || 0;
        if (previous.price === newPrice) return state;

        const nextDoc: DocSnapshot = {
          ...createDocSnapshot(state),
          furniture: state.furniture.map((item) =>
            item.id === id ? { ...item, price: newPrice } : item
          ),
        };
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.UPDATE_ITEM,
          '💰',
          `Changed price of ${previous.name || 'item'}`,
          {
            itemId: id,
            fields: { price: newPrice },
            coalesceKey: `item:${id}:price`,
          }
        );
        return commitDocEdit(state, nextDoc, entry);
      }),

      beginMove: (itemId) => {
        if (activeMove) get().endMove();
        const state = get();
        const item = state.furniture.find((i) => i.id === itemId);
        if (!item) return;

        const moving = item.groupId != null
          ? state.furniture.filter((i) => i.groupId === item.groupId)
          : [item];
        activeMove = {
          before: new Map(moving.map((i) => [i.id, { x: i.x, y: i.y }])),
        };
        set({ interactionActive: true, draggingIds: moving.map((i) => i.id) });
      },

      endMove: () => {
        const state = get();
        const transaction = activeMove;
        activeMove = null;

        if (!transaction) {
          if (state.interactionActive || state.draggingIds.length > 0) {
            set({ interactionActive: false, draggingIds: [] });
          }
          return;
        }

        const moves: Array<{ id: string | number; x: number; y: number }> = [];
        for (const [id, start] of transaction.before.entries()) {
          const item = state.furniture.find((i) => i.id === id);
          if (item && (item.x !== start.x || item.y !== start.y)) {
            moves.push({ id, x: item.x, y: item.y });
          }
        }
        if (moves.length === 0) {
          set({ interactionActive: false, draggingIds: [] });
          return;
        }

        const first = state.furniture.find((i) => i.id === moves[0].id);
        const label = moves.length > 1
          ? `Moved ${moves.length} items`
          : `Moved ${first?.name || 'item'}`;
        const entry = buildHistoryEntry(HISTORY_ACTIONS.MOVE_ITEMS, '✥', label, { moves });
        const { base, entries } = appendHistoryEntry(
          state.historyBase,
          state.historyEntries,
          entry
        );
        set({
          historyBase: base,
          historyEntries: entries,
          interactionActive: false,
          draggingIds: [],
        });
      },

      moveFurniture: (id, x, y) => set((state) => {
        const item = state.furniture.find((i) => i.id === id);
        if (!item) return state;

        const moving = item.groupId != null
          ? state.furniture.filter((i) => i.groupId === item.groupId)
          : [item];
        const movingIds = new Set(moving.map((i) => i.id));
        const beforeById = new Map(moving.map((i) => [i.id, i]));

        const { dx, dy } = clampTranslation(
          moving,
          x - item.x,
          y - item.y,
          state.rooms
        );

        let changed = false;
        const furniture = state.furniture.map((i) => {
          if (!movingIds.has(i.id)) return i;
          const nextX = Math.round(i.x + dx);
          const nextY = Math.round(i.y + dy);
          if (nextX !== i.x || nextY !== i.y) changed = true;
          return { ...i, x: nextX, y: nextY };
        });
        if (!changed) return state;

        const nextDoc: DocSnapshot = { ...createDocSnapshot(state), furniture };

        if (activeMove) return nextDoc;

        const moves: Array<{ id: string | number; x: number; y: number }> = [];
        for (const i of furniture) {
          if (!movingIds.has(i.id)) continue;
          const before = beforeById.get(i.id);
          if (before && (before.x !== i.x || before.y !== i.y)) {
            moves.push({ id: i.id, x: i.x, y: i.y });
          }
        }
        const label = moves.length > 1
          ? `Moved ${moves.length} items`
          : `Moved ${item.name || 'item'}`;
        const entry = buildHistoryEntry(HISTORY_ACTIONS.MOVE_ITEMS, '✥', label, {
          moves,
          itemId: id,
          coalesceKey: `move:${id}`,
        });
        return commitDocEdit(state, nextDoc, entry);
      }),

      removeFurniture: (id) => set((state) => {
        const item = state.furniture.find((i) => i.id === id);
        if (!item) return state;

        const nextDoc: DocSnapshot = {
          ...createDocSnapshot(state),
          furniture: state.furniture.filter((i) => i.id !== id),
          openings: state.openings.filter(
            (op) => !(op.hostType === 'partition' && op.partitionId === id)
          ),
          measurements: state.measurements.filter((m) =>
            !(m.type === 'furniture' && (m.itemA === id || m.itemB === id))
          ),
        };
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.REMOVE_ITEM,
          '🗑️',
          `Removed ${item.name || 'item'}`,
          { itemId: id }
        );
        return commitDocEdit(state, nextDoc, entry);
      }),

      clearFurniture: () => set((state) => {
        const hasPartitionOpenings = state.openings.some((op) => op.hostType === 'partition');
        if (state.furniture.length === 0 && !hasPartitionOpenings) return state;
        const nextDoc: DocSnapshot = {
          ...createDocSnapshot(state),
          furniture: [],
          openings: state.openings.filter((op) => op.hostType !== 'partition'),
          measurements: state.measurements.filter((m) => m.type === 'ruler'),
        };
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.CLEAR_FURNITURE,
          '🧹',
          'Cleared all furniture'
        );
        return commitDocEdit(state, nextDoc, entry);
      }),

      selectOpening: (id) => set((state) => (
        id != null && state.openings.some((o) => o.id === id)
          ? { selectedOpeningId: id, selectedId: null, selectedIds: [] }
          : { selectedOpeningId: null }
      )),

      getSelectedOpening: () => {
        const state = get();
        return state.openings.find((o) => o.id === state.selectedOpeningId) || null;
      },

      addOpening: (openingData) => set((state) => {
        const raw = normalizeOpening({ ...openingData, id: generateId() });
        if (!raw) return state;
        const placed = clampOpeningToHost(raw, state.rooms, state.furniture);
        if (!placed) return state;

        const nextDoc: DocSnapshot = {
          ...createDocSnapshot(state),
          openings: [...state.openings, placed],
        };
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.ADD_OPENING,
          '🚪',
          `Added ${placed.name}`,
          { opening: placed }
        );
        return commitDocEdit(state, nextDoc, entry, {
          selectedId: null,
          selectedIds: [],
          selectedOpeningId: placed.id,
        });
      }),

      addOpeningToActiveRoom: (catalogItem) => set((state) => {
        const room = getActiveRoom(state.rooms, state.activeRoomId) || state.rooms[0];
        if (!room) return state;

        const isWindow = catalogItem.kind === 'window' || catalogItem.kind === 'window-wide';
        const candidateWalls: Array<'top' | 'right' | 'left' | 'bottom'> = isWindow
          ? ['top', 'right', 'left', 'bottom']
          : ['bottom', 'right', 'left', 'top'];
        let chosen: {
          hostType: 'room';
          roomId: string;
          wall: 'top' | 'right' | 'left' | 'bottom';
          offset: number;
        } = { hostType: 'room', roomId: room.id, wall: candidateWalls[0], offset: room.width / 2 };

        for (const wall of candidateWalls) {
          const geom = getHostWallGeometry({ hostType: 'room', roomId: room.id, wall }, state.rooms, state.furniture);
          if (!geom || geom.length < 50) continue;
          const effW = Math.min(Number(catalogItem.width) || 90, geom.length - 4);
          const existing = state.openings.filter(
            (o) => o.hostType === 'room' && o.roomId === room.id && o.wall === wall
          );
          const probes = [geom.length / 2, geom.length * 0.25, geom.length * 0.75];
          const freeOffset = probes.find((off) =>
            existing.every((ex) => Math.abs(ex.offset - off) >= (ex.width + effW) / 2 + 10)
          );
          if (freeOffset !== undefined) {
            chosen = { hostType: 'room', roomId: room.id, wall, offset: Math.round(freeOffset) };
            break;
          }
        }

        const raw = normalizeOpening({
          ...catalogItem,
          id: generateId(),
          ...chosen,
        });
        const placed = raw ? clampOpeningToHost(raw, state.rooms, state.furniture) : null;
        if (!placed) return state;

        const nextDoc: DocSnapshot = {
          ...createDocSnapshot(state),
          openings: [...state.openings, placed],
        };
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.ADD_OPENING,
          isWindow ? '🪟' : '🚪',
          `Added ${placed.name} to ${room.name}`,
          { opening: placed }
        );
        return commitDocEdit(state, nextDoc, entry, {
          selectedId: null,
          selectedIds: [],
          selectedOpeningId: placed.id,
        });
      }),

      updateOpening: (id, updates) => set((state) => {
        const previous = state.openings.find((o) => o.id === id);
        if (!previous) return state;
        const merged: ArchitecturalOpening = { ...previous, ...updates };
        if (updates.kind && updates.kind !== previous.kind) {
          const prevWasWindow = previous.kind === 'window' || previous.kind === 'window-wide';
          const nextIsWindow = updates.kind === 'window' || updates.kind === 'window-wide';
          if (updates.name === undefined) {
            const presets: Record<string, string> = {
              door: 'Interior Door',
              'double-door': 'Double Door',
              'sliding-door': 'Sliding Glass Door',
              opening: 'Archway / Passage',
              window: 'Window',
              'window-wide': 'Panoramic Window',
            };
            if (presets[updates.kind]) merged.name = presets[updates.kind];
          }
          if (prevWasWindow !== nextIsWindow && updates.sillHeight === undefined) {
            merged.sillHeight = nextIsWindow ? 85 : 0;
          }
          if (updates.kind === 'opening' && updates.archTop === undefined) {
            merged.archTop = true;
          } else if (previous.kind === 'opening' && updates.kind !== 'opening' && updates.archTop === undefined) {
            merged.archTop = false;
          }
        }

        const normalized = normalizeOpening(merged, String(id));
        const next = normalized ? clampOpeningToHost(normalized, state.rooms, state.furniture) : null;
        if (!next || JSON.stringify(previous) === JSON.stringify(next)) return state;

        const nextDoc: DocSnapshot = {
          ...createDocSnapshot(state),
          openings: state.openings.map((o) => (o.id === id ? next : o)),
        };
        const fields: Record<string, unknown> = {};
        for (const k of Object.keys(next) as Array<keyof ArchitecturalOpening>) {
          if (next[k] !== previous[k]) fields[k] = next[k];
        }
        const keys = Object.keys(fields).sort().join(',');
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.UPDATE_OPENING,
          '🚪',
          `Edited ${next.name}`,
          {
            openingId: id,
            fields,
            coalesceKey: `opening:${id}:${keys}`,
          }
        );
        return commitDocEdit(state, nextDoc, entry);
      }),

      beginOpeningMove: (id) => {
        if (activeOpeningMove) get().endOpeningMove();
        const state = get();
        const op = state.openings.find((o) => o.id === id);
        if (!op) return;
        activeOpeningMove = {
          before: {
            hostType: op.hostType,
            roomId: op.roomId,
            wall: op.wall,
            partitionId: op.partitionId,
            offset: op.offset,
          },
        };
        set({ interactionActive: true, draggingOpeningId: id });
      },

      endOpeningMove: () => {
        const state = get();
        const tx = activeOpeningMove;
        activeOpeningMove = null;
        if (!tx) {
          if (state.interactionActive || state.draggingOpeningId != null) {
            set({ interactionActive: false, draggingOpeningId: null });
          }
          return;
        }
        const op = state.openings.find((o) => o.id === state.draggingOpeningId);
        const changed = Boolean(op) && Boolean(
          op!.hostType !== tx.before.hostType ||
          op!.roomId !== tx.before.roomId ||
          op!.wall !== tx.before.wall ||
          op!.partitionId !== tx.before.partitionId ||
          op!.offset !== tx.before.offset
        );
        if (!changed || !op) {
          set({ interactionActive: false, draggingOpeningId: null });
          return;
        }
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.MOVE_OPENING,
          '✥',
          `Moved ${op.name}`,
          {
            openingId: op.id,
            hostType: op.hostType,
            roomId: op.roomId,
            wall: op.wall,
            partitionId: op.partitionId,
            offset: op.offset,
          }
        );
        const { base, entries } = appendHistoryEntry(state.historyBase, state.historyEntries, entry);
        set({
          historyBase: base,
          historyEntries: entries,
          interactionActive: false,
          draggingOpeningId: null,
        });
      },

      moveOpening: (id, target) => set((state) => {
        const op = state.openings.find((o) => o.id === id);
        if (!op) return state;

        let nextHost = {
          hostType: target.hostType ?? op.hostType,
          roomId: target.roomId !== undefined ? target.roomId : op.roomId,
          wall: target.wall !== undefined ? target.wall : op.wall,
          partitionId: target.partitionId !== undefined ? target.partitionId : op.partitionId,
          offset: target.offset ?? op.offset,
        };

        if (Number.isFinite(Number(target?.x)) && Number.isFinite(Number(target?.y))) {
          const anchor = findNearestWallAnchor(
            Number(target.x),
            Number(target.y),
            state.rooms,
            state.furniture,
            op.width
          );
          if (!anchor) return state;
          let snappedOffset = anchor.offset;
          if (state.snapToGrid && state.gridSize > 0) {
            snappedOffset = Math.round(snappedOffset / state.gridSize) * state.gridSize;
          }
          nextHost = {
            hostType: anchor.hostType,
            roomId: anchor.hostType === 'room' ? (anchor.roomId ?? null) : null,
            wall: anchor.hostType === 'room' ? (anchor.wall ?? null) : null,
            partitionId: anchor.hostType === 'partition' ? (anchor.partitionId ?? null) : null,
            offset: snappedOffset,
          };
        }

        const next = clampOpeningToHost({ ...op, ...nextHost }, state.rooms, state.furniture);
        if (!next || JSON.stringify(op) === JSON.stringify(next)) return state;

        const nextDoc: DocSnapshot = {
          ...createDocSnapshot(state),
          openings: state.openings.map((o) => (o.id === id ? next : o)),
        };
        if (activeOpeningMove) return nextDoc;

        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.MOVE_OPENING,
          '✥',
          `Moved ${op.name}`,
          {
            openingId: id,
            hostType: next.hostType,
            roomId: next.roomId,
            wall: next.wall,
            partitionId: next.partitionId,
            offset: next.offset,
            coalesceKey: `moveOpening:${id}`,
          }
        );
        return commitDocEdit(state, nextDoc, entry);
      }),

      removeOpening: (id) => set((state) => {
        const op = state.openings.find((o) => o.id === id);
        if (!op) return state;
        const nextDoc: DocSnapshot = {
          ...createDocSnapshot(state),
          openings: state.openings.filter((o) => o.id !== id),
        };
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.REMOVE_OPENING,
          '🗑️',
          `Removed ${op.name}`,
          { openingId: id }
        );
        return commitDocEdit(state, nextDoc, entry);
      }),

      addMeasurement: (measurement) => set((state) => {
        const normalized = normalizeMeasurementData({
          ...measurement,
          id: generateId(),
        });
        if (!normalized) return state;
        if (normalized.type === 'furniture') {
          const ids = new Set(state.furniture.map((item) => item.id));
          if (!ids.has(normalized.itemA) || !ids.has(normalized.itemB)) return state;
          if (normalized.itemA === normalized.itemB) return state;
        }

        const nextDoc: DocSnapshot = {
          ...createDocSnapshot(state),
          measurements: [...state.measurements, normalized],
        };
        const isRuler = normalized.type === 'ruler';
        const itemA = normalized.type === 'furniture'
          ? state.furniture.find((i) => i.id === normalized.itemA)
          : null;
        const itemB = normalized.type === 'furniture'
          ? state.furniture.find((i) => i.id === normalized.itemB)
          : null;
        const label = normalized.type === 'ruler'
          ? `Added ruler (${formatDistance(Math.hypot(normalized.x2 - normalized.x1, normalized.y2 - normalized.y1))})`
          : `Measured gap: ${itemA?.name || 'item'} ↔ ${itemB?.name || 'item'}`;
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.ADD_MEASUREMENT,
          isRuler ? '📏' : '📐',
          label,
          { measurement: normalized }
        );
        return commitDocEdit(state, nextDoc, entry);
      }),

      removeMeasurement: (id) => set((state) => {
        const target = state.measurements.find((m) => m.id === id);
        if (!target) return state;

        const nextDoc: DocSnapshot = {
          ...createDocSnapshot(state),
          measurements: state.measurements.filter((m) => m.id !== id),
        };
        let label: string;
        if (target.type === 'ruler') {
          label = 'Removed ruler measurement';
        } else {
          const itemA = state.furniture.find((i) => i.id === target.itemA);
          const itemB = state.furniture.find((i) => i.id === target.itemB);
          label = `Removed gap: ${itemA?.name || 'item'} ↔ ${itemB?.name || 'item'}`;
        }
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.REMOVE_MEASUREMENT,
          '➖',
          label,
          { measurementId: id }
        );
        return commitDocEdit(state, nextDoc, entry);
      }),

      clearMeasurements: () => set((state) => {
        if (state.measurements.length === 0) return state;
        const nextDoc: DocSnapshot = { ...createDocSnapshot(state), measurements: [] };
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.CLEAR_MEASUREMENTS,
          '🧹',
          'Cleared all measurements'
        );
        return commitDocEdit(state, nextDoc, entry);
      }),

      selectFurniture: (id) => set((state) => {
        const item = state.furniture.find((i) => i.id === id);
        if (!item) return { selectedId: null, selectedIds: [] };
        const selectedIds = item.groupId != null
          ? state.furniture.filter((i) => i.groupId === item.groupId).map((i) => i.id)
          : [id];
        return { selectedId: id, selectedIds, selectedOpeningId: null };
      }),

      toggleSelectFurniture: (id) => set((state) => {
        const item = state.furniture.find((i) => i.id === id);
        if (!item) return state;

        const targetIds = item.groupId != null
          ? state.furniture.filter((i) => i.groupId === item.groupId).map((i) => i.id)
          : [id];
        const allSelected = targetIds.every((tid) => state.selectedIds.includes(tid));
        const selectedIds = allSelected
          ? state.selectedIds.filter((sid) => !targetIds.includes(sid))
          : Array.from(new Set([...state.selectedIds, ...targetIds]));

        return {
          selectedIds,
          selectedOpeningId: null,
          selectedId: state.selectedId != null && selectedIds.includes(state.selectedId)
            ? state.selectedId
            : (selectedIds[selectedIds.length - 1] ?? null),
        };
      }),

      clearSelection: () => set({ selectedId: null, selectedIds: [], selectedOpeningId: null }),

      setViewMode: (mode) => set((state) => ({
        viewMode: mode,
        measureMode: mode === '3d' ? false : state.measureMode,
        underlayTool: mode === '3d' ? 'none' : state.underlayTool,
        walkthroughMode: mode === '2d' ? false : state.walkthroughMode,
      })),

      getTotalPrice: () => {
        const state = get();
        const furnitureSum = state.furniture.reduce((total, item) => total + (item.price || 0), 0);
        const openingSum = state.openings.reduce((total, op) => total + (op.price || 0), 0);
        return furnitureSum + openingSum;
      },

      rotateFurniture: (id, axis, angle) => set((state) => {
        const item = state.furniture.find((i) => i.id === id);
        if (!item) return state;

        const rotation = normalizeRotation(item.rotation);
        const nextRotation = {
          ...rotation,
          [axis]: (rotation[axis] || 0) + angle,
        };
        const rotated = clampItemToRooms(
          { ...item, rotation: nextRotation },
          state.rooms
        );
        if (JSON.stringify(rotated) === JSON.stringify(item)) return state;

        const furniture = state.furniture.map((i) => (i.id === id ? rotated : i));
        const openings = clampOpeningsToHosts(state.openings, state.rooms, furniture);
        const nextDoc: DocSnapshot = {
          ...createDocSnapshot(state),
          furniture,
          openings,
        };
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.UPDATE_ITEM,
          '🔄',
          `Rotated ${item.name || 'item'} (${String(axis).toUpperCase()} ${angle > 0 ? '+' : ''}${angle}°)`,
          {
            itemId: id,
            fields: { rotation: nextRotation },
            coalesceKey: `item:${id}:rotation`,
          }
        );
        return commitDocEdit(state, nextDoc, entry);
      }),

      groupSelected: () => set((state) => {
        const existingIds = new Set(state.furniture.map((item) => item.id));
        const ids = Array.from(new Set(state.selectedIds.filter((id) => existingIds.has(id))));
        if (ids.length < 2) return state;

        const groupId = generateId();
        const idSet = new Set(ids);
        const nextDoc: DocSnapshot = {
          ...createDocSnapshot(state),
          furniture: state.furniture.map((item) =>
            idSet.has(item.id) ? { ...item, groupId } : item
          ),
        };
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.GROUP_ITEMS,
          '🔗',
          `Grouped ${ids.length} items`,
          { ids, groupId }
        );
        return commitDocEdit(state, nextDoc, entry);
      }),

      ungroupSelected: (id) => set((state) => {
        const item = state.furniture.find((i) => i.id === id);
        if (!item?.groupId) return state;
        const groupId = item.groupId;
        const members = state.furniture.filter((i) => i.groupId === groupId);

        const nextDoc: DocSnapshot = {
          ...createDocSnapshot(state),
          furniture: state.furniture.map((i) => {
            if (i.groupId !== groupId) return i;
            const { groupId: _removed, ...rest } = i;
            return rest;
          }),
        };
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.UNGROUP_ITEMS,
          '✂️',
          members.length > 1
            ? `Ungrouped ${members.length} items`
            : `Ungrouped ${item.name || 'item'}`,
          { groupId }
        );
        return commitDocEdit(state, nextDoc, entry);
      }),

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
        activeMove = null;
        set({ historyBase: doc, historyEntries: [] });
        return { ok: true };
      },

      getSelectedFurniture: () => {
        const state = get();
        return state.furniture.find((item) => item.id === state.selectedId);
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
        activeMove = null;
        activeOpeningMove = null;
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
    }),
    {
      name: 'furniture-designer-project',
      storage: createProjectIDBStorage(),
      partialize: (state): PersistedState => ({
        rooms: state.rooms,
        activeRoomId: state.activeRoomId,
        furniture: state.furniture,
        openings: state.openings,
        measurements: state.measurements,
        roomPaletteId: state.roomPaletteId,
        customWallColor: state.customWallColor,
        customFloorColor: state.customFloorColor,
        floorTextureId: state.floorTextureId,
        wallTextureId: state.wallTextureId,
        floorTextureRepeat: state.floorTextureRepeat,
        wallTextureRepeat: state.wallTextureRepeat,
        showDimensions: state.showDimensions,
        underlay: state.underlay,
        historyBase: state.historyBase,
        historyEntries: state.historyEntries,
      }),
      merge: (persistedRaw, current) => {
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
          gridSize: current.gridSize,
          showDimensions: typeof persisted.showDimensions === 'boolean'
            ? persisted.showDimensions
            : current.showDimensions,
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
      },
    }
  )
);
