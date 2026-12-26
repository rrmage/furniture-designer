import type {
  CustomFurnitureBlueprint,
  CustomFurnitureJoint,
  CustomFurniturePart,
  CustomFurnitureSpec,
  FastenerKind,
  FurniturePartKind,
  FurniturePartMaterial,
} from '../types/domain';

export type ExplodeEasing = 'smooth' | 'snappy' | 'linear';

export interface ExplodeSettings {
  /** Global separation distance multiplier (0.2 – 2.5). */
  distance: number;
  /** Relative separation speed along X (left/right sides, 0 – 2.0). */
  speedX: number;
  /** Relative separation speed along Y (top/bottom/shelves, 0 – 2.0). */
  speedY: number;
  /** Relative separation speed along Z (doors/drawers/back, 0 – 2.0). */
  speedZ: number;
  /** Animation playback speed multiplier (0.25 – 2.5). */
  animSpeed: number;
  /** Motion feel during assemble/explode transitions. */
  easing: ExplodeEasing;
}

export const DEFAULT_EXPLODE_SETTINGS: ExplodeSettings = {
  distance: 1.0,
  speedX: 0.72,
  speedY: 0.52,
  speedZ: 0.72,
  animSpeed: 1.0,
  easing: 'smooth',
};

export interface ExplodePreset {
  id: string;
  label: string;
  settings: Partial<ExplodeSettings>;
}

export const EXPLODE_PRESETS: readonly ExplodePreset[] = [
  { id: 'balanced', label: 'Balanced', settings: { distance: 1.0, speedX: 0.72, speedY: 0.52, speedZ: 0.72 } },
  { id: 'sides-x', label: 'Sides X', settings: { distance: 1.25, speedX: 1.35, speedY: 0.25, speedZ: 0.3 } },
  { id: 'stack-y', label: 'Stack Y', settings: { distance: 1.25, speedX: 0.2, speedY: 1.2, speedZ: 0.25 } },
  { id: 'front-z', label: 'Front Z', settings: { distance: 1.25, speedX: 0.25, speedY: 0.2, speedZ: 1.4 } },
] as const;

export interface FastenerPreset {
  id: FastenerKind;
  name: string;
  shortName: string;
  spec: string;
  bestFor: string;
  unitPrice: number;
  color: string;
  metalness: number;
  roughness: number;
  strength: 1 | 2 | 3 | 4 | 5;
  hidden: boolean;
}

export const FASTENER_CATALOG: readonly FastenerPreset[] = [
  {
    id: 'confirmat',
    name: 'Confirmat Screw',
    shortName: 'Confirmat',
    spec: 'Ø7×50 mm',
    bestFor: 'Strong chipboard/MDF box corners',
    unitPrice: 0.35,
    color: '#94a3b8',
    metalness: 0.85,
    roughness: 0.25,
    strength: 4,
    hidden: false,
  },
  {
    id: 'minifix',
    name: 'Minifix Cam Lock',
    shortName: 'Minifix',
    spec: 'Ø15 mm + dowel',
    bestFor: 'Disassemblable hidden board joints',
    unitPrice: 0.9,
    color: '#cbd5e1',
    metalness: 0.88,
    roughness: 0.22,
    strength: 4,
    hidden: true,
  },
  {
    id: 'dowel',
    name: 'Wooden Dowel',
    shortName: 'Dowel',
    spec: 'Ø8×30 mm',
    bestFor: 'Hidden alignment & glued joinery',
    unitPrice: 0.15,
    color: '#c49a6c',
    metalness: 0.0,
    roughness: 0.88,
    strength: 3,
    hidden: true,
  },
  {
    id: 'corner-bracket',
    name: 'Steel L-Bracket',
    shortName: 'L-Bracket',
    spec: '40×40×20 mm',
    bestFor: 'Reinforcing legs, rails & heavy frames',
    unitPrice: 1.4,
    color: '#64748b',
    metalness: 0.9,
    roughness: 0.32,
    strength: 5,
    hidden: false,
  },
  {
    id: 'hinge',
    name: 'Cup Hinge (Soft-Close)',
    shortName: 'Hinge',
    spec: 'Ø35 mm',
    bestFor: 'Mounting cabinet doors to side panels',
    unitPrice: 3.5,
    color: '#b8c0cc',
    metalness: 0.9,
    roughness: 0.2,
    strength: 4,
    hidden: true,
  },
  {
    id: 'drawer-slide',
    name: 'Ball-Bearing Slide',
    shortName: 'Slide',
    spec: 'Full-ext. 45 mm',
    bestFor: 'Smooth pull-out drawers',
    unitPrice: 7.2,
    color: '#788596',
    metalness: 0.88,
    roughness: 0.28,
    strength: 4,
    hidden: true,
  },
  {
    id: 'shelf-pin',
    name: 'Shelf Support Pin',
    shortName: 'Shelf pin',
    spec: 'Ø5 mm steel',
    bestFor: 'Adjustable removable shelves',
    unitPrice: 0.25,
    color: '#d4dbe4',
    metalness: 0.92,
    roughness: 0.18,
    strength: 3,
    hidden: true,
  },
  {
    id: 'wood-screw',
    name: 'Wood Screw',
    shortName: 'Screw',
    spec: 'Ø4×40 mm',
    bestFor: 'Back panels, handles & light trim',
    unitPrice: 0.12,
    color: '#d4a359',
    metalness: 0.82,
    roughness: 0.3,
    strength: 3,
    hidden: false,
  },
] as const;

export const getFastenerPreset = (kind: FastenerKind): FastenerPreset =>
  FASTENER_CATALOG.find((f) => f.id === kind) || FASTENER_CATALOG[0];

export interface PartMaterialPreset {
  id: FurniturePartMaterial;
  name: string;
  color: string;
  roughness: number;
  metalness: number;
  transparent?: boolean;
  opacity?: number;
  pricePerM2: number;
}

export const PART_MATERIAL_PRESETS: readonly PartMaterialPreset[] = [
  { id: 'oak', name: 'Natural Oak', color: '#c49a6c', roughness: 0.72, metalness: 0.04, pricePerM2: 42 },
  { id: 'walnut', name: 'Dark Walnut', color: '#6f4e37', roughness: 0.68, metalness: 0.05, pricePerM2: 58 },
  { id: 'birch', name: 'Warm Birch', color: '#e2c9a2', roughness: 0.74, metalness: 0.03, pricePerM2: 34 },
  { id: 'white-ldsp', name: 'White LDSP', color: '#f1f3f5', roughness: 0.56, metalness: 0.02, pricePerM2: 24 },
  { id: 'graphite-ldsp', name: 'Graphite LDSP', color: '#3b424c', roughness: 0.58, metalness: 0.05, pricePerM2: 28 },
  { id: 'plywood', name: 'Plywood', color: '#d8bc90', roughness: 0.78, metalness: 0.02, pricePerM2: 32 },
  { id: 'glass', name: 'Frosted Glass', color: '#cfe8f7', roughness: 0.14, metalness: 0.08, transparent: true, opacity: 0.52, pricePerM2: 75 },
  { id: 'steel', name: 'Brushed Steel', color: '#9aa4b2', roughness: 0.3, metalness: 0.88, pricePerM2: 85 },
  { id: 'brass', name: 'Satin Brass', color: '#c8a653', roughness: 0.28, metalness: 0.9, pricePerM2: 110 },
  { id: 'matte-black', name: 'Matte Black', color: '#26292e', roughness: 0.52, metalness: 0.65, pricePerM2: 65 },
] as const;

export const getPartMaterialPreset = (id: FurniturePartMaterial): PartMaterialPreset =>
  PART_MATERIAL_PRESETS.find((m) => m.id === id) || PART_MATERIAL_PRESETS[0];

export interface PartTemplate {
  kind: FurniturePartKind;
  label: string;
  shape: 'box' | 'cylinder';
  width: number;
  height: number;
  depth: number;
  defaultY: number;
  defaultMaterial: FurniturePartMaterial;
}

export const PART_TEMPLATES: readonly PartTemplate[] = [
  { kind: 'panel', label: 'Side', shape: 'box', width: 2, height: 80, depth: 40, defaultY: 0, defaultMaterial: 'oak' },
  { kind: 'panel', label: 'Top/Bot', shape: 'box', width: 80, height: 2, depth: 40, defaultY: 78, defaultMaterial: 'oak' },
  { kind: 'shelf', label: 'Shelf', shape: 'box', width: 76, height: 2, depth: 38, defaultY: 40, defaultMaterial: 'white-ldsp' },
  { kind: 'panel', label: 'Back', shape: 'box', width: 78, height: 78, depth: 1, defaultY: 1, defaultMaterial: 'plywood' },
  { kind: 'door', label: 'Door', shape: 'box', width: 39, height: 76, depth: 2, defaultY: 2, defaultMaterial: 'white-ldsp' },
  { kind: 'drawer', label: 'Drawer', shape: 'box', width: 74, height: 18, depth: 36, defaultY: 56, defaultMaterial: 'oak' },
  { kind: 'leg', label: 'Sq. Leg', shape: 'box', width: 4, height: 72, depth: 4, defaultY: 0, defaultMaterial: 'matte-black' },
  { kind: 'leg', label: 'Rd. Leg', shape: 'cylinder', width: 4, height: 72, depth: 4, defaultY: 0, defaultMaterial: 'oak' },
  { kind: 'rail', label: 'Rail', shape: 'box', width: 80, height: 6, depth: 2, defaultY: 66, defaultMaterial: 'matte-black' },
  { kind: 'rod', label: 'Rod', shape: 'cylinder', width: 76, height: 3, depth: 3, defaultY: 140, defaultMaterial: 'steel' },
  { kind: 'handle', label: 'Handle', shape: 'box', width: 12, height: 2, depth: 3, defaultY: 48, defaultMaterial: 'brass' },
] as const;

let partSeq = 1;
export const makePartId = (): string => `part-${Date.now().toString(36)}-${(partSeq++).toString(36)}`;
export const makeJointId = (): string => `joint-${Date.now().toString(36)}-${(partSeq++).toString(36)}`;
export const makeBlueprintId = (): string => `bp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export function createPartFromTemplate(
  template: PartTemplate,
  overrides: Partial<CustomFurniturePart> = {}
): CustomFurniturePart {
  const mat = getPartMaterialPreset(overrides.materialId || template.defaultMaterial);
  return {
    id: makePartId(),
    name: overrides.name || template.label,
    kind: template.kind,
    shape: template.shape,
    x: 0,
    y: template.defaultY,
    z: 0,
    width: template.width,
    height: template.height,
    depth: template.depth,
    materialId: mat.id,
    color: mat.color,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    ...overrides,
  };
}

export function estimatePartPrice(part: CustomFurniturePart): number {
  if (typeof part.price === 'number' && part.price > 0) return part.price;
  const mat = getPartMaterialPreset(part.materialId);
  if (part.kind === 'handle') return 6;
  if (part.kind === 'rod') return Math.max(8, Math.round((Math.max(part.width, part.height) / 100) * 18));
  if (part.kind === 'leg') return Math.max(7, Math.round((part.height / 72) * (mat.metalness > 0.5 ? 16 : 12)));
  const dims = [part.width, part.height, part.depth].sort((a, b) => b - a);
  const faceAreaM2 = (dims[0] * dims[1]) / 10000;
  const base = Math.max(2, faceAreaM2 * mat.pricePerM2);
  const drawerFactor = part.kind === 'drawer' ? 1.8 : 1;
  return Math.round(base * drawerFactor * 100) / 100;
}

export interface SpecBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  width: number;
  depth: number;
  height: number;
}

export function computeSpecBounds(parts: CustomFurniturePart[]): SpecBounds {
  if (!parts || parts.length === 0) {
    return {
      minX: -30, maxX: 30, minY: 0, maxY: 60, minZ: -20, maxZ: 20,
      width: 60, depth: 40, height: 60,
    };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of parts) {
    const x0 = p.x - p.width / 2;
    const x1 = p.x + p.width / 2;
    const y0 = p.y;
    const y1 = p.y + p.height;
    const z0 = p.z - p.depth / 2;
    const z1 = p.z + p.depth / 2;
    if (x0 < minX) minX = x0;
    if (x1 > maxX) maxX = x1;
    if (y0 < minY) minY = y0;
    if (y1 > maxY) maxY = y1;
    if (z0 < minZ) minZ = z0;
    if (z1 > maxZ) maxZ = z1;
  }
  return {
    minX,
    maxX,
    minY,
    maxY,
    minZ,
    maxZ,
    width: Math.max(10, Math.round(maxX - minX)),
    depth: Math.max(10, Math.round(maxZ - minZ)),
    height: Math.max(5, Math.round(maxY - minY)),
  };
}

/** Centers parts around X=0, Z=0 and sits the lowest point cleanly at Y=0. */
export function normalizeCustomBuildParts(parts: CustomFurniturePart[]): CustomFurniturePart[] {
  if (parts.length === 0) return parts;
  const b = computeSpecBounds(parts);
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;
  const shiftY = b.minY;
  return parts.map((p) => ({
    ...p,
    x: Math.round((p.x - cx) * 10) / 10,
    y: Math.round((p.y - shiftY) * 10) / 10,
    z: Math.round((p.z - cz) * 10) / 10,
  }));
}

export function cloneCustomSpec(spec: CustomFurnitureSpec): CustomFurnitureSpec {
  return {
    ...spec,
    parts: spec.parts.map((p) => ({ ...p })),
    joints: spec.joints.map((j) => ({ ...j })),
  };
}

export interface PartAABB {
  x0: number; x1: number;
  y0: number; y1: number;
  z0: number; z1: number;
}

export function getPartAABB(p: CustomFurniturePart): PartAABB {
  return {
    x0: p.x - p.width / 2,
    x1: p.x + p.width / 2,
    y0: p.y,
    y1: p.y + p.height,
    z0: p.z - p.depth / 2,
    z1: p.z + p.depth / 2,
  };
}

function intervalOverlap(a0: number, a1: number, b0: number, b1: number): { gap: number; overlap: number; mid: number } {
  const overlap = Math.min(a1, b1) - Math.max(a0, b0);
  if (overlap >= 0) {
    return { gap: 0, overlap, mid: (Math.max(a0, b0) + Math.min(a1, b1)) / 2 };
  }
  const gap = -overlap;
  const mid = a1 < b0 ? (a1 + b0) / 2 : (b1 + a0) / 2;
  return { gap, overlap: 0, mid };
}

function suggestFastenerForPair(a: CustomFurniturePart, b: CustomFurniturePart): { fastener: FastenerKind; quantity: number } {
  const kinds = new Set([a.kind, b.kind]);
  if (kinds.has('door')) return { fastener: 'hinge', quantity: Math.max(2, Math.round(Math.max(a.height, b.height) / 55)) };
  if (kinds.has('drawer')) return { fastener: 'drawer-slide', quantity: 1 };
  if (kinds.has('handle')) return { fastener: 'wood-screw', quantity: 2 };
  if (kinds.has('shelf') && kinds.has('panel')) return { fastener: 'shelf-pin', quantity: 2 };
  if (kinds.has('leg')) return { fastener: 'corner-bracket', quantity: 1 };
  if (kinds.has('rail')) return { fastener: 'minifix', quantity: 2 };
  const isBackPanel = a.depth <= 1.2 || b.depth <= 1.2;
  if (isBackPanel) return { fastener: 'wood-screw', quantity: 4 };
  return { fastener: 'confirmat', quantity: 2 };
}

function arePartsTouching(a: CustomFurniturePart, b: CustomFurniturePart, tolerance = 2.0): boolean {
  const ba = getPartAABB(a);
  const bb = getPartAABB(b);
  const ox = intervalOverlap(ba.x0, ba.x1, bb.x0, bb.x1);
  const oy = intervalOverlap(ba.y0, ba.y1, bb.y0, bb.y1);
  const oz = intervalOverlap(ba.z0, ba.z1, bb.z0, bb.z1);

  if (ox.gap > tolerance || oy.gap > tolerance || oz.gap > tolerance) return false;
  // Require meaningful overlap in at least 2 axes so distant diagonal corners don't pair
  const overlapAxes = [ox.overlap > 0.5, oy.overlap > 0.5, oz.overlap > 0.5].filter(Boolean).length;
  return overlapAxes >= 2;
}

/**
 * Automatically detects adjacent/touching part pairs and proposes appropriate
 * furniture fasteners while preserving existing user-customized joints.
 */
export function autoDetectJoints(
  parts: CustomFurniturePart[],
  existingJoints: CustomFurnitureJoint[] = []
): CustomFurnitureJoint[] {
  const pairKey = (id1: string, id2: string) => (id1 < id2 ? `${id1}::${id2}` : `${id2}::${id1}`);
  const existingMap = new Map<string, CustomFurnitureJoint>();
  const validIds = new Set(parts.map((p) => p.id));
  for (const j of existingJoints) {
    if (!validIds.has(j.partAId) || !validIds.has(j.partBId) || j.partAId === j.partBId) continue;
    existingMap.set(pairKey(j.partAId, j.partBId), j);
  }

  const next: CustomFurnitureJoint[] = [];
  for (let i = 0; i < parts.length; i += 1) {
    for (let j = i + 1; j < parts.length; j += 1) {
      const a = parts[i];
      const b = parts[j];
      const key = pairKey(a.id, b.id);
      if (existingMap.has(key)) {
        next.push(existingMap.get(key)!);
        continue;
      }
      if (!arePartsTouching(a, b)) continue;
      // Avoid attaching drawers to each other or handles to internal shelves
      if (a.kind === 'drawer' && b.kind === 'drawer') continue;
      if (a.kind === 'handle' && b.kind !== 'door' && b.kind !== 'drawer') continue;
      if (b.kind === 'handle' && a.kind !== 'door' && a.kind !== 'drawer') continue;
      const suggested = suggestFastenerForPair(a, b);
      next.push({
        id: makeJointId(),
        partAId: a.id,
        partBId: b.id,
        fastener: suggested.fastener,
        quantity: suggested.quantity,
      });
    }
  }
  return next;
}

/**
 * Computes 3D anchor positions along the physical contact seam between two parts
 * so fasteners appear directly on the real joinery in the 3D viewport & exploded view.
 */
export function computeJointAnchorPoints(
  a: CustomFurniturePart,
  b: CustomFurniturePart,
  quantity: number
): Array<[number, number, number]> {
  const ba = getPartAABB(a);
  const bb = getPartAABB(b);
  const ox = intervalOverlap(ba.x0, ba.x1, bb.x0, bb.x1);
  const oy = intervalOverlap(ba.y0, ba.y1, bb.y0, bb.y1);
  const oz = intervalOverlap(ba.z0, ba.z1, bb.z0, bb.z1);

  const count = Math.max(1, Math.min(8, Math.round(quantity) || 1));
  // Distribute along the longest overlapping axis
  const axisCandidates: Array<{ axis: 'x' | 'y' | 'z'; len: number; min: number; max: number }> = [
    { axis: 'x', len: ox.overlap, min: Math.max(ba.x0, bb.x0), max: Math.min(ba.x1, bb.x1) },
    { axis: 'y', len: oy.overlap, min: Math.max(ba.y0, bb.y0), max: Math.min(ba.y1, bb.y1) },
    { axis: 'z', len: oz.overlap, min: Math.max(ba.z0, bb.z0), max: Math.min(ba.z1, bb.z1) },
  ];
  axisCandidates.sort((u, v) => v.len - u.len);

  const spread = axisCandidates[0];
  const points: Array<[number, number, number]> = [];
  for (let i = 0; i < count; i += 1) {
    let x = ox.mid;
    let y = oy.mid;
    let z = oz.mid;
    if (spread.len > 6 && count > 1) {
      const margin = Math.min(6, spread.len * 0.16);
      const t = i / (count - 1);
      const val = spread.min + margin + t * (spread.max - spread.min - margin * 2);
      if (spread.axis === 'x') x = val;
      else if (spread.axis === 'y') y = val;
      else z = val;
    }
    points.push([x, y, z]);
  }
  return points;
}

export interface FastenerSummaryRow {
  fastener: FastenerPreset;
  quantity: number;
  subtotal: number;
}

export interface CustomBuildSummary {
  bounds: SpecBounds;
  partCount: number;
  totalSheetAreaM2: number;
  materialsCost: number;
  fastenersCost: number;
  totalCost: number;
  fastenerRows: FastenerSummaryRow[];
  totalFastenerCount: number;
}

export function computeCustomBuildSummary(spec: CustomFurnitureSpec): CustomBuildSummary {
  const bounds = computeSpecBounds(spec.parts);
  let totalSheetAreaM2 = 0;
  let materialsCost = 0;
  for (const part of spec.parts) {
    const dims = [part.width, part.height, part.depth].sort((a, b) => b - a);
    totalSheetAreaM2 += (dims[0] * dims[1]) / 10000;
    materialsCost += estimatePartPrice(part);
  }

  const fastenerTotals = new Map<FastenerKind, number>();
  let totalFastenerCount = 0;
  let fastenersCost = 0;
  const partIds = new Set(spec.parts.map((p) => p.id));

  for (const joint of spec.joints) {
    if (!partIds.has(joint.partAId) || !partIds.has(joint.partBId)) continue;
    const qty = Math.max(1, Math.round(joint.quantity) || 1);
    const preset = getFastenerPreset(joint.fastener);
    fastenerTotals.set(joint.fastener, (fastenerTotals.get(joint.fastener) || 0) + qty);
    totalFastenerCount += qty;
    fastenersCost += preset.unitPrice * qty;
  }

  const fastenerRows: FastenerSummaryRow[] = Array.from(fastenerTotals.entries()).map(
    ([kind, quantity]) => {
      const preset = getFastenerPreset(kind);
      return {
        fastener: preset,
        quantity,
        subtotal: Math.round(preset.unitPrice * quantity * 100) / 100,
      };
    }
  );

  return {
    bounds,
    partCount: spec.parts.length,
    totalSheetAreaM2: Math.round(totalSheetAreaM2 * 100) / 100,
    materialsCost: Math.round(materialsCost * 100) / 100,
    fastenersCost: Math.round(fastenersCost * 100) / 100,
    totalCost: Math.round((materialsCost + fastenersCost) * 100) / 100,
    fastenerRows,
    totalFastenerCount,
  };
}

export function exportCustomBuildCSV(name: string, spec: CustomFurnitureSpec): void {
  const summary = computeCustomBuildSummary(spec);
  const rows: string[][] = [
    ['CUSTOM FURNITURE CUT LIST & HARDWARE BOM'],
    ['Project', name || 'Custom Furniture'],
    ['Overall Size (cm)', `${summary.bounds.width} x ${summary.bounds.depth} x ${summary.bounds.height}`],
    [],
    ['PARTS'],
    ['Name', 'Kind', 'Shape', 'Width (cm)', 'Height (cm)', 'Depth (cm)', 'Material', 'Est. Price ($)'],
  ];
  for (const p of spec.parts) {
    rows.push([
      p.name,
      p.kind,
      p.shape,
      String(p.width),
      String(p.height),
      String(p.depth),
      getPartMaterialPreset(p.materialId).name,
      estimatePartPrice(p).toFixed(2),
    ]);
  }
  rows.push([]);
  rows.push(['FASTENERS & HARDWARE']);
  rows.push(['Fastener', 'Spec', 'Quantity', 'Unit Price ($)', 'Subtotal ($)']);
  for (const row of summary.fastenerRows) {
    rows.push([
      row.fastener.name,
      row.fastener.spec,
      String(row.quantity),
      row.fastener.unitPrice.toFixed(2),
      row.subtotal.toFixed(2),
    ]);
  }
  rows.push([]);
  rows.push(['Materials Subtotal ($)', summary.materialsCost.toFixed(2)]);
  rows.push(['Hardware Subtotal ($)', summary.fastenersCost.toFixed(2)]);
  rows.push(['Estimated Total ($)', summary.totalCost.toFixed(2)]);

  const escapeCsv = (val: string) =>
    /[",\n]/.test(val) ? `"${val.replace(/"/g, '""')}"` : val;
  const csv = rows.map((r) => r.map(escapeCsv).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = (name || 'custom-furniture').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  link.href = url;
  link.download = `${safeName}-bom.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface StarterTemplate {
  id: string;
  name: string;
  subtitle: string;
  build: () => { name: string; spec: CustomFurnitureSpec };
}

export const STARTER_TEMPLATES: readonly StarterTemplate[] = [
  {
    id: 'bookshelf',
    name: 'Open Bookshelf',
    subtitle: 'Sides, 3 shelves, back & pins',
    build: () => {
      const sideL: CustomFurniturePart = {
        id: makePartId(), name: 'Left Side', kind: 'panel', shape: 'box',
        x: -39, y: 0, z: 0, width: 2, height: 150, depth: 32,
        materialId: 'oak', color: getPartMaterialPreset('oak').color,
      };
      const sideR: CustomFurniturePart = {
        id: makePartId(), name: 'Right Side', kind: 'panel', shape: 'box',
        x: 39, y: 0, z: 0, width: 2, height: 150, depth: 32,
        materialId: 'oak', color: getPartMaterialPreset('oak').color,
      };
      const bottom: CustomFurniturePart = {
        id: makePartId(), name: 'Bottom Board', kind: 'panel', shape: 'box',
        x: 0, y: 0, z: 0, width: 76, height: 2, depth: 32,
        materialId: 'oak', color: getPartMaterialPreset('oak').color,
      };
      const top: CustomFurniturePart = {
        id: makePartId(), name: 'Top Board', kind: 'panel', shape: 'box',
        x: 0, y: 148, z: 0, width: 76, height: 2, depth: 32,
        materialId: 'oak', color: getPartMaterialPreset('oak').color,
      };
      const back: CustomFurniturePart = {
        id: makePartId(), name: 'Back Panel', kind: 'panel', shape: 'box',
        x: 0, y: 1, z: -15.5, width: 78, height: 148, depth: 1,
        materialId: 'plywood', color: getPartMaterialPreset('plywood').color,
      };
      const shelves: CustomFurniturePart[] = [38, 75, 112].map((sy, idx) => ({
        id: makePartId(), name: `Shelf ${idx + 1}`, kind: 'shelf', shape: 'box',
        x: 0, y: sy, z: 0.5, width: 76, height: 2, depth: 30,
        materialId: 'white-ldsp', color: getPartMaterialPreset('white-ldsp').color,
      }));
      const parts = [sideL, sideR, bottom, top, back, ...shelves];
      const joints = autoDetectJoints(parts);
      return { name: 'Custom Bookshelf', spec: { parts, joints, showFasteners: true } };
    },
  },
  {
    id: 'table',
    name: 'Loft Desk / Table',
    subtitle: 'Oak top, steel legs & L-brackets',
    build: () => {
      const top: CustomFurniturePart = {
        id: makePartId(), name: 'Tabletop', kind: 'panel', shape: 'box',
        x: 0, y: 72, z: 0, width: 140, height: 3, depth: 70,
        materialId: 'oak', color: getPartMaterialPreset('oak').color,
      };
      const legs: CustomFurniturePart[] = [
        [-64, -29, 'Leg FL'],
        [64, -29, 'Leg FR'],
        [-64, 29, 'Leg BL'],
        [64, 29, 'Leg BR'],
      ].map(([lx, lz, lname]) => ({
        id: makePartId(), name: lname as string, kind: 'leg', shape: 'box',
        x: lx as number, y: 0, z: lz as number, width: 5, height: 72, depth: 5,
        materialId: 'matte-black', color: getPartMaterialPreset('matte-black').color,
      }));
      const railFront: CustomFurniturePart = {
        id: makePartId(), name: 'Front Rail', kind: 'rail', shape: 'box',
        x: 0, y: 66, z: -29, width: 123, height: 6, depth: 2.5,
        materialId: 'matte-black', color: getPartMaterialPreset('matte-black').color,
      };
      const railBack: CustomFurniturePart = {
        id: makePartId(), name: 'Back Rail', kind: 'rail', shape: 'box',
        x: 0, y: 66, z: 29, width: 123, height: 6, depth: 2.5,
        materialId: 'matte-black', color: getPartMaterialPreset('matte-black').color,
      };
      const parts = [top, ...legs, railFront, railBack];
      const joints = autoDetectJoints(parts);
      return { name: 'Loft Desk', spec: { parts, joints, showFasteners: true } };
    },
  },
  {
    id: 'cabinet',
    name: 'Bedside Cabinet',
    subtitle: 'Drawer, hinged door, brass handle',
    build: () => {
      const legMat = getPartMaterialPreset('oak');
      const bodyMat = getPartMaterialPreset('white-ldsp');
      const topMat = getPartMaterialPreset('walnut');
      const brass = getPartMaterialPreset('brass');
      const legs: CustomFurniturePart[] = [
        [-21, -17, 'Leg 1'], [21, -17, 'Leg 2'], [-21, 17, 'Leg 3'], [21, 17, 'Leg 4'],
      ].map(([lx, lz, n]) => ({
        id: makePartId(), name: n as string, kind: 'leg', shape: 'cylinder',
        x: lx as number, y: 0, z: lz as number, width: 3.5, height: 14, depth: 3.5,
        materialId: 'oak', color: legMat.color,
      }));
      const bottom: CustomFurniturePart = {
        id: makePartId(), name: 'Bottom', kind: 'panel', shape: 'box',
        x: 0, y: 14, z: 0, width: 48, height: 2, depth: 40,
        materialId: 'white-ldsp', color: bodyMat.color,
      };
      const sideL: CustomFurniturePart = {
        id: makePartId(), name: 'Left Side', kind: 'panel', shape: 'box',
        x: -23, y: 16, z: 0, width: 2, height: 42, depth: 40,
        materialId: 'white-ldsp', color: bodyMat.color,
      };
      const sideR: CustomFurniturePart = {
        id: makePartId(), name: 'Right Side', kind: 'panel', shape: 'box',
        x: 23, y: 16, z: 0, width: 2, height: 42, depth: 40,
        materialId: 'white-ldsp', color: bodyMat.color,
      };
      const top: CustomFurniturePart = {
        id: makePartId(), name: 'Top Slab', kind: 'panel', shape: 'box',
        x: 0, y: 58, z: 0, width: 50, height: 2.5, depth: 42,
        materialId: 'walnut', color: topMat.color,
      };
      const back: CustomFurniturePart = {
        id: makePartId(), name: 'Back Panel', kind: 'panel', shape: 'box',
        x: 0, y: 16, z: -19.5, width: 46, height: 42, depth: 1,
        materialId: 'plywood', color: getPartMaterialPreset('plywood').color,
      };
      const drawer: CustomFurniturePart = {
        id: makePartId(), name: 'Top Drawer', kind: 'drawer', shape: 'box',
        x: 0, y: 40, z: 2, width: 43, height: 16, depth: 36,
        materialId: 'oak', color: legMat.color,
      };
      const door: CustomFurniturePart = {
        id: makePartId(), name: 'Front Door', kind: 'door', shape: 'box',
        x: 0, y: 16.5, z: 19.5, width: 44, height: 22, depth: 2,
        materialId: 'white-ldsp', color: bodyMat.color,
      };
      const handle: CustomFurniturePart = {
        id: makePartId(), name: 'Drawer Pull', kind: 'handle', shape: 'box',
        x: 0, y: 47, z: 21.5, width: 12, height: 1.8, depth: 2.5,
        materialId: 'brass', color: brass.color,
      };
      const parts = [...legs, bottom, sideL, sideR, top, back, drawer, door, handle];
      const joints = autoDetectJoints(parts);
      return { name: 'Custom Nightstand', spec: { parts, joints, showFasteners: true } };
    },
  },
  {
    id: 'blank',
    name: 'Blank Board',
    subtitle: 'Start from a single panel',
    build: () => {
      const base: CustomFurniturePart = {
        id: makePartId(), name: 'Base Panel', kind: 'panel', shape: 'box',
        x: 0, y: 0, z: 0, width: 80, height: 2, depth: 40,
        materialId: 'oak', color: getPartMaterialPreset('oak').color,
      };
      return { name: 'Custom Piece', spec: { parts: [base], joints: [], showFasteners: true } };
    },
  },
];

export function createBlueprintFromSpec(
  name: string,
  spec: CustomFurnitureSpec,
  existingId?: string
): CustomFurnitureBlueprint {
  const normalizedParts = normalizeCustomBuildParts(spec.parts);
  const cleanSpec: CustomFurnitureSpec = {
    ...spec,
    parts: normalizedParts,
    joints: spec.joints.map((j) => ({ ...j })),
    showFasteners: spec.showFasteners !== false,
  };
  const summary = computeCustomBuildSummary(cleanSpec);
  const now = Date.now();
  return {
    id: existingId || makeBlueprintId(),
    name: name.trim() || 'Custom Furniture',
    width: summary.bounds.width,
    depth: summary.bounds.depth,
    height: summary.bounds.height,
    price: summary.totalCost,
    spec: cleanSpec,
    createdAt: now,
    updatedAt: now,
  };
}
