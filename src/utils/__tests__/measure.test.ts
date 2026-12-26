import { describe, expect, it } from 'vitest';
import type { FurnitureItem, Room } from '../../types/domain';
import {
  applyAngleLock,
  clampPointToRooms,
  distanceBetween,
  formatDistance,
  getMeasurementResult,
  measureItems,
  snapPoint,
} from '../measure';

const room: Room = {
  id: 'room-1',
  name: 'Living Room',
  x: 0,
  y: 0,
  width: 500,
  depth: 400,
  height: 270,
};

const makeItem = (id: number, overrides: Partial<FurnitureItem> = {}): FurnitureItem => ({
  id,
  name: `Item ${id}`,
  type: 'table',
  width: 100,
  depth: 60,
  height: 75,
  color: '#ffffff',
  x: 0,
  y: 0,
  rotation: { x: 0, y: 0, z: 0 },
  price: 100,
  ...overrides,
});

describe('measurement utilities', () => {
  it('formats distances and computes Euclidean distance', () => {
    expect(distanceBetween({ x: 0, y: 0 }, { x: 30, y: 40 })).toBe(50);
    expect(formatDistance(125)).toBe('125 cm');
    expect(formatDistance(125.44)).toBe('125.4 cm');
  });

  it('clamps points onto multi-room bounds', () => {
    const secondRoom: Room = { id: 'room-2', name: 'Study', x: 500, y: 0, width: 300, depth: 300, height: 270 };
    expect(clampPointToRooms(250, 200, [room, secondRoom])).toEqual({ x: 250, y: 200 });
    expect(clampPointToRooms(650, 350, [room, secondRoom])).toEqual({ x: 650, y: 300 });
    expect(clampPointToRooms(-25, 120, [room, secondRoom])).toEqual({ x: 0, y: 120 });
  });

  it('snaps ruler endpoints to room corners and furniture anchors within radius', () => {
    const table = makeItem(1, { name: 'Desk', x: 200, y: 150, width: 120, depth: 60 });
    const cornerSnap = snapPoint(4, 5, [table], [room], 12);
    expect(cornerSnap).toEqual({ x: 0, y: 0, snapped: true, label: 'Room corner' });

    // Center of Desk is (260, 180)
    const itemCenterSnap = snapPoint(263, 178, [table], [room], 12);
    expect(itemCenterSnap).toEqual({ x: 260, y: 180, snapped: true, label: 'Desk' });

    const freePoint = snapPoint(100.4, 100.2, [table], [room], 12);
    expect(freePoint).toEqual({ x: 100, y: 100, snapped: false, label: null });
  });

  it('locks angles to 45-degree increments', () => {
    const locked = applyAngleLock({ x: 0, y: 0 }, { x: 100, y: 12 }, 45);
    expect(locked.y).toBeCloseTo(0, 5);
    expect(locked.x).toBeCloseTo(Math.hypot(100, 12), 5);
  });

  it('computes closest edge gap and overlap between items', () => {
    const a = makeItem(1, { x: 50, y: 50, width: 100, depth: 80 });
    const b = makeItem(2, { x: 225, y: 60, width: 80, depth: 60 });
    const gap = measureItems(a, b);
    expect(gap.overlap).toBe(false);
    expect(gap.distance).toBeCloseTo(75, 5);

    const overlapping = makeItem(3, { x: 120, y: 70, width: 80, depth: 60 });
    const hit = measureItems(a, overlapping);
    expect(hit.overlap).toBe(true);
    expect(hit.distance).toBe(0);

    const resolved = getMeasurementResult({ type: 'furniture', itemA: 1, itemB: 2 }, [a, b]);
    expect(resolved?.type).toBe('furniture');
    expect(resolved?.distance).toBeCloseTo(75, 5);
  });
});
