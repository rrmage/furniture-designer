export type ViewMode = '2d' | '3d';
export type RenderMode = 'schematic' | 'realistic';
export type LightingMode = 'day' | 'evening';
export type UnderlayTool = 'none' | 'move' | 'calibrate' | 'trace-room';

export interface Rotation3D {
  x: number;
  y: number;
  z: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export type TextureWrapMode = 'repeat' | 'mirror';

export interface RoomSurface {
  paletteId?: string;
  wallColor?: string | null;
  floorColor?: string | null;
  floorTextureId?: string;
  wallTextureId?: string;
  floorTextureRepeat?: number;
  floorTextureRotation?: number;
  floorTextureWrap?: TextureWrapMode;
  floorRoughness?: number;
  floorMetalness?: number;
  floorBumpScale?: number;
  wallTextureRepeat?: number;
  wallTextureRotation?: number;
  wallTextureWrap?: TextureWrapMode;
  wallRoughness?: number;
  wallMetalness?: number;
  wallBumpScale?: number;
}

export interface Room {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  depth: number;
  height: number;
  surface?: RoomSurface;
}

export interface RoomBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  depth: number;
  height: number;
  centerX: number;
  centerY: number;
}

export interface PalettePreset {
  id: string;
  name: string;
  subtitle: string;
  wallColor: string;
  floorColor: string;
  baseboardColor: string;
  ceilingColor: string;
}

export interface CustomTextureEntry {
  id: string;
  name: string;
  dataUrl: string;
  createdAt: number;
  blob?: Blob;
  category?: string;
  wrapMode?: TextureWrapMode;
  defaultRoughness?: number;
  defaultMetalness?: number;
  defaultBumpScale?: number;
  defaultRepeat?: number;
}

export interface CustomModelEntry {
  id: string;
  name: string;
  defaultWidth: number;
  defaultDepth: number;
  defaultHeight: number;
  price: number;
  meshCount: number;
  sizeBytes: number;
  createdAt: number;
  blob: Blob;
}

export interface FurnitureMaterial {
  presetId?: string;
  roughness?: number;
  metalness?: number;
  color?: string;
}

export interface FurnitureItem {
  id: string | number;
  type: string;
  name: string;
  x: number;
  y: number;
  width: number;
  depth: number;
  height: number;
  elevation?: number;
  price?: number;
  color: string;
  rotation?: Rotation3D | number;
  groupId?: string | number | null;
  material?: FurnitureMaterial | string | null;
  customTextureId?: string | null;
  customModelId?: string | null;
  useOriginalMaterial?: boolean;
  matchRoomWall?: boolean;
  isPartition?: boolean;
  isPrimitive?: boolean;
  textureRepeat?: number;
  textureRotation?: number;
  textureWrapMode?: TextureWrapMode;
  textureBumpScale?: number;
  textureClearcoat?: number;
  textureTint?: string | null;
  roughness?: number;
  metalness?: number;
  transparent?: boolean;
  opacity?: number;
  customBuild?: CustomFurnitureSpec;
}

export type FastenerKind =
  | 'confirmat'
  | 'minifix'
  | 'dowel'
  | 'corner-bracket'
  | 'hinge'
  | 'drawer-slide'
  | 'shelf-pin'
  | 'wood-screw';

export type FurniturePartKind =
  | 'panel'
  | 'shelf'
  | 'leg'
  | 'rail'
  | 'rod'
  | 'handle'
  | 'drawer'
  | 'door';

export type FurniturePartMaterial =
  | 'oak'
  | 'walnut'
  | 'birch'
  | 'white-ldsp'
  | 'graphite-ldsp'
  | 'plywood'
  | 'glass'
  | 'steel'
  | 'brass'
  | 'matte-black';

export interface CustomFurniturePart {
  id: string;
  name: string;
  kind: FurniturePartKind;
  shape: 'box' | 'cylinder';
  /** Local center X in cm (0 = centered) */
  x: number;
  /** Local bottom Y in cm from floor (0 = on floor) */
  y: number;
  /** Local center Z in cm (0 = centered) */
  z: number;
  width: number;
  height: number;
  depth: number;
  materialId: FurniturePartMaterial;
  color: string;
  rotX?: number;
  rotY?: number;
  rotZ?: number;
  price?: number;
}

export interface CustomFurnitureJoint {
  id: string;
  partAId: string;
  partBId: string;
  fastener: FastenerKind;
  quantity: number;
}

export interface CustomFurnitureSpec {
  blueprintId?: string;
  parts: CustomFurniturePart[];
  joints: CustomFurnitureJoint[];
  showFasteners?: boolean;
  notes?: string;
}

export interface CustomFurnitureBlueprint {
  id: string;
  name: string;
  description?: string;
  width: number;
  depth: number;
  height: number;
  price: number;
  spec: CustomFurnitureSpec;
  createdAt: number;
  updatedAt: number;
}

export type OpeningKind = 'door' | 'double-door' | 'sliding-door' | 'opening' | 'window' | 'window-wide';

export interface ArchitecturalOpening {
  id: string | number;
  kind: OpeningKind;
  name: string;
  hostType: 'room' | 'partition';
  roomId: string | null;
  wall: 'top' | 'bottom' | 'left' | 'right' | null;
  partitionId: string | number | null;
  offset: number;
  width: number;
  height: number;
  sillHeight: number;
  swing?: 'in' | 'out';
  openAngle?: number;
  hinge?: 'left' | 'right';
  archTop?: boolean;
  frameColor?: string;
  leafColor?: string;
  price?: number;
}

export interface UnderlayMeta {
  visible: boolean;
  opacity: number;
  x: number;
  y: number;
  widthCm: number;
  heightCm: number;
  naturalWidth: number;
  naturalHeight: number;
  rotationDeg: number;
  locked: boolean;
  showIn3D: boolean;
  calibrated: boolean;
  fileName: string;
  fileType: 'image' | 'pdf';
  pageNumber: number;
  pageCount: number;
}

export interface CalibrationPoints {
  p1: Point2D | null;
  p2?: Point2D | null;
}

export interface TracedRoomRect {
  x: number;
  y: number;
  width: number;
  depth: number;
}

export interface TraceSnapGuide {
  axis: 'v' | 'h';
  coord: number;
}

export interface SnapTraceResult {
  rect: TracedRoomRect;
  tooSmall: boolean;
  overlapsExisting: boolean;
  guides: TraceSnapGuide[];
}

export interface RulerMeasurement {
  id: string | number;
  type: 'ruler';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface FurnitureMeasurement {
  id: string | number;
  type: 'furniture';
  itemA: string | number;
  itemB: string | number;
}

export type Measurement = RulerMeasurement | FurnitureMeasurement;

export interface DocSnapshot {
  rooms: Room[];
  furniture: FurnitureItem[];
  openings: ArchitecturalOpening[];
  measurements: Measurement[];
}

export type HistoryStatus = 'applied' | 'undone' | 'reverted';

export interface HistoryEntry {
  id: string | number;
  action: string;
  label: string;
  icon: string;
  timestamp: number;
  status: HistoryStatus;
  coalesceKey?: string;
  [key: string]: unknown;
}

export interface HistoryResultEntry {
  status: HistoryStatus;
  effective: boolean;
  reason: string | null;
  reasonLabel: string | null;
}

export interface SavedLayoutEntry {
  id: string;
  name: string;
  updatedAt: number;
  roomCount: number;
  itemCount: number;
  totalAreaM2: string;
  totalPrice: number;
  hasPayload?: boolean;
  payload?: unknown;
  thumbnailBlob?: Blob | null;
}

