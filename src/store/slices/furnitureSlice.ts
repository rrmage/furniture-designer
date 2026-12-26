import type { DocSnapshot, UnderlayTool } from '../../types/domain';
import { normalizeRotation } from '../../utils/rotation';
import { clampItemToRooms, findRoomPlacement, getActiveRoom } from '../../utils/rooms';
import { formatDistance } from '../../utils/measure';
import { createDocSnapshot, normalizeMeasurementData } from '../../utils/document';
import { clampOpeningsToHosts } from '../../utils/architecture';
import { HISTORY_ACTIONS, appendHistoryEntry } from '../../utils/history';
import {
  addItemToState,
  buildHistoryEntry,
  clampTranslation,
  commitDocEdit,
  describeItemUpdate,
  generateId,
  getActiveMove,
  setActiveMove,
  toHistoryFields,
} from '../storeHelpers';
import type { StoreSliceCreator, StoreState } from '../types';

export type FurnitureSlice = Pick<
  StoreState,
  | 'furniture'
  | 'selectedId'
  | 'selectedIds'
  | 'measurements'
  | 'interactionActive'
  | 'draggingIds'
  | 'editMode'
  | 'measureMode'
  | 'setEditMode'
  | 'setMeasureMode'
  | 'addFurniture'
  | 'addFurnitureToActiveRoom'
  | 'updateFurniture'
  | 'updateFurniturePrice'
  | 'beginMove'
  | 'endMove'
  | 'moveFurniture'
  | 'removeFurniture'
  | 'clearFurniture'
  | 'addMeasurement'
  | 'removeMeasurement'
  | 'clearMeasurements'
  | 'selectFurniture'
  | 'toggleSelectFurniture'
  | 'clearSelection'
  | 'getTotalPrice'
  | 'rotateFurniture'
  | 'groupSelected'
  | 'ungroupSelected'
  | 'getSelectedFurniture'
>;

export const createFurnitureSlice: StoreSliceCreator<FurnitureSlice> = (set, get) => ({
  furniture: [],
  selectedId: null,
  selectedIds: [],
  measurements: [],
  interactionActive: false,
  draggingIds: [],
  editMode: false,
  measureMode: false,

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
      nextObj.rotation = normalizeRotation(nextObj.rotation as typeof previous.rotation);
    }
    let next = nextObj as unknown as typeof previous;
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
    if (getActiveMove()) get().endMove();
    const state = get();
    const item = state.furniture.find((i) => i.id === itemId);
    if (!item) return;

    const moving = item.groupId != null
      ? state.furniture.filter((i) => i.groupId === item.groupId)
      : [item];
    setActiveMove({
      before: new Map(moving.map((i) => [i.id, { x: i.x, y: i.y }])),
    });
    set({ interactionActive: true, draggingIds: moving.map((i) => i.id) });
  },

  endMove: () => {
    const state = get();
    const transaction = getActiveMove();
    setActiveMove(null);

    if (!transaction) {
      if (state.interactionActive || state.draggingIds.length > 0 || state.activeSnapGuides.length > 0) {
        set({ interactionActive: false, draggingIds: [], activeSnapGuides: [] });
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
      set({ interactionActive: false, draggingIds: [], activeSnapGuides: [] });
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
      activeSnapGuides: [],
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

    if (getActiveMove()) return nextDoc;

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

  getSelectedFurniture: () => {
    const state = get();
    return state.furniture.find((item) => item.id === state.selectedId);
  },
});
