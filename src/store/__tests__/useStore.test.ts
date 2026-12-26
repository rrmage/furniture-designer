import { beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../useStore';

function resetStoreToFreshRoom() {
  const initialRooms = [
    {
      id: 'room-base',
      name: 'Living Room',
      x: 0,
      y: 0,
      width: 500,
      depth: 400,
      height: 270,
    },
  ];
  const baseDoc = {
    rooms: initialRooms,
    furniture: [],
    openings: [],
    measurements: [],
  };
  useStore.setState({
    rooms: initialRooms,
    activeRoomId: 'room-base',
    furniture: [],
    openings: [],
    measurements: [],
    selectedId: null,
    selectedIds: [],
    selectedOpeningId: null,
    draggingOpeningId: null,
    interactionActive: false,
    draggingIds: [],
    historyBase: baseDoc,
    historyEntries: [],
  });
}

describe('useStore slices & history integration', () => {
  beforeEach(() => {
    resetStoreToFreshRoom();
  });

  it('adds, updates, moves, and undoes/redoes furniture actions cleanly', () => {
    const store = useStore.getState();
    store.addFurniture({ name: 'Sofa', type: 'sofa', x: 50, y: 60, width: 200, depth: 90, height: 80, price: 450 });
    let state = useStore.getState();
    expect(state.furniture).toHaveLength(1);
    const id = state.furniture[0].id;
    expect(state.getTotalPrice()).toBe(450);

    // Drag move transaction creates a single history step
    state.beginMove(id);
    expect(useStore.getState().interactionActive).toBe(true);
    useStore.getState().moveFurniture(id, 120, 140);
    useStore.getState().moveFurniture(id, 150, 160);
    useStore.getState().endMove();

    state = useStore.getState();
    expect(state.interactionActive).toBe(false);
    expect(state.furniture[0].x).toBe(150);
    expect(state.furniture[0].y).toBe(160);
    expect(state.historyEntries).toHaveLength(2);

    // Undo move restores original spot
    state.undo();
    state = useStore.getState();
    expect(state.furniture[0].x).toBe(50);
    expect(state.furniture[0].y).toBe(60);

    // Redo move restores target spot
    state.redo();
    state = useStore.getState();
    expect(state.furniture[0].x).toBe(150);
    expect(state.furniture[0].y).toBe(160);
  });

  it('groups and ungroups selected items and preserves group drag behavior', () => {
    useStore.getState().addFurniture({ name: 'Table', type: 'table', x: 100, y: 100, width: 120, depth: 80, height: 75 });
    useStore.getState().addFurniture({ name: 'Chair', type: 'chair', x: 240, y: 110, width: 45, depth: 45, height: 85 });

    let state = useStore.getState();
    expect(state.furniture).toHaveLength(2);
    const [table, chair] = state.furniture;

    state.selectFurniture(table.id);
    useStore.getState().toggleSelectFurniture(chair.id);
    useStore.getState().groupSelected();

    state = useStore.getState();
    expect(state.furniture[0].groupId).toBeDefined();
    expect(state.furniture[0].groupId).toBe(state.furniture[1].groupId);

    // Moving one member translates the whole group
    state.beginMove(table.id);
    useStore.getState().moveFurniture(table.id, 130, 140);
    useStore.getState().endMove();

    state = useStore.getState();
    expect(state.furniture[0].x).toBe(130);
    expect(state.furniture[1].x).toBe(270);

    state.ungroupSelected(table.id);
    state = useStore.getState();
    expect(state.furniture[0].groupId).toBeUndefined();
    expect(state.furniture[1].groupId).toBeUndefined();
  });

  it('manages rooms, openings, selective history revert, and JSON round-trip', () => {
    useStore.getState().addRoom('right', { width: 320, depth: 300, height: 270, name: 'Bedroom' });
    let state = useStore.getState();
    expect(state.rooms).toHaveLength(2);
    expect(state.activeRoomId).toBe(state.rooms[1].id);

    state.addOpeningToActiveRoom({ kind: 'door', name: 'Door', width: 90, height: 210, price: 200 });
    state = useStore.getState();
    expect(state.openings).toHaveLength(1);
    expect(state.getTotalPrice()).toBe(200);

    // Revert the room addition cleanly (and check JSON export/import round-trip)
    const exported = state.exportToJSON();
    const roomAddEntryId = state.historyEntries[0].id;
    const revertResult = state.revertHistoryEntry(roomAddEntryId);
    expect(revertResult.ok).toBe(true);
    expect(useStore.getState().rooms).toHaveLength(1);

    useStore.getState().importFromJSON(exported);
    state = useStore.getState();
    expect(state.rooms).toHaveLength(2);
    expect(state.openings).toHaveLength(1);
  });
});
