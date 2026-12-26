import { describe, expect, it } from 'vitest';
import type { ArchitecturalOpening, FurnitureItem, Room } from '../../types/domain';
import {
  buildRoomWallSegments,
  clampOpeningToHost,
  findNearestWallAnchor,
  normalizeOpening,
  resolveOpeningTransform,
} from '../architecture';

const room1: Room = { id: 'room-1', name: 'Living', x: 0, y: 0, width: 500, depth: 400, height: 270 };
const room2: Room = { id: 'room-2', name: 'Kitchen', x: 500, y: 0, width: 300, depth: 400, height: 270 };

describe('architecture & wall opening geometry', () => {
  it('normalizes legacy and out-of-range opening parameters safely', () => {
    const norm = normalizeOpening(
      {
        kind: 'door',
        hostType: 'room',
        roomId: 'room-1',
        wall: 'top',
        width: 10, // below min 35 -> clamped to 35
        height: 900, // above max 500 -> clamped to 500
        openAngle: 150, // clamped to 110
        hinge: 'right',
      },
      'op-fallback'
    );
    expect(norm).not.toBeNull();
    expect(norm?.id).toBe('op-fallback');
    expect(norm?.width).toBe(35);
    expect(norm?.height).toBe(500);
    expect(norm?.openAngle).toBe(110);
    expect(norm?.hinge).toBe('right');
  });

  it('clamps opening widths and offsets to host room walls and partition walls', () => {
    const door = normalizeOpening({
      id: 'd1',
      kind: 'door',
      hostType: 'room',
      roomId: 'room-1',
      wall: 'top',
      offset: 10, // too close to corner for width 90
      width: 90,
      height: 210,
    })!;
    const clamped = clampOpeningToHost(door, [room1], []);
    expect(clamped?.offset).toBe(47); // 90/2 + 2

    const partition: FurnitureItem = {
      id: 99,
      name: 'Wall Divider',
      type: 'partition',
      isPartition: true,
      width: 200,
      depth: 12,
      height: 250,
      color: '#cbd5e1',
      x: 150,
      y: 200,
      rotation: { x: 0, y: 0, z: 0 },
      price: 200,
    };
    const partDoor = normalizeOpening({
      id: 'd2',
      kind: 'door',
      hostType: 'partition',
      partitionId: 99,
      offset: 100,
      width: 90,
      height: 210,
    })!;
    const tr = resolveOpeningTransform(partDoor, [room1], [partition]);
    expect(tr?.hostType).toBe('partition');
    expect(tr?.centerX).toBeCloseTo(250, 4);
    expect(tr?.centerY).toBeCloseTo(206, 4);
  });

  it('finds nearest wall anchor and deduplicates shared dividing wall segments', () => {
    const anchor = findNearestWallAnchor(250, 8, [room1], [], 90);
    expect(anchor?.hostType).toBe('room');
    expect(anchor?.wall).toBe('top');
    expect(anchor?.offset).toBe(250);

    const doorOnTop: ArchitecturalOpening = normalizeOpening({
      id: 'd-top',
      kind: 'door',
      hostType: 'room',
      roomId: 'room-1',
      wall: 'top',
      offset: 200,
      width: 90,
    })!;
    const doorOnShared: ArchitecturalOpening = normalizeOpening({
      id: 'd-shared',
      kind: 'door',
      hostType: 'room',
      roomId: 'room-1',
      wall: 'right',
      offset: 200,
      width: 90,
    })!;
    const segments = buildRoomWallSegments([room1, room2], [doorOnTop, doorOnShared], []);
    // Shared wall between room-1 (right at x=500) and room-2 (left at x=500) emits once when hosting an opening
    const shared = segments.filter((s) => s.isShared);
    expect(shared).toHaveLength(1);
    expect(shared[0].openings).toHaveLength(1);
    const topWall = segments.find((s) => s.room.id === 'room-1' && s.wall === 'top');
    expect(topWall?.openings).toHaveLength(1);
  });
});
