import { describe, expect, it } from 'vitest';
import type { FurnitureItem } from '../../types/domain';
import {
  clipConvexPolygons,
  findDragCollisions,
  getItemOverlapArea,
  isCollisionCandidate,
  polygonArea,
} from '../collisions';

const makeItem = (id: number, overrides: Partial<FurnitureItem> = {}): FurnitureItem => ({
  id,
  name: `Item ${id}`,
  type: 'sofa',
  width: 100,
  depth: 80,
  height: 80,
  color: '#64748b',
  x: 0,
  y: 0,
  rotation: { x: 0, y: 0, z: 0 },
  price: 100,
  ...overrides,
});

describe('collision utilities', () => {
  it('excludes floor rugs and planes from blocking collisions', () => {
    expect(isCollisionCandidate({ type: 'sofa' })).toBe(true);
    expect(isCollisionCandidate({ type: 'rug' })).toBe(false);
    expect(isCollisionCandidate({ type: 'plane' })).toBe(false);
    expect(isCollisionCandidate(null)).toBe(false);
  });

  it('computes polygon areas and convex intersection clipping', () => {
    const sqA = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ];
    const sqB = [
      { x: 50, y: 50 },
      { x: 150, y: 50 },
      { x: 150, y: 150 },
      { x: 50, y: 150 },
    ];
    expect(polygonArea(sqA)).toBeCloseTo(10000, 6);
    const intersection = clipConvexPolygons(sqA, sqB);
    expect(polygonArea(intersection)).toBeCloseTo(2500, 6);
  });

  it('measures overlap area accurately for rotated items', () => {
    const a = makeItem(1, { x: 0, y: 0, width: 100, depth: 100 });
    const disjoint = makeItem(2, { x: 120, y: 0, width: 100, depth: 100 });
    const partial = makeItem(3, { x: 80, y: 0, width: 100, depth: 100 });
    const rotatedTouch = makeItem(4, {
      x: 110,
      y: 0,
      width: 120,
      depth: 120,
      rotation: { x: 0, y: 45, z: 0 },
    });

    expect(getItemOverlapArea(a, disjoint)).toBe(0);
    expect(getItemOverlapArea(a, partial)).toBeCloseTo(2000, 4);
    expect(getItemOverlapArea(a, rotatedTouch)).toBeGreaterThan(100);
  });

  it('finds drag collisions sorted by largest overlap and ignores rugs', () => {
    const moving = makeItem(1, { name: 'Sofa', x: 50, y: 50, width: 100, depth: 100 });
    const smallHit = makeItem(2, { name: 'Side Table', x: 130, y: 50, width: 50, depth: 50 }); // 20*50 = 1000
    const largeHit = makeItem(3, { name: 'Coffee Table', x: 60, y: 60, width: 80, depth: 80 }); // 6400
    const rug = makeItem(4, { name: 'Wool Rug', type: 'rug', x: 0, y: 0, width: 300, depth: 300 });
    const far = makeItem(5, { name: 'Chair', x: 400, y: 400, width: 60, depth: 60 });

    const res = findDragCollisions([moving, smallHit, largeHit, rug, far], [1]);
    expect(res.pairs).toHaveLength(2);
    expect(res.pairs[0].otherName).toBe('Coffee Table');
    expect(res.pairs[1].otherName).toBe('Side Table');
    expect(res.names).toEqual(['Coffee Table', 'Side Table']);
    expect(res.collidingIds.has(1)).toBe(true);
    expect(res.collidingIds.has(4)).toBe(false);
    expect(res.totalArea).toBeCloseTo(7400, 3);
  });
});
