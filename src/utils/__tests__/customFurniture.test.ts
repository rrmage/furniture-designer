import { describe, expect, it } from 'vitest';
import type { CustomFurnitureJoint, CustomFurniturePart } from '../../types/domain';
import {
  STARTER_TEMPLATES,
  autoDetectJoints,
  computeCustomBuildSummary,
  computeJointAnchorPoints,
  computeSpecBounds,
  createBlueprintFromSpec,
  normalizeCustomBuildParts,
} from '../customFurniture';

describe('custom furniture joinery and BOM calculations', () => {
  it('computes assembly bounds and normalizes parts to sit centered at Y=0', () => {
    const parts: CustomFurniturePart[] = [
      { id: 'p1', name: 'Board', kind: 'panel', shape: 'box', x: 30, y: 12, z: -10, width: 80, height: 2, depth: 40, materialId: 'oak', color: '#c49a6c' },
      { id: 'p2', name: 'Top', kind: 'panel', shape: 'box', x: 30, y: 92, z: -10, width: 80, height: 2, depth: 40, materialId: 'oak', color: '#c49a6c' },
    ];
    const bounds = computeSpecBounds(parts);
    expect(bounds.width).toBe(80);
    expect(bounds.depth).toBe(40);
    expect(bounds.height).toBe(82);

    const normalized = normalizeCustomBuildParts(parts);
    expect(normalized[0].x).toBe(0);
    expect(normalized[0].y).toBe(0);
    expect(normalized[0].z).toBe(0);
    expect(normalized[1].y).toBe(80);
  });

  it('auto-detects touching joints with appropriate fasteners and preserves existing joints', () => {
    const sideL: CustomFurniturePart = {
      id: 'sideL', name: 'Left Side', kind: 'panel', shape: 'box',
      x: -39, y: 0, z: 0, width: 2, height: 100, depth: 30,
      materialId: 'oak', color: '#c49a6c',
    };
    const shelf: CustomFurniturePart = {
      id: 'shelf1', name: 'Shelf', kind: 'shelf', shape: 'box',
      x: 0, y: 50, z: 0, width: 76, height: 2, depth: 30,
      materialId: 'white-ldsp', color: '#f1f3f5',
    };
    const farLeg: CustomFurniturePart = {
      id: 'leg1', name: 'Isolated Leg', kind: 'leg', shape: 'box',
      x: 200, y: 0, z: 200, width: 4, height: 50, depth: 4,
      materialId: 'steel', color: '#9aa4b2',
    };

    const detected = autoDetectJoints([sideL, shelf, farLeg]);
    expect(detected).toHaveLength(1);
    expect(detected[0].fastener).toBe('shelf-pin');

    const customized: CustomFurnitureJoint = { ...detected[0], fastener: 'minifix', quantity: 4 };
    const preserved = autoDetectJoints([sideL, shelf, farLeg], [customized]);
    expect(preserved).toHaveLength(1);
    expect(preserved[0].fastener).toBe('minifix');
    expect(preserved[0].quantity).toBe(4);
  });

  it('distributes joint anchor points along the longest contact seam', () => {
    const sideL: CustomFurniturePart = {
      id: 'a', name: 'Side', kind: 'panel', shape: 'box',
      x: -39, y: 0, z: 0, width: 2, height: 100, depth: 40,
      materialId: 'oak', color: '#c49a6c',
    };
    const top: CustomFurniturePart = {
      id: 'b', name: 'Top', kind: 'panel', shape: 'box',
      x: 0, y: 98, z: 0, width: 76, height: 2, depth: 40,
      materialId: 'oak', color: '#c49a6c',
    };
    const anchors = computeJointAnchorPoints(sideL, top, 3);
    expect(anchors).toHaveLength(3);
    // Longest overlapping axis along seam is Z (40 cm)
    expect(anchors[0][2]).toBeLessThan(anchors[1][2]);
    expect(anchors[1][2]).toBeLessThan(anchors[2][2]);
  });

  it('computes accurate BOM costs and creates reusable blueprints from starter templates', () => {
    const starter = STARTER_TEMPLATES[0].build();
    const summary = computeCustomBuildSummary(starter.spec);
    expect(summary.partCount).toBeGreaterThan(4);
    expect(summary.totalFastenerCount).toBeGreaterThan(0);
    expect(summary.totalCost).toBeCloseTo(summary.materialsCost + summary.fastenersCost, 2);

    const bp = createBlueprintFromSpec('My Shelf', starter.spec, 'bp-test');
    expect(bp.id).toBe('bp-test');
    expect(bp.name).toBe('My Shelf');
    expect(bp.price).toBeCloseTo(summary.totalCost, 2);
  });
});
