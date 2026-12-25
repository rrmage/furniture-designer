// Predefined interior design color palettes for walls, floors, trim, and ceilings.

export const DEFAULT_PALETTE_ID = 'classic-warm';

export const ROOM_PALETTES = Object.freeze([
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

export const isValidHexColor = (value) =>
  typeof value === 'string' && HEX_COLOR_RE.test(value.trim());

const hexToRgb = (hex) => {
  const clean = isValidHexColor(hex) ? hex.trim() : '#cccccc';
  return {
    r: parseInt(clean.slice(1, 3), 16),
    g: parseInt(clean.slice(3, 5), 16),
    b: parseInt(clean.slice(5, 7), 16),
  };
};

const rgbToHex = (r, g, b) => {
  const toByte = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
};

export const mixHexColors = (hexA, hexB, weight = 0.5) => {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weight));
  return rgbToHex(
    a.r + (b.r - a.r) * w,
    a.g + (b.g - a.g) * w,
    a.b + (b.b - a.b) * w
  );
};

export const getColorLuminance = (hex) => {
  const { r, g, b } = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b;
};

export const getPaletteById = (id) =>
  ROOM_PALETTES.find((p) => p.id === id) || ROOM_PALETTES[0];

/**
 * Resolve active wall, floor, trim, and ceiling colors for a given lighting mode,
 * incorporating optional custom wall/floor hex overrides.
 */
export const resolveRoomPalette = ({
  paletteId = DEFAULT_PALETTE_ID,
  customWallColor = null,
  customFloorColor = null,
  lightingMode = 'day',
} = {}) => {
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

export const normalizeRoomSurface = (raw) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};

  if (typeof raw.paletteId === 'string' && ROOM_PALETTES.some((p) => p.id === raw.paletteId)) {
    out.paletteId = raw.paletteId;
  }
  if (raw.wallColor === null) {
    out.wallColor = null;
  } else if (isValidHexColor(raw.wallColor)) {
    out.wallColor = raw.wallColor.trim().toLowerCase();
  }
  if (raw.floorColor === null) {
    out.floorColor = null;
  } else if (isValidHexColor(raw.floorColor)) {
    out.floorColor = raw.floorColor.trim().toLowerCase();
  }
  if (typeof raw.floorTextureId === 'string' && raw.floorTextureId.trim()) {
    out.floorTextureId = raw.floorTextureId.trim();
  }
  if (typeof raw.wallTextureId === 'string' && raw.wallTextureId.trim()) {
    out.wallTextureId = raw.wallTextureId.trim();
  }
  if (raw.floorTextureRepeat !== undefined && Number.isFinite(Number(raw.floorTextureRepeat))) {
    out.floorTextureRepeat = Math.max(1, Math.min(8, Math.round(Number(raw.floorTextureRepeat) * 2) / 2));
  }
  if (raw.wallTextureRepeat !== undefined && Number.isFinite(Number(raw.wallTextureRepeat))) {
    out.wallTextureRepeat = Math.max(1, Math.min(6, Math.round(Number(raw.wallTextureRepeat) * 2) / 2));
  }

  return Object.keys(out).length > 0 ? out : null;
};

/**
 * Resolve effective colors, palette and textures for a specific room,
 * falling back to project defaults when a room doesn't override them.
 */
export const resolveRoomSurface = (
  room,
  defaults = {},
  lightingMode = 'day',
  customTextures = [],
  builtInFloorIds = null,
  builtInWallIds = null
) => {
  const s = room?.surface && typeof room.surface === 'object' ? room.surface : {};
  const paletteId = s.paletteId && ROOM_PALETTES.some((p) => p.id === s.paletteId)
    ? s.paletteId
    : (defaults.roomPaletteId || DEFAULT_PALETTE_ID);

  // If the room overrides the palette preset without specifying a custom color,
  // don't bleed a project-wide customWallColor/customFloorColor into it unless the
  // room explicitly sets one or inherits the palette too.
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

  const isCustomValid = (texId) =>
    typeof texId === 'string' &&
    texId.startsWith('custom:') &&
    Array.isArray(customTextures) &&
    customTextures.some((t) => `custom:${t?.id}` === texId);

  const validateTexId = (candidate, fallback, builtInSet) => {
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

