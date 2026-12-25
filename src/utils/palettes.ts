import type {
  CustomTextureEntry,
  LightingMode,
  PalettePreset,
  Room,
  RoomSurface,
} from '../types/domain';

// Predefined interior design color palettes for walls, floors, trim, and ceilings.

export const DEFAULT_PALETTE_ID = 'classic-warm';

export const ROOM_PALETTES: readonly PalettePreset[] = Object.freeze([
  {
    id: 'classic-warm',
    name: 'Warm Minimal',
    subtitle: 'Cream plaster & honey oak',
    wallColor: '#eee9e1',
    floorColor: '#c9ae8e',
    baseboardColor: '#dcd6cb',
    ceilingColor: '#f7f5f0',
  },
  {
    id: 'scandinavian',
    name: 'Nordic Birch',
    subtitle: 'Snow white & pale ash',
    wallColor: '#f3f4f2',
    floorColor: '#e2d2b8',
    baseboardColor: '#e6e8ea',
    ceilingColor: '#fafbfa',
  },
  {
    id: 'mid-century',
    name: 'Mid-Century',
    subtitle: 'Alabaster & rich walnut',
    wallColor: '#e8dfd0',
    floorColor: '#8d6241',
    baseboardColor: '#6b4b32',
    ceilingColor: '#f5f1ea',
  },
  {
    id: 'sage-botanical',
    name: 'Sage Retreat',
    subtitle: 'Muted sage & natural oak',
    wallColor: '#c3d1be',
    floorColor: '#c4a682',
    baseboardColor: '#ebe7de',
    ceilingColor: '#f2f4ef',
  },
  {
    id: 'coastal-breeze',
    name: 'Coastal Linen',
    subtitle: 'Mist blue & driftwood',
    wallColor: '#cddce6',
    floorColor: '#d9cbb4',
    baseboardColor: '#f2f4f6',
    ceilingColor: '#f4f7f9',
  },
  {
    id: 'terracotta-clay',
    name: 'Terracotta Sun',
    subtitle: 'Warm clay & sandstone',
    wallColor: '#d9a487',
    floorColor: '#c5a07a',
    baseboardColor: '#efe2d3',
    ceilingColor: '#f8f2eb',
  },
  {
    id: 'modern-slate',
    name: 'Urban Slate',
    subtitle: 'Cool slate & smoked oak',
    wallColor: '#8d99a6',
    floorColor: '#787d82',
    baseboardColor: '#dde1e5',
    ceilingColor: '#eef0f2',
  },
  {
    id: 'moody-espresso',
    name: 'Espresso Study',
    subtitle: 'Deep taupe & dark timber',
    wallColor: '#625b54',
    floorColor: '#5c4332',
    baseboardColor: '#3d312a',
    ceilingColor: '#dfd9d2',
  },
]);

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

export const isValidHexColor = (value: unknown): value is string =>
  typeof value === 'string' && HEX_COLOR_RE.test(value.trim());

const hexToRgb = (hex: string) => {
  const clean = isValidHexColor(hex) ? hex.trim() : '#cccccc';
  return {
    r: parseInt(clean.slice(1, 3), 16),
    g: parseInt(clean.slice(3, 5), 16),
    b: parseInt(clean.slice(5, 7), 16),
  };
};

const rgbToHex = (r: number, g: number, b: number): string => {
  const toByte = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
};

export const mixHexColors = (hexA: string, hexB: string, weight = 0.5): string => {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weight));
  return rgbToHex(
    a.r + (b.r - a.r) * w,
    a.g + (b.g - a.g) * w,
    a.b + (b.b - a.b) * w
  );
};

export const getColorLuminance = (hex: string): number => {
  const { r, g, b } = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b;
};

export const getPaletteById = (id?: string): PalettePreset =>
  ROOM_PALETTES.find((p) => p.id === id) || ROOM_PALETTES[0];

export interface ResolvedPalette {
  id: string;
  name: string;
  isCustom: boolean;
  wallBase: string;
  floorBase: string;
  wallColor: string;
  floorColor: string;
  baseboardColor: string;
  ceilingColor: string;
}

export const resolveRoomPalette = ({
  paletteId = DEFAULT_PALETTE_ID,
  customWallColor = null,
  customFloorColor = null,
  lightingMode = 'day',
}: {
  paletteId?: string;
  customWallColor?: string | null;
  customFloorColor?: string | null;
  lightingMode?: LightingMode;
} = {}): ResolvedPalette => {
  const preset = getPaletteById(paletteId);
  const wallBase = isValidHexColor(customWallColor) ? customWallColor.trim() : preset.wallColor;
  const floorBase = isValidHexColor(customFloorColor) ? customFloorColor.trim() : preset.floorColor;
  const isEvening = lightingMode === 'evening';

  return {
    id: preset.id,
    name: preset.name,
    isCustom: Boolean(isValidHexColor(customWallColor) || isValidHexColor(customFloorColor)),
    wallBase,
    floorBase,
    wallColor: isEvening ? mixHexColors(wallBase, '#3a3530', 0.18) : wallBase,
    floorColor: isEvening ? mixHexColors(floorBase, '#2d241c', 0.2) : floorBase,
    baseboardColor: isEvening
      ? mixHexColors(preset.baseboardColor, '#2e261f', 0.24)
      : preset.baseboardColor,
    ceilingColor: isEvening
      ? mixHexColors(preset.ceilingColor, '#38342e', 0.18)
      : preset.ceilingColor,
  };
};

export const normalizeRoomSurface = (raw: unknown): RoomSurface | null => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const src = raw as Record<string, unknown>;
  const out: RoomSurface = {};

  if (typeof src.paletteId === 'string' && ROOM_PALETTES.some((p) => p.id === src.paletteId)) {
    out.paletteId = src.paletteId;
  }
  if (src.wallColor === null) {
    out.wallColor = null;
  } else if (isValidHexColor(src.wallColor)) {
    out.wallColor = src.wallColor.trim().toLowerCase();
  }
  if (src.floorColor === null) {
    out.floorColor = null;
  } else if (isValidHexColor(src.floorColor)) {
    out.floorColor = src.floorColor.trim().toLowerCase();
  }
  if (typeof src.floorTextureId === 'string' && src.floorTextureId.trim()) {
    out.floorTextureId = src.floorTextureId.trim();
  }
  if (typeof src.wallTextureId === 'string' && src.wallTextureId.trim()) {
    out.wallTextureId = src.wallTextureId.trim();
  }
  if (src.floorTextureRepeat !== undefined && Number.isFinite(Number(src.floorTextureRepeat))) {
    out.floorTextureRepeat = Math.max(1, Math.min(8, Math.round(Number(src.floorTextureRepeat) * 2) / 2));
  }
  if (src.wallTextureRepeat !== undefined && Number.isFinite(Number(src.wallTextureRepeat))) {
    out.wallTextureRepeat = Math.max(1, Math.min(6, Math.round(Number(src.wallTextureRepeat) * 2) / 2));
  }

  return Object.keys(out).length > 0 ? out : null;
};

export interface SurfaceDefaults {
  roomPaletteId?: string;
  customWallColor?: string | null;
  customFloorColor?: string | null;
  floorTextureId?: string;
  wallTextureId?: string;
  floorTextureRepeat?: number;
  wallTextureRepeat?: number;
}

export interface ResolvedRoomSurface {
  paletteId: string;
  palette: ResolvedPalette;
  wallBase: string;
  floorBase: string;
  wallColor: string;
  floorColor: string;
  baseboardColor: string;
  ceilingColor: string;
  isCustomColors: boolean;
  hasOverride: boolean;
  floorTextureId: string;
  wallTextureId: string;
  floorTextureRepeat: number;
  wallTextureRepeat: number;
}

export const resolveRoomSurface = (
  room: Room | null | undefined,
  defaults: SurfaceDefaults = {},
  lightingMode: LightingMode = 'day',
  customTextures: CustomTextureEntry[] = [],
  builtInFloorIds: Set<string> | null = null,
  builtInWallIds: Set<string> | null = null
): ResolvedRoomSurface => {
  const s: RoomSurface = room?.surface && typeof room.surface === 'object' ? room.surface : {};
  const paletteId = s.paletteId && ROOM_PALETTES.some((p) => p.id === s.paletteId)
    ? s.paletteId
    : (defaults.roomPaletteId || DEFAULT_PALETTE_ID);

  const ownsPalette = Boolean(s.paletteId && s.paletteId !== defaults.roomPaletteId);
  const customWallColor = s.wallColor !== undefined
    ? s.wallColor
    : (ownsPalette ? null : (defaults.customWallColor ?? null));
  const customFloorColor = s.floorColor !== undefined
    ? s.floorColor
    : (ownsPalette ? null : (defaults.customFloorColor ?? null));

  const palette = resolveRoomPalette({
    paletteId,
    customWallColor,
    customFloorColor,
    lightingMode,
  });

  const isCustomValid = (texId: unknown): boolean =>
    typeof texId === 'string' &&
    texId.startsWith('custom:') &&
    Array.isArray(customTextures) &&
    customTextures.some((t) => `custom:${t?.id}` === texId);

  const validateTexId = (candidate: unknown, fallback: string, builtInSet: Set<string> | null): string => {
    if (typeof candidate === 'string' && candidate.trim()) {
      if (isCustomValid(candidate)) return candidate;
      if (!candidate.startsWith('custom:') && (!builtInSet || builtInSet.has(candidate))) {
        return candidate;
      }
    }
    return fallback;
  };

  const floorTextureId = validateTexId(
    s.floorTextureId,
    defaults.floorTextureId || 'hardwood',
    builtInFloorIds
  );
  const wallTextureId = validateTexId(
    s.wallTextureId,
    defaults.wallTextureId || 'plaster',
    builtInWallIds
  );

  const floorTextureRepeat = Number.isFinite(Number(s.floorTextureRepeat))
    ? Math.max(1, Math.min(8, Number(s.floorTextureRepeat)))
    : (defaults.floorTextureRepeat ?? 3);

  const wallTextureRepeat = Number.isFinite(Number(s.wallTextureRepeat))
    ? Math.max(1, Math.min(6, Number(s.wallTextureRepeat)))
    : (defaults.wallTextureRepeat ?? 2);

  return {
    paletteId,
    palette,
    wallBase: palette.wallBase,
    floorBase: palette.floorBase,
    wallColor: palette.wallColor,
    floorColor: palette.floorColor,
    baseboardColor: palette.baseboardColor,
    ceilingColor: palette.ceilingColor,
    isCustomColors: palette.isCustom,
    hasOverride: Boolean(room?.surface && Object.keys(room.surface).length > 0),
    floorTextureId,
    wallTextureId,
    floorTextureRepeat,
    wallTextureRepeat,
  };
};
