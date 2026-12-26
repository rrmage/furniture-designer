import type {
  DocSnapshot,
  FurnitureItem,
  HistoryEntry,
  Measurement,
  Room,
} from '../types/domain';
import { normalizeRotation } from '../utils/rotation';
import {
  clampItemToRooms,
  isItemInsideRooms,
  roomsFromLegacy,
} from '../utils/rooms';
import {
  createDocSnapshot,
  normalizeItem,
  normalizeMeasurementData,
} from '../utils/document';
import {
  HISTORY_ACTIONS,
  HISTORY_STATUS,
  type NewHistoryEntryInput,
  appendHistoryEntry,
  replayHistory,
} from '../utils/history';
import type { StoreState } from './types';

let lastId = 0;
export const generateId = (): number => {
  const now = Date.now();
  lastId = now > lastId ? now : lastId + 1;
  return lastId;
};

export interface ActiveMoveTransaction {
  before: Map<string | number, { x: number; y: number }>;
}

export interface ActiveOpeningMoveTransaction {
  before: {
    hostType: 'room' | 'partition';
    roomId: string | null;
    wall: 'top' | 'bottom' | 'left' | 'right' | null;
    partitionId: string | number | null;
    offset: number;
  };
}

let activeMove: ActiveMoveTransaction | null = null;
let activeOpeningMove: ActiveOpeningMoveTransaction | null = null;

export const getActiveMove = (): ActiveMoveTransaction | null => activeMove;
export const setActiveMove = (tx: ActiveMoveTransaction | null): void => {
  activeMove = tx;
};

export const getActiveOpeningMove = (): ActiveOpeningMoveTransaction | null => activeOpeningMove;
export const setActiveOpeningMove = (tx: ActiveOpeningMoveTransaction | null): void => {
  activeOpeningMove = tx;
};

export const INITIAL_DOC: DocSnapshot = {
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

export const normalizeMeasurements = (list: unknown, furniture: FurnitureItem[]): Measurement[] => {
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

export const resolveActiveRoomId = (
  rooms: Room[],
  preferred: string | null | undefined
): string | null => {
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

export const clampTranslation = (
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

export const toHistoryFields = (
  updates: Record<string, unknown> | null | undefined
): Record<string, unknown> => {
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

export const describeItemUpdate = (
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

export const buildHistoryEntry = (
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

export interface SelectionExtras {
  selectedId?: string | number | null;
  selectedIds?: Array<string | number>;
  selectedOpeningId?: string | number | null;
  activeRoomId?: string | null;
}

export const selectionForDoc = (state: StoreState, doc: DocSnapshot, extras: SelectionExtras = {}) => {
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

export const commitDocEdit = (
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

export const applyReplayResult = (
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

export const addItemToState = (
  state: StoreState,
  item: Partial<FurnitureItem>
): Partial<StoreState> => {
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

export const countLaterSkipped = (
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
