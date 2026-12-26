import type {
  CustomFurnitureBlueprint,
  CustomFurnitureSpec,
  CustomModelEntry,
  CustomTextureEntry,
  Room,
} from '../../types/domain';
import {
  DEFAULT_EXPLODE_SETTINGS,
  cloneCustomSpec,
  computeCustomBuildSummary,
  createBlueprintFromSpec,
  normalizeCustomBuildParts,
} from '../../utils/customFurniture';
import {
  deleteModelRecord,
  deleteTextureRecord,
  isIndexedDBAvailable,
  putModelRecord,
  putTextureRecord,
} from '../../utils/idb';
import { generateId } from '../storeHelpers';
import type { StoreSliceCreator, StoreState } from '../types';

export type AssetsSlice = Pick<
  StoreState,
  | 'customTextures'
  | 'customModels'
  | 'customBlueprints'
  | 'builderOpen'
  | 'builderEditingItemId'
  | 'builderEditingBlueprintId'
  | 'explodedItemId'
  | 'explodeSettings'
  | 'materialStudioOpen'
  | 'materialStudioTarget'
  | 'addCustomTexture'
  | 'updateCustomTexture'
  | 'removeCustomTexture'
  | 'openMaterialStudio'
  | 'closeMaterialStudio'
  | 'addCustomModel'
  | 'removeCustomModel'
  | 'addCustomModelToRoom'
  | 'openFurnitureBuilder'
  | 'closeFurnitureBuilder'
  | 'setExplodedItemId'
  | 'setExplodeSettings'
  | 'resetExplodeSettings'
  | 'saveCustomBlueprint'
  | 'removeCustomBlueprint'
  | 'addCustomBlueprintToRoom'
  | 'placeCustomBuildInRoom'
  | 'updateCustomBuildOnItem'
>;

export const createAssetsSlice: StoreSliceCreator<AssetsSlice> = (set, get) => ({
  customTextures: [],
  customModels: [],
  customBlueprints: [],
  builderOpen: false,
  builderEditingItemId: null,
  builderEditingBlueprintId: null,
  explodedItemId: null,
  explodeSettings: DEFAULT_EXPLODE_SETTINGS,
  materialStudioOpen: false,
  materialStudioTarget: 'furniture',

  addCustomTexture: ({ name, dataUrl, category, wrapMode, defaultRoughness, defaultMetalness, defaultBumpScale, defaultRepeat }) => {
    if (!dataUrl || typeof dataUrl !== 'string') return null;
    const entry: CustomTextureEntry = {
      id: `tex-${generateId()}`,
      name: (typeof name === 'string' && name.trim() ? name.trim() : 'Custom Pattern').slice(0, 32),
      dataUrl,
      createdAt: Date.now(),
      ...(category ? { category } : {}),
      ...(wrapMode ? { wrapMode } : {}),
      ...(defaultRoughness !== undefined ? { defaultRoughness } : {}),
      ...(defaultMetalness !== undefined ? { defaultMetalness } : {}),
      ...(defaultBumpScale !== undefined ? { defaultBumpScale } : {}),
      ...(defaultRepeat !== undefined ? { defaultRepeat } : {}),
    };
    set((state) => ({
      customTextures: [entry, ...state.customTextures].slice(0, 100),
    }));
    if (isIndexedDBAvailable()) {
      putTextureRecord(entry).catch((err) => {
        console.warn('Failed to persist custom texture in IndexedDB:', err);
      });
    }
    return entry;
  },

  updateCustomTexture: (id, patch) => {
    let updated: CustomTextureEntry | null = null;
    set((state) => ({
      customTextures: state.customTextures.map((tex) => {
        if (tex.id !== id) return tex;
        updated = {
          ...tex,
          ...patch,
          ...(patch.name !== undefined
            ? { name: (String(patch.name).trim() || tex.name).slice(0, 32) }
            : {}),
        };
        return updated;
      }),
    }));
    if (updated && isIndexedDBAvailable()) {
      putTextureRecord(updated).catch((err) => {
        console.warn('Failed to update custom texture in IndexedDB:', err);
      });
    }
  },

  openMaterialStudio: (target) => set((state) => ({
    materialStudioOpen: true,
    materialStudioTarget: target || (state.selectedId != null ? 'furniture' : 'floor'),
  })),

  closeMaterialStudio: () => set({ materialStudioOpen: false }),

  removeCustomTexture: (id) => {
    set((state) => {
      const customKey = `custom:${id}`;
      const stripRoomTex = (room: Room): Room => {
        if (!room.surface) return room;
        const nextSurf = { ...room.surface };
        let modified = false;
        if (nextSurf.floorTextureId === customKey) {
          delete nextSurf.floorTextureId;
          modified = true;
        }
        if (nextSurf.wallTextureId === customKey) {
          delete nextSurf.wallTextureId;
          modified = true;
        }
        if (!modified) return room;
        if (Object.keys(nextSurf).length === 0) {
          const { surface: _r, ...rest } = room;
          return rest;
        }
        return { ...room, surface: nextSurf };
      };
      return {
        customTextures: state.customTextures.filter((t) => t.id !== id),
        floorTextureId: state.floorTextureId === customKey ? 'hardwood' : state.floorTextureId,
        wallTextureId: state.wallTextureId === customKey ? 'plaster' : state.wallTextureId,
        rooms: state.rooms.map(stripRoomTex),
        furniture: state.furniture.map((item) => {
          if (item.customTextureId !== id) return item;
          const { customTextureId: _removed, ...rest } = item;
          return rest;
        }),
      };
    });
    if (isIndexedDBAvailable()) {
      deleteTextureRecord(id).catch((err) => {
        console.warn('Failed to delete custom texture from IndexedDB:', err);
      });
    }
  },

  addCustomModel: ({ name, blob, defaultWidth, defaultDepth, defaultHeight, price, meshCount, sizeBytes }) => {
    if (!(blob instanceof Blob)) return null;
    const entry: CustomModelEntry = {
      id: `model-${generateId()}`,
      name: (typeof name === 'string' && name.trim() ? name.trim() : 'Custom 3D Model').slice(0, 40),
      defaultWidth: Math.max(5, Math.min(1200, Math.round(Number(defaultWidth) || 80))),
      defaultDepth: Math.max(5, Math.min(1200, Math.round(Number(defaultDepth) || 80))),
      defaultHeight: Math.max(5, Math.min(1200, Math.round(Number(defaultHeight) || 80))),
      price: Math.max(0, Number(price) || 0),
      meshCount: Math.max(1, Number(meshCount) || 1),
      sizeBytes: Number(sizeBytes) || blob.size || 0,
      createdAt: Date.now(),
      blob,
    };
    set((state) => ({
      customModels: [entry, ...state.customModels].slice(0, 60),
    }));
    if (isIndexedDBAvailable()) {
      putModelRecord(entry).catch((err) => {
        console.warn('Failed to persist custom 3D model in IndexedDB:', err);
      });
    }
    return entry;
  },

  removeCustomModel: (id) => {
    import('../../utils/customModels')
      .then((m) => m.disposeCachedModel(id))
      .catch(() => {});
    set((state) => ({
      customModels: state.customModels.filter((m) => m.id !== id),
    }));
    if (isIndexedDBAvailable()) {
      deleteModelRecord(id).catch((err) => {
        console.warn('Failed to delete custom 3D model from IndexedDB:', err);
      });
    }
  },

  addCustomModelToRoom: (modelOrId) => {
    const state = get();
    const entry = typeof modelOrId === 'string'
      ? state.customModels.find((m) => m.id === modelOrId)
      : modelOrId;
    if (!entry) return;
    state.addFurnitureToActiveRoom({
      type: 'custom-model',
      customModelId: entry.id,
      name: entry.name,
      width: entry.defaultWidth,
      depth: entry.defaultDepth,
      height: entry.defaultHeight,
      price: entry.price || 0,
      color: '#cbd5e1',
      useOriginalMaterial: true,
    });
  },

  openFurnitureBuilder: (opts = {}) => set({
    builderOpen: true,
    builderEditingItemId: opts.itemId ?? null,
    builderEditingBlueprintId: opts.blueprintId ?? null,
  }),

  closeFurnitureBuilder: () => set({
    builderOpen: false,
    builderEditingItemId: null,
    builderEditingBlueprintId: null,
  }),

  setExplodedItemId: (itemId) => set({ explodedItemId: itemId }),

  setExplodeSettings: (patch) => set((state) => ({
    explodeSettings: {
      ...state.explodeSettings,
      ...patch,
    },
  })),

  resetExplodeSettings: () => set({ explodeSettings: { ...DEFAULT_EXPLODE_SETTINGS } }),

  saveCustomBlueprint: (name, spec, existingId) => {
    const bp = createBlueprintFromSpec(name, spec, existingId);
    set((state) => {
      const exists = state.customBlueprints.some((b) => b.id === bp.id);
      const customBlueprints: CustomFurnitureBlueprint[] = exists
        ? state.customBlueprints.map((b) => (b.id === bp.id ? { ...bp, createdAt: b.createdAt } : b))
        : [bp, ...state.customBlueprints];
      return { customBlueprints };
    });
    return bp;
  },

  removeCustomBlueprint: (id) => set((state) => ({
    customBlueprints: state.customBlueprints.filter((b) => b.id !== id),
  })),

  addCustomBlueprintToRoom: (blueprintOrId) => {
    const state = get();
    const bp = typeof blueprintOrId === 'string'
      ? state.customBlueprints.find((b) => b.id === blueprintOrId)
      : blueprintOrId;
    if (!bp) return;
    const primaryColor = bp.spec.parts[0]?.color || '#c49a6c';
    state.addFurnitureToActiveRoom({
      type: 'custom-build',
      name: bp.name,
      width: bp.width,
      depth: bp.depth,
      height: bp.height,
      price: bp.price,
      color: primaryColor,
      customBuild: {
        ...cloneCustomSpec(bp.spec),
        blueprintId: bp.id,
      },
    });
  },

  placeCustomBuildInRoom: (name, spec, blueprintId) => {
    const normalizedParts = normalizeCustomBuildParts(spec.parts);
    const cleanSpec: CustomFurnitureSpec = {
      ...spec,
      ...(blueprintId ? { blueprintId } : {}),
      parts: normalizedParts,
      joints: spec.joints.map((j) => ({ ...j })),
      showFasteners: spec.showFasteners !== false,
    };
    const summary = computeCustomBuildSummary(cleanSpec);
    const primaryColor = cleanSpec.parts[0]?.color || '#c49a6c';
    get().addFurnitureToActiveRoom({
      type: 'custom-build',
      name: name.trim() || 'Custom Furniture',
      width: summary.bounds.width,
      depth: summary.bounds.depth,
      height: summary.bounds.height,
      price: summary.totalCost,
      color: primaryColor,
      customBuild: cleanSpec,
    });
  },

  updateCustomBuildOnItem: (itemId, name, spec, blueprintId) => {
    const normalizedParts = normalizeCustomBuildParts(spec.parts);
    const cleanSpec: CustomFurnitureSpec = {
      ...spec,
      ...(blueprintId ? { blueprintId } : {}),
      parts: normalizedParts,
      joints: spec.joints.map((j) => ({ ...j })),
      showFasteners: spec.showFasteners !== false,
    };
    const summary = computeCustomBuildSummary(cleanSpec);
    const primaryColor = cleanSpec.parts[0]?.color || '#c49a6c';
    get().updateFurniture(itemId, {
      name: name.trim() || 'Custom Furniture',
      width: summary.bounds.width,
      depth: summary.bounds.depth,
      height: summary.bounds.height,
      price: summary.totalCost,
      color: primaryColor,
      customBuild: cleanSpec,
    });
  },
});
