import { describe, expect, it } from 'vitest';
import type { FurnitureItem, Room } from '../../types/domain';
import {
  clampItemToRooms,
  findRoomPlacement,
  getRoomChangeImpact,
  getRoomsBounds,
  getTotalFloorArea,
  isItemInsideRooms,
  normalizeRoomDimensions,
  normalizeRooms,
  placeNewRoom,
  planRoomResize,
} from '../rooms';

const makeItem = (id: number, overrides: Partial<FurnitureItem> = {}): FurnitureItem => ({
  id,
  name: `Item ${id}`,
  type: 'table',
  width: 100,
  depth: 80,
  height: 75,
  color: '#ffffff',
  x: 0,
  y: 0,
  rotation: { x: 0, y: 0, z: 0 },
  price: 100,
  ...overrides,
});

describe('room geometry and layout utilities', () => {
  it('clamps room dimensions to limits and computes multi-room bounds & area', () => {
    expect(normalizeRoomDimensions({ width: 10, height: 2000, height3D: 900 })).toEqual({
      roomWidth: 40,
      roomHeight: 1500,
      roomHeight3D: 600,
    });

    const rooms: Room[] = [
      { id: 'r1', name: 'Room 1', x: 0, y: 0, width: 500, depth: 400, height: 270 },
      { id: 'r2', name: 'Room 2', x: 500, y: 0, width: 300, depth: 400, height: 290 },
    ];
    expect(getTotalFloorArea(rooms)).toBeCloseTo(32, 6);
    expect(getRoomsBounds(rooms)).toEqual({
      minX: 0,
      minY: 0,
      maxX: 800,
      maxY: 400,
      width: 800,
      depth: 400,
      height: 290,
      centerX: 400,
      centerY: 200,
    });
  });

  it('pushes overlapping rooms apart and resolves duplicate IDs during normalization', () => {
    const normalized = normalizeRooms([
      { id: 'r1', x: 0, y: 0, width: 400, depth: 400, height: 270 },
      { id: 'r1', x: 100, y: 0, width: 400, depth: 400, height: 270 },
    ]);
    expect(normalized).toHaveLength(2);
    expect(normalized[0].id).not.toBe(normalized[1].id);
    // Second room must no longer overlap first room
    expect(normalized[1].x >= normalized[0].x + normalized[0].width || normalized[1].y >= normalized[0].y + normalized[0].depth).toBe(true);
  });

  it('checks item containment and clamps escaping items back inside room bounds', () => {
    const rooms: Room[] = [
      { id: 'r1', name: 'Room 1', x: 0, y: 0, width: 400, depth: 300, height: 270 },
    ];
    const inside = makeItem(1, { x: 50, y: 50, width: 100, depth: 80 });
    const outside = makeItem(2, { x: 350, y: 260, width: 100, depth: 80 });

    expect(isItemInsideRooms(inside, rooms)).toBe(true);
    expect(isItemInsideRooms(outside, rooms)).toBe(false);

    const clamped = clampItemToRooms(outside, rooms);
    expect(clamped.x).toBe(300);
    expect(clamped.y).toBe(220);
    expect(isItemInsideRooms(clamped, rooms)).toBe(true);
  });

  it('finds non-overlapping placement inside a populated room', () => {
    const room: Room = { id: 'r1', name: 'Room 1', x: 0, y: 0, width: 400, depth: 400, height: 270 };
    const centerBlocker = makeItem(1, { x: 125, y: 125, width: 150, depth: 150 });
    const spot = findRoomPlacement(room, { width: 80, depth: 80, type: 'chair' }, [centerBlocker]);
    const placed = makeItem(2, { x: spot.x, y: spot.y, width: 80, depth: 80, type: 'chair' });
    expect(isItemInsideRooms(placed, [room])).toBe(true);
    // Must not overlap center blocker
    const overlapsCenter =
      placed.x < centerBlocker.x + centerBlocker.width &&
      placed.x + placed.width > centerBlocker.x &&
      placed.y < centerBlocker.y + centerBlocker.depth &&
      placed.y + placed.depth > centerBlocker.y;
    expect(overlapsCenter).toBe(false);
  });

  it('places new adjacent rooms and estimates room resize impact', () => {
    const r1: Room = { id: 'r1', name: 'Room 1', x: 0, y: 0, width: 500, depth: 400, height: 270 };
    const r2: Room = { id: 'r2', name: 'Room 2', x: 500, y: 0, width: 300, depth: 400, height: 270 };
    expect(placeNewRoom([r1], { width: 300, depth: 300 }, 'right')).toEqual({ x: 500, y: 0 });
    expect(placeNewRoom([r1], { width: 300, depth: 300 }, 'left')).toEqual({ x: -300, y: 0 });
    expect(placeNewRoom([r1], { width: 300, depth: 300 }, 'above')).toEqual({ x: 0, y: -300 });
    expect(placeNewRoom([r1], { width: 300, depth: 300 }, 'below')).toEqual({ x: 0, y: 400 });

    const bigSofa = makeItem(1, { x: 200, y: 150, width: 250, depth: 90 });
    const impact = getRoomChangeImpact([bigSofa], [r1, r2], 'r1', 200, 300);
    expect(impact.moved).toBe(1);
    expect(impact.tooLarge).toBe(1);

    const expanded = planRoomResize([r1, r2], 'r1', { width: 650, height: 400 });
    expect(expanded.shifts.has('r2')).toBe(true);
    expect(expanded.rooms.find((r) => r.id === 'r2')?.x).toBe(650);
  });
});
