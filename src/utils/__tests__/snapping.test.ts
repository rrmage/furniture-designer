import { describe, expect, it } from 'vitest';
import type { FurnitureItem, Room } from '../../types/domain';
import { computeSmartSnap } from '../snapping';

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
  type: 'sofa',
  width: 100,
  depth: 80,
  height: 80,
  color: '#64748b',
  x: 200,
  y: 200,
  rotation: { x: 0, y: 0, z: 0 },
  price: 200,
  ...overrides,
});

describe('smart magnetic snapping', () => {
  it('snaps dragged item edges flush against room walls', () => {
    const sofa = makeItem(1, { width: 180, depth: 90 });
    const res = computeSmartSnap({
      item: sofa,
      rawX: 7,
      rawY: 6,
      rooms: [room],
      furniture: [sofa],
      gridSize: 10,
      snapToGrid: true,
      smartSnap: true,
    });

    expect(res.x).toBe(0);
    expect(res.y).toBe(0);
    expect(res.snappedX).toBe(true);
    expect(res.snappedY).toBe(true);
    expect(res.guides.some((g) => g.axis === 'x' && g.kind === 'wall')).toBe(true);
    expect(res.guides.some((g) => g.axis === 'y' && g.kind === 'wall')).toBe(true);
  });

  it('snaps flush and aligned to neighbouring furniture items', () => {
    const anchor = makeItem(1, { x: 100, y: 100, width: 100, depth: 80 });
    const moving = makeItem(2, { x: 200, y: 100, width: 80, depth: 60 });

    // Place moving 5 cm right of anchor (205) and 4 cm off top alignment (104)
    const res = computeSmartSnap({
      item: moving,
      rawX: 205,
      rawY: 104,
      rooms: [room],
      furniture: [anchor, moving],
      gridSize: 10,
      snapToGrid: true,
      smartSnap: true,
    });

    expect(res.x).toBe(200);
    expect(res.y).toBe(100);
    expect(res.guides.find((g) => g.axis === 'x')?.kind).toBe('flush');
    expect(res.guides.find((g) => g.axis === 'y')?.kind).toBe('edge');
  });

  it('falls back to grid snapping on axes without magnetic targets and respects bypassSnap', () => {
    const moving = makeItem(1, { width: 100, depth: 80 });
    const gridFallback = computeSmartSnap({
      item: moving,
      rawX: 123,
      rawY: 178,
      rooms: [room],
      furniture: [moving],
      gridSize: 10,
      snapToGrid: true,
      smartSnap: true,
    });
    expect(gridFallback.x).toBe(120);
    expect(gridFallback.y).toBe(180);
    expect(gridFallback.snappedX).toBe(false);
    expect(gridFallback.snappedY).toBe(false);

    const bypassed = computeSmartSnap({
      item: moving,
      rawX: 7,
      rawY: 123,
      rooms: [room],
      furniture: [moving],
      gridSize: 10,
      snapToGrid: true,
      smartSnap: true,
      bypassSnap: true,
    });
    expect(bypassed).toEqual({ x: 7, y: 123, snappedX: false, snappedY: false, guides: [] });
  });
});
