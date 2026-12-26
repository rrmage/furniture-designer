import type { StoreSliceCreator, StoreState } from '../types';

export type EnvironmentSlice = Pick<
  StoreState,
  | 'viewMode'
  | 'renderMode'
  | 'lightingMode'
  | 'shadowsEnabled'
  | 'sunIntensity'
  | 'ambientIntensity'
  | 'sunAzimuth'
  | 'sunElevation'
  | 'shadowSoftness'
  | 'shadowIntensity'
  | 'snapToGrid'
  | 'smartSnap'
  | 'gridSize'
  | 'showDimensions'
  | 'showErgonomics'
  | 'animateSelection'
  | 'activeSnapGuides'
  | 'walkthroughMode'
  | 'eyeHeight'
  | 'setRenderMode'
  | 'setLightingMode'
  | 'setShadowsEnabled'
  | 'setSunIntensity'
  | 'setAmbientIntensity'
  | 'setSunAzimuth'
  | 'setSunElevation'
  | 'setShadowSoftness'
  | 'setShadowIntensity'
  | 'applyLightingPreset'
  | 'resetLightingSettings'
  | 'setSnapToGrid'
  | 'setSmartSnap'
  | 'setShowDimensions'
  | 'setShowErgonomics'
  | 'setAnimateSelection'
  | 'setActiveSnapGuides'
  | 'setGridSize'
  | 'setWalkthroughMode'
  | 'setEyeHeight'
  | 'setViewMode'
>;

export const createEnvironmentSlice: StoreSliceCreator<EnvironmentSlice> = (set) => ({
  viewMode: '3d',
  renderMode: 'schematic',
  lightingMode: 'day',
  shadowsEnabled: true,
  sunIntensity: 1.0,
  ambientIntensity: 1.0,
  sunAzimuth: 38,
  sunElevation: 52,
  shadowSoftness: 3,
  shadowIntensity: 1.0,
  snapToGrid: false,
  smartSnap: true,
  gridSize: 10,
  showDimensions: true,
  showErgonomics: false,
  animateSelection: false,
  activeSnapGuides: [],
  walkthroughMode: false,
  eyeHeight: 165,

  setRenderMode: (mode) => set({ renderMode: mode }),

  setLightingMode: (mode) => set({ lightingMode: mode === 'evening' ? 'evening' : 'day' }),

  setShadowsEnabled: (enabled) => set({ shadowsEnabled: Boolean(enabled) }),

  setSunIntensity: (value) => {
    const next = Number(value);
    if (!Number.isFinite(next)) return;
    set({ sunIntensity: Math.max(0, Math.min(2.5, Math.round(next * 100) / 100)) });
  },

  setAmbientIntensity: (value) => {
    const next = Number(value);
    if (!Number.isFinite(next)) return;
    set({ ambientIntensity: Math.max(0.2, Math.min(2, Math.round(next * 100) / 100)) });
  },

  setSunAzimuth: (value) => {
    const next = Number(value);
    if (!Number.isFinite(next)) return;
    set({ sunAzimuth: Math.max(-180, Math.min(180, Math.round(next))) });
  },

  setSunElevation: (value) => {
    const next = Number(value);
    if (!Number.isFinite(next)) return;
    set({ sunElevation: Math.max(15, Math.min(85, Math.round(next))) });
  },

  setShadowSoftness: (value) => {
    const next = Number(value);
    if (!Number.isFinite(next)) return;
    set({ shadowSoftness: Math.max(0, Math.min(8, Math.round(next * 2) / 2)) });
  },

  setShadowIntensity: (value) => {
    const next = Number(value);
    if (!Number.isFinite(next)) return;
    set({ shadowIntensity: Math.max(0.25, Math.min(1.5, Math.round(next * 100) / 100)) });
  },

  applyLightingPreset: (preset) => {
    if (!preset || typeof preset !== 'object') return;
    set({
      lightingMode: preset.lightingMode === 'evening' ? 'evening' : 'day',
      sunIntensity: preset.sunIntensity ?? 1.0,
      ambientIntensity: preset.ambientIntensity ?? 1.0,
      sunAzimuth: preset.sunAzimuth ?? 38,
      sunElevation: preset.sunElevation ?? 52,
      shadowSoftness: preset.shadowSoftness ?? 3,
      shadowIntensity: preset.shadowIntensity ?? 1.0,
    });
  },

  resetLightingSettings: () => set({
    sunIntensity: 1.0,
    ambientIntensity: 1.0,
    sunAzimuth: 38,
    sunElevation: 52,
    shadowSoftness: 3,
    shadowIntensity: 1.0,
    shadowsEnabled: true,
  }),

  setSnapToGrid: (enabled) => set({ snapToGrid: Boolean(enabled) }),

  setSmartSnap: (enabled) => set({ smartSnap: Boolean(enabled), activeSnapGuides: [] }),

  setShowDimensions: (enabled) => set({ showDimensions: Boolean(enabled) }),

  setShowErgonomics: (enabled) => set({ showErgonomics: Boolean(enabled) }),

  setAnimateSelection: (enabled) => set({ animateSelection: Boolean(enabled) }),

  setActiveSnapGuides: (guides) => set({ activeSnapGuides: guides }),

  setGridSize: (size) => {
    const next = Math.round(Number(size));
    if (!Number.isFinite(next)) return;
    set({ gridSize: Math.max(1, Math.min(100, next)) });
  },

  setWalkthroughMode: (enabled) => set(() => (
    enabled
      ? {
          walkthroughMode: true,
          viewMode: '3d',
          editMode: false,
          measureMode: false,
          underlayTool: 'none',
          selectedId: null,
          selectedIds: [],
          selectedOpeningId: null,
        }
      : { walkthroughMode: false }
  )),

  setEyeHeight: (height) => {
    const next = Math.round(Number(height));
    if (!Number.isFinite(next)) return;
    set({ eyeHeight: Math.max(80, Math.min(220, next)) });
  },

  setViewMode: (mode) => set((state) => ({
    viewMode: mode,
    measureMode: mode === '3d' ? false : state.measureMode,
    underlayTool: mode === '3d' ? 'none' : state.underlayTool,
    walkthroughMode: mode === '2d' ? false : state.walkthroughMode,
  })),
});
