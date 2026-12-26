import type { StateCreator } from 'zustand';
import type {
  ArchitecturalOpening,
  CalibrationPoints,
  CustomFurnitureBlueprint,
  CustomFurnitureSpec,
  CustomModelEntry,
  CustomTextureEntry,
  DocSnapshot,
  FurnitureItem,
  HistoryEntry,
  HistoryStatus,
  LightingMode,
  Measurement,
  RenderMode,
  Room,
  RoomSurface,
  TextureWrapMode,
  TracedRoomRect,
  UnderlayMeta,
  UnderlayTool,
  ViewMode,
} from '../types/domain';
import type { ExplodeSettings } from '../utils/customFurniture';
import type { RoomDirection } from '../utils/rooms';
import type { SnapGuide } from '../utils/snapping';

export interface LightingPresetInput {
  lightingMode?: LightingMode;
  sunIntensity?: number;
  ambientIntensity?: number;
  sunAzimuth?: number;
  sunElevation?: number;
  shadowSoftness?: number;
  shadowIntensity?: number;
}

export interface AddRoomOptions {
  width?: number;
  depth?: number;
  height?: number;
  name?: string;
  id?: string;
}

export interface UnderlayImageInput {
  dataUrl: string;
  blob?: Blob | null;
  pdfBlob?: Blob | null;
  naturalWidth: number;
  naturalHeight: number;
  fileName: string;
  fileType: 'image' | 'pdf';
  pageNumber?: number;
  pageCount?: number;
}

export interface HistoryMutationResult {
  ok: boolean;
  reason?: string;
  changed?: boolean;
  laterSkipped?: number;
  removedOnly?: boolean;
  status?: HistoryStatus;
}

export interface MoveOpeningTarget {
  hostType?: 'room' | 'partition';
  roomId?: string | null;
  wall?: 'top' | 'bottom' | 'left' | 'right' | null;
  partitionId?: string | number | null;
  offset?: number;
  x?: number;
  y?: number;
}

export interface StoreState {
  rooms: Room[];
  activeRoomId: string | null;
  furniture: FurnitureItem[];
  selectedId: string | number | null;
  selectedIds: Array<string | number>;
  openings: ArchitecturalOpening[];
  selectedOpeningId: string | number | null;
  draggingOpeningId: string | number | null;
  measurements: Measurement[];
  historyBase: DocSnapshot;
  historyEntries: HistoryEntry[];
  interactionActive: boolean;
  draggingIds: Array<string | number>;
  viewMode: ViewMode;
  renderMode: RenderMode;
  lightingMode: LightingMode;
  shadowsEnabled: boolean;
  sunIntensity: number;
  ambientIntensity: number;
  sunAzimuth: number;
  sunElevation: number;
  shadowSoftness: number;
  shadowIntensity: number;
  snapToGrid: boolean;
  smartSnap: boolean;
  gridSize: number;
  showDimensions: boolean;
  showErgonomics: boolean;
  animateSelection: boolean;
  activeSnapGuides: SnapGuide[];
  walkthroughMode: boolean;
  eyeHeight: number;
  roomPaletteId: string;
  customWallColor: string | null;
  customFloorColor: string | null;
  floorTextureId: string;
  wallTextureId: string;
  floorTextureRepeat: number;
  wallTextureRepeat: number;
  customTextures: CustomTextureEntry[];
  customModels: CustomModelEntry[];
  customBlueprints: CustomFurnitureBlueprint[];
  builderOpen: boolean;
  builderEditingItemId: string | number | null;
  builderEditingBlueprintId: string | null;
  explodedItemId: string | number | null;
  explodeSettings: ExplodeSettings;
  materialStudioOpen: boolean;
  materialStudioTarget: 'furniture' | 'floor' | 'wall';
  underlay: UnderlayMeta | null;
  underlayDataUrl: string | null;
  underlayTool: UnderlayTool;
  underlayPanelOpen: boolean;
  underlayCalibrationPoints: CalibrationPoints | null;
  editMode: boolean;
  measureMode: boolean;

  setActiveRoom: (roomId: string) => void;
  addRoom: (direction?: RoomDirection, options?: AddRoomOptions) => void;
  removeRoom: (roomId?: string | null) => void;
  setRoomDimensions: (
    width?: number,
    height?: number,
    height3D?: number,
    name?: string,
    roomId?: string
  ) => void;
  setRenderMode: (mode: RenderMode) => void;
  setLightingMode: (mode: LightingMode) => void;
  setShadowsEnabled: (enabled: boolean) => void;
  setSunIntensity: (value: number) => void;
  setAmbientIntensity: (value: number) => void;
  setSunAzimuth: (value: number) => void;
  setSunElevation: (value: number) => void;
  setShadowSoftness: (value: number) => void;
  setShadowIntensity: (value: number) => void;
  applyLightingPreset: (preset: LightingPresetInput) => void;
  resetLightingSettings: () => void;
  setSnapToGrid: (enabled: boolean) => void;
  setSmartSnap: (enabled: boolean) => void;
  setShowDimensions: (enabled: boolean) => void;
  setShowErgonomics: (enabled: boolean) => void;
  setAnimateSelection: (enabled: boolean) => void;
  setActiveSnapGuides: (guides: SnapGuide[]) => void;
  setGridSize: (size: number) => void;
  setWalkthroughMode: (enabled: boolean) => void;
  setEyeHeight: (height: number) => void;
  setRoomSurface: (
    roomId: string | null | undefined,
    surfacePatch: Partial<RoomSurface> | null,
    actionLabel?: string | null,
    coalesceTopic?: string | null
  ) => void;
  setRoomPalette: (paletteId: string, roomId?: string | null) => void;
  setCustomWallColor: (color: string | null, roomId?: string | null) => void;
  setCustomFloorColor: (color: string | null, roomId?: string | null) => void;
  resetRoomPalette: (roomId?: string | null) => void;
  resetRoomSurface: (roomId?: string | null) => void;
  applyRoomSurfaceToAll: (sourceRoomId?: string | null) => void;
  setFloorTextureId: (textureId: string, roomId?: string | null) => void;
  setWallTextureId: (textureId: string, roomId?: string | null) => void;
  setFloorTextureRepeat: (repeat: number, roomId?: string | null) => void;
  setWallTextureRepeat: (repeat: number, roomId?: string | null) => void;
  addCustomTexture: (input: {
    name?: string;
    dataUrl: string;
    category?: string;
    wrapMode?: TextureWrapMode;
    defaultRoughness?: number;
    defaultMetalness?: number;
    defaultBumpScale?: number;
    defaultRepeat?: number;
  }) => CustomTextureEntry | null;
  updateCustomTexture: (id: string, patch: Partial<Omit<CustomTextureEntry, 'id' | 'dataUrl'>>) => void;
  removeCustomTexture: (id: string) => void;
  openMaterialStudio: (target?: 'furniture' | 'floor' | 'wall') => void;
  closeMaterialStudio: () => void;
  addCustomModel: (input: {
    name?: string;
    blob: Blob;
    defaultWidth?: number;
    defaultDepth?: number;
    defaultHeight?: number;
    price?: number;
    meshCount?: number;
    sizeBytes?: number;
  }) => CustomModelEntry | null;
  removeCustomModel: (id: string) => void;
  addCustomModelToRoom: (modelOrId: CustomModelEntry | string) => void;
  openFurnitureBuilder: (opts?: { itemId?: string | number | null; blueprintId?: string | null }) => void;
  closeFurnitureBuilder: () => void;
  setExplodedItemId: (itemId: string | number | null) => void;
  setExplodeSettings: (patch: Partial<ExplodeSettings>) => void;
  resetExplodeSettings: () => void;
  saveCustomBlueprint: (name: string, spec: CustomFurnitureSpec, existingId?: string) => CustomFurnitureBlueprint;
  removeCustomBlueprint: (id: string) => void;
  addCustomBlueprintToRoom: (blueprintOrId: CustomFurnitureBlueprint | string) => void;
  placeCustomBuildInRoom: (name: string, spec: CustomFurnitureSpec, blueprintId?: string) => void;
  updateCustomBuildOnItem: (itemId: string | number, name: string, spec: CustomFurnitureSpec, blueprintId?: string) => void;
  setUnderlayPanelOpen: (open: boolean) => void;
  setUnderlayTool: (tool: UnderlayTool) => void;
  setUnderlayCalibrationPoints: (points: CalibrationPoints | null) => void;
  setUnderlayImage: (input: UnderlayImageInput) => void;
  setUnderlayPdfPage: (requestedPage: number) => Promise<void>;
  updateUnderlay: (patch: Partial<UnderlayMeta>) => void;
  calibrateUnderlayScale: (realDistanceCm: number) => boolean;
  clearUnderlay: () => void;
  addTracedRoom: (rect: TracedRoomRect, options?: { height?: number; name?: string }) => void;
  setEditMode: (enabled: boolean) => void;
  setMeasureMode: (enabled: boolean) => void;
  addFurniture: (item: Partial<FurnitureItem>) => void;
  addFurnitureToActiveRoom: (item: Partial<FurnitureItem>) => void;
  updateFurniture: (id: string | number, updates: Partial<FurnitureItem> & Record<string, unknown>) => void;
  updateFurniturePrice: (id: string | number, price: number | string) => void;
  beginMove: (itemId: string | number) => void;
  endMove: () => void;
  moveFurniture: (id: string | number, x: number, y: number) => void;
  removeFurniture: (id: string | number) => void;
  clearFurniture: () => void;
  selectOpening: (id: string | number | null) => void;
  getSelectedOpening: () => ArchitecturalOpening | null;
  addOpening: (openingData: Partial<ArchitecturalOpening>) => void;
  addOpeningToActiveRoom: (catalogItem: Partial<ArchitecturalOpening>) => void;
  updateOpening: (id: string | number, updates: Partial<ArchitecturalOpening>) => void;
  beginOpeningMove: (id: string | number) => void;
  endOpeningMove: () => void;
  moveOpening: (id: string | number, target: MoveOpeningTarget) => void;
  removeOpening: (id: string | number) => void;
  addMeasurement: (measurement: Omit<Measurement, 'id'> | Record<string, unknown>) => void;
  removeMeasurement: (id: string | number) => void;
  clearMeasurements: () => void;
  selectFurniture: (id: string | number) => void;
  toggleSelectFurniture: (id: string | number) => void;
  clearSelection: () => void;
  setViewMode: (mode: ViewMode) => void;
  getTotalPrice: () => number;
  rotateFurniture: (id: string | number, axis: 'x' | 'y' | 'z', angle: number) => void;
  groupSelected: () => void;
  ungroupSelected: (id: string | number) => void;
  undo: () => void;
  redo: () => void;
  revertHistoryEntry: (id: string | number) => HistoryMutationResult;
  restoreHistoryEntry: (id: string | number) => HistoryMutationResult;
  deleteHistoryEntry: (id: string | number) => HistoryMutationResult;
  clearHistory: () => HistoryMutationResult;
  getSelectedFurniture: () => FurnitureItem | undefined;
  exportToJSON: () => string;
  importFromJSON: (json: string | Record<string, unknown>) => void;
}

export type PersistedState = Partial<StoreState> & Record<string, unknown>;

export type StoreSliceCreator<TSlice> = StateCreator<StoreState, [], [], TSlice>;
