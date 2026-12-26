import { describe, expect, it } from 'vitest';
import { getFootprint, normalizeRotation, rotationToRadians } from '../rotation';

describe('rotation utilities', () => {
  it('normalizes scalar, partial object, and nullish rotations', () => {
    expect(normalizeRotation(null)).toEqual({ x: 0, y: 0, z: 0 });
    expect(normalizeRotation(undefined)).toEqual({ x: 0, y: 0, z: 0 });
    expect(normalizeRotation(90)).toEqual({ x: 0, y: 90, z: 0 });
    expect(normalizeRotation({ x: 15, y: 45, z: -30 })).toEqual({ x: 15, y: 45, z: -30 });
  });

  it('converts degrees to radians cleanly', () => {
    const rad = rotationToRadians({ x: 90, y: 180, z: 0 });
    expect(rad.x).toBeCloseTo(Math.PI / 2, 6);
    expect(rad.y).toBeCloseTo(Math.PI, 6);
    expect(rad.z).toBe(0);
  });

  it('computes rotated AABB footprint around item center', () => {
    const base = getFootprint({ x: 100, y: 50, width: 200, depth: 80, rotation: { x: 0, y: 0, z: 0 } });
    expect(base).toEqual({
      minX: 100,
      maxX: 300,
      minY: 50,
      maxY: 130,
      width: 200,
      depth: 80,
    });

    const rot90 = getFootprint({ x: 100, y: 50, width: 200, depth: 80, rotation: 90 });
    expect(rot90.width).toBeCloseTo(80, 6);
    expect(rot90.depth).toBeCloseTo(200, 6);
    expect((rot90.minX + rot90.maxX) / 2).toBeCloseTo(200, 6);
    expect((rot90.minY + rot90.maxY) / 2).toBeCloseTo(90, 6);

    const rot45 = getFootprint({ x: 0, y: 0, width: 100, depth: 100, rotation: 45 });
    expect(rot45.width).toBeCloseTo(100 * Math.SQRT2, 5);
    expect(rot45.depth).toBeCloseTo(100 * Math.SQRT2, 5);
  });
});
