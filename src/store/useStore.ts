import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createProjectIDBStorage, mergePersistedState } from './idbStorage';
import { createAssetsSlice } from './slices/assetsSlice';
import { createEnvironmentSlice } from './slices/environmentSlice';
import { createFurnitureSlice } from './slices/furnitureSlice';
import { createHistorySlice } from './slices/historySlice';
import { createOpeningsSlice } from './slices/openingsSlice';
import { createRoomsSlice } from './slices/roomsSlice';
import { createUnderlaySlice } from './slices/underlaySlice';
import type { PersistedState, StoreState } from './types';

export type {
  AddRoomOptions,
  HistoryMutationResult,
  LightingPresetInput,
  MoveOpeningTarget,
  StoreState,
  UnderlayImageInput,
} from './types';

export const useStore = create<StoreState>()(
  persist(
    (...args) => ({
      ...createRoomsSlice(...args),
      ...createEnvironmentSlice(...args),
      ...createAssetsSlice(...args),
      ...createUnderlaySlice(...args),
      ...createFurnitureSlice(...args),
      ...createOpeningsSlice(...args),
      ...createHistorySlice(...args),
    }),
    {
      name: 'furniture-designer-project',
      storage: createProjectIDBStorage(),
      partialize: (state): PersistedState => ({
        rooms: state.rooms,
        activeRoomId: state.activeRoomId,
        furniture: state.furniture,
        openings: state.openings,
        measurements: state.measurements,
        roomPaletteId: state.roomPaletteId,
        customWallColor: state.customWallColor,
        customFloorColor: state.customFloorColor,
        floorTextureId: state.floorTextureId,
        wallTextureId: state.wallTextureId,
        floorTextureRepeat: state.floorTextureRepeat,
        wallTextureRepeat: state.wallTextureRepeat,
        smartSnap: state.smartSnap,
        showDimensions: state.showDimensions,
        showErgonomics: state.showErgonomics,
        animateSelection: state.animateSelection,
        customBlueprints: state.customBlueprints,
        explodeSettings: state.explodeSettings,
        underlay: state.underlay,
        historyBase: state.historyBase,
        historyEntries: state.historyEntries,
      }),
      merge: mergePersistedState,
    }
  )
);
