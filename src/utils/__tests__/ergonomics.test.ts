import { describe, expect, it } from 'vitest';
import type { ArchitecturalOpening, FurnitureItem, Room } from '../../types/domain';
import { analyzeErgonomics } from '../ergonomics';

const room: Room = {
  id: 'room-1',
  name: 'Bedroom',
  x: 0,
  y: 0,
  width: 500,
  depth: 400,
  height: 270,
};

const makeDoor = (overrides: Partial<ArchitecturalOpening> = {}): ArchitecturalOpening => ({
  id: 'op-1',
  kind: 'door',
  name: 'Entry Door',
  hostType: 'room',
  roomId: 'room-1',
  wall: 'top',
  partitionId: null,
  offset: 120,
  width: 90,
  height: 210,
  sillHeight: 0,
  hinge: 'left',
  swing: 'in',
  openAngle: 90,
  archTop: false,
  frameColor: '#f4f1ea',
  leafColor: '#d4b896',
  price: 240,
  ...overrides,
});

const makeItem = (id: number, overrides: Partial<FurnitureItem> = {}): FurnitureItem => ({
  id,
  name: `Item ${id}`,
  type: 'table',
  width: 80,
  depth: 60,
  height: 75,
  color: '#64748b',
  x: 300,
  y: 250,
  rotation: { x: 0, y: 0, z: 0 },
  price: 150,
  ...overrides,
});

describe('ergonomics analysis', () => {
  it('flags critical blockage when furniture intrudes into door swing arc', () => {
    const door = makeDoor();
    const blockingCabinet = makeItem(1, { name: 'Wardrobe', x: 90, y: 20, width: 100, depth: 60 });
    const report = analyzeErgonomics([room], [blockingCabinet], [door]);

    expect(report.blockedOpeningIds.has('op-1')).toBe(true);
    expect(report.errorCount).toBeGreaterThanOrEqual(1);
    expect(report.issues.some((i) => i.kind === 'door-blocked')).toBe(true);

    const movedAway = makeItem(1, { name: 'Wardrobe', x: 380, y: 300, width: 100, depth: 60 });
    const clearReport = analyzeErgonomics([room], [movedAway], [door]);
    expect(clearReport.blockedOpeningIds.has('op-1')).toBe(false);
  });

  it('flags narrow (< 60 cm) and tight (60-79 cm) walkways while ignoring chair+table pairs', () => {
    const sofaA = makeItem(1, { name: 'Sofa A', type: 'sofa', x: 100, y: 100, width: 120, depth: 80 });
    const tableNarrow = makeItem(2, { name: 'Table B', type: 'table', x: 265, y: 100, width: 80, depth: 80 }); // 45 cm gap
    const reportNarrow = analyzeErgonomics([room], [sofaA, tableNarrow], []);
    expect(reportNarrow.issues.some((i) => i.kind === 'walkway' && i.severity === 'error')).toBe(true);

    const tableTight = makeItem(3, { name: 'Table C', type: 'table', x: 290, y: 100, width: 80, depth: 80 }); // 70 cm gap
    const reportTight = analyzeErgonomics([room], [sofaA, tableTight], []);
    expect(reportTight.issues.some((i) => i.kind === 'walkway' && i.severity === 'warning')).toBe(true);

    // Chair next to dining table at 30 cm must NOT trigger a walkway warning
    const chair = makeItem(4, { name: 'Dining Chair', type: 'chair', x: 100, y: 100, width: 45, depth: 45 });
    const diningTable = makeItem(5, { name: 'Dining Table', type: 'table', x: 175, y: 100, width: 140, depth: 80 });
    const pairReport = analyzeErgonomics([room], [chair, diningTable], []);
    expect(pairReport.walkways.some((w) => w.kind === 'walkway')).toBe(false);
  });

  it('flags pinch gaps between furniture and room walls (8..54 cm) while allowing flush (< 8 cm)', () => {
    const flushShelf = makeItem(1, { name: 'Bookshelf', type: 'shelf', x: 0, y: 200, width: 80, depth: 40 });
    const flushReport = analyzeErgonomics([room], [flushShelf], []);
    expect(flushReport.issues.some((i) => i.kind === 'wall-gap')).toBe(false);

    const pinchShelf = makeItem(2, { name: 'Bookshelf', type: 'shelf', x: 25, y: 200, width: 80, depth: 40 });
    const pinchReport = analyzeErgonomics([room], [pinchShelf], []);
    expect(pinchReport.issues.some((i) => i.kind === 'wall-gap' && i.clearanceCm === 25)).toBe(true);
  });
});
