import type { ArchitecturalOpening, DocSnapshot } from '../../types/domain';
import { getActiveRoom } from '../../utils/rooms';
import { createDocSnapshot } from '../../utils/document';
import {
  clampOpeningToHost,
  findNearestWallAnchor,
  getHostWallGeometry,
  normalizeOpening,
} from '../../utils/architecture';
import { HISTORY_ACTIONS, appendHistoryEntry } from '../../utils/history';
import {
  buildHistoryEntry,
  commitDocEdit,
  generateId,
  getActiveOpeningMove,
  setActiveOpeningMove,
} from '../storeHelpers';
import type { StoreSliceCreator, StoreState } from '../types';

export type OpeningsSlice = Pick<
  StoreState,
  | 'openings'
  | 'selectedOpeningId'
  | 'draggingOpeningId'
  | 'selectOpening'
  | 'getSelectedOpening'
  | 'addOpening'
  | 'addOpeningToActiveRoom'
  | 'updateOpening'
  | 'beginOpeningMove'
  | 'endOpeningMove'
  | 'moveOpening'
  | 'removeOpening'
>;

export const createOpeningsSlice: StoreSliceCreator<OpeningsSlice> = (set, get) => ({
  openings: [],
  selectedOpeningId: null,
  draggingOpeningId: null,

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
    if (getActiveOpeningMove()) get().endOpeningMove();
    const state = get();
    const op = state.openings.find((o) => o.id === id);
    if (!op) return;
    setActiveOpeningMove({
      before: {
        hostType: op.hostType,
        roomId: op.roomId,
        wall: op.wall,
        partitionId: op.partitionId,
        offset: op.offset,
      },
    });
    set({ interactionActive: true, draggingOpeningId: id });
  },

  endOpeningMove: () => {
    const state = get();
    const tx = getActiveOpeningMove();
    setActiveOpeningMove(null);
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
    if (getActiveOpeningMove()) return nextDoc;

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
});
