import type { DocSnapshot } from '../../types/domain';
import {
  getActiveRoom,
  getRoomNameForDimensions,
  getUniqueRoomName,
  normalizeRoom,
  normalizeRoomDimensions,
  placeNewRoom,
} from '../../utils/rooms';
import {
  DEFAULT_PALETTE_ID,
  ROOM_PALETTES,
  isValidHexColor,
  normalizeRoomSurface,
  resolveRoomSurface,
} from '../../utils/palettes';
import { FLOOR_TEXTURES, WALL_TEXTURES } from '../../utils/primitives';
import {
  applyRoomRemoveToDoc,
  applyRoomResizeToDoc,
  applyRoomSurfaceToDoc,
  createDocSnapshot,
  docsEqual,
} from '../../utils/document';
import { HISTORY_ACTIONS } from '../../utils/history';
import {
  INITIAL_DOC,
  buildHistoryEntry,
  commitDocEdit,
  generateId,
  resolveActiveRoomId,
} from '../storeHelpers';
import type { StoreSliceCreator, StoreState } from '../types';

export type RoomsSlice = Pick<
  StoreState,
  | 'rooms'
  | 'activeRoomId'
  | 'roomPaletteId'
  | 'customWallColor'
  | 'customFloorColor'
  | 'floorTextureId'
  | 'wallTextureId'
  | 'floorTextureRepeat'
  | 'wallTextureRepeat'
  | 'setActiveRoom'
  | 'addRoom'
  | 'removeRoom'
  | 'setRoomDimensions'
  | 'setRoomSurface'
  | 'setRoomPalette'
  | 'setCustomWallColor'
  | 'setCustomFloorColor'
  | 'resetRoomPalette'
  | 'resetRoomSurface'
  | 'applyRoomSurfaceToAll'
  | 'setFloorTextureId'
  | 'setWallTextureId'
  | 'setFloorTextureRepeat'
  | 'setWallTextureRepeat'
  | 'addTracedRoom'
>;

export const createRoomsSlice: StoreSliceCreator<RoomsSlice> = (set, get) => ({
  rooms: INITIAL_DOC.rooms,
  activeRoomId: INITIAL_DOC.rooms[0]?.id ?? null,
  roomPaletteId: DEFAULT_PALETTE_ID,
  customWallColor: null,
  customFloorColor: null,
  floorTextureId: 'hardwood',
  wallTextureId: 'plaster',
  floorTextureRepeat: 3,
  wallTextureRepeat: 2,

  setActiveRoom: (roomId) => set((state) => (
    state.rooms.some((room) => room.id === roomId) ? { activeRoomId: roomId } : state
  )),

  addRoom: (direction = 'right', options = {}) => set((state) => {
    const active = getActiveRoom(state.rooms, state.activeRoomId);
    const dims = normalizeRoomDimensions(
      {
        width: options.width ?? active?.width ?? 500,
        height: options.depth ?? active?.depth ?? 400,
        height3D: options.height ?? active?.height ?? 270,
      },
      active
        ? { width: active.width, height: active.depth, height3D: active.height }
        : {}
    );
    const position = placeNewRoom(
      state.rooms,
      { width: dims.roomWidth, depth: dims.roomHeight },
      direction
    );
    const presetName = getRoomNameForDimensions(
      dims.roomWidth,
      dims.roomHeight,
      dims.roomHeight3D
    );
    const requestedName =
      typeof options.name === 'string' && options.name.trim()
        ? options.name.trim()
        : presetName;
    const name = getUniqueRoomName(requestedName, state.rooms);
    let id = options.id != null ? options.id : `room-${generateId()}`;
    if (state.rooms.some((room) => room.id === id)) id = `room-${generateId()}`;

    const room = normalizeRoom({
      id,
      name,
      x: position.x,
      y: position.y,
      width: dims.roomWidth,
      depth: dims.roomHeight,
      height: dims.roomHeight3D,
    }, state.rooms.length);

    const nextDoc: DocSnapshot = {
      ...createDocSnapshot(state),
      rooms: [...state.rooms, room],
    };
    const entry = buildHistoryEntry(
      HISTORY_ACTIONS.ADD_ROOM,
      '🏠',
      `Added room ${room.name} (${room.width} × ${room.depth} × ${room.height} cm)`,
      { room }
    );
    return commitDocEdit(state, nextDoc, entry, { activeRoomId: room.id });
  }),

  removeRoom: (roomId) => set((state) => {
    const targetId = roomId ?? state.activeRoomId;
    if (state.rooms.length <= 1 || !targetId) return state;
    const target = state.rooms.find((room) => room.id === targetId);
    if (!target) return state;

    const before = createDocSnapshot(state);
    const nextDoc = applyRoomRemoveToDoc(before, targetId);
    if (docsEqual(before, nextDoc)) return state;

    const entry = buildHistoryEntry(
      HISTORY_ACTIONS.REMOVE_ROOM,
      '🗑️',
      `Removed room ${target.name}`,
      { roomId: targetId }
    );
    return commitDocEdit(state, nextDoc, entry);
  }),

  setRoomDimensions: (width, height, height3D, name, roomId) => set((state) => {
    const targetId = resolveActiveRoomId(state.rooms, roomId ?? state.activeRoomId);
    if (!targetId) return state;
    const target = state.rooms.find((room) => room.id === targetId);
    if (!target) return state;

    const before = createDocSnapshot(state);
    const nextDoc = applyRoomResizeToDoc(before, {
      roomId: targetId,
      width,
      height,
      height3D,
      name,
    });
    if (docsEqual(before, nextDoc)) return state;

    const resized = nextDoc.rooms.find((room) => room.id === targetId) || target;
    const dimsText = `${resized.width} × ${resized.depth} × ${resized.height} cm`;
    const label = state.rooms.length > 1
      ? (target.name !== resized.name
          ? `Resized ${target.name} → ${resized.name} (${dimsText})`
          : `Resized ${resized.name} (${dimsText})`)
      : `Resized room → ${resized.name} (${dimsText})`;
    const entry = buildHistoryEntry(HISTORY_ACTIONS.RESIZE_ROOM, '🏠', label, {
      roomId: targetId,
      width: resized.width,
      height: resized.depth,
      height3D: resized.height,
      name: resized.name,
    });
    return commitDocEdit(state, nextDoc, entry);
  }),

  setRoomSurface: (roomId, surfacePatch, actionLabel = null, coalesceTopic = null) => set((state) => {
    const targetId = resolveActiveRoomId(state.rooms, roomId ?? state.activeRoomId);
    if (!targetId) return state;
    const target = state.rooms.find((r) => r.id === targetId);
    if (!target) return state;

    const before = createDocSnapshot(state);
    const nextDoc = applyRoomSurfaceToDoc(before, targetId, surfacePatch);

    const defaultMirror: Partial<StoreState> = {};
    if (state.rooms.length === 1 && surfacePatch && typeof surfacePatch === 'object') {
      if (surfacePatch.paletteId !== undefined) defaultMirror.roomPaletteId = surfacePatch.paletteId;
      if (surfacePatch.wallColor !== undefined) defaultMirror.customWallColor = surfacePatch.wallColor;
      if (surfacePatch.floorColor !== undefined) defaultMirror.customFloorColor = surfacePatch.floorColor;
      if (surfacePatch.floorTextureId !== undefined) defaultMirror.floorTextureId = surfacePatch.floorTextureId;
      if (surfacePatch.wallTextureId !== undefined) defaultMirror.wallTextureId = surfacePatch.wallTextureId;
      if (surfacePatch.floorTextureRepeat !== undefined) defaultMirror.floorTextureRepeat = surfacePatch.floorTextureRepeat;
      if (surfacePatch.wallTextureRepeat !== undefined) defaultMirror.wallTextureRepeat = surfacePatch.wallTextureRepeat;
    } else if (state.rooms.length === 1 && surfacePatch === null) {
      defaultMirror.customWallColor = null;
      defaultMirror.customFloorColor = null;
    }

    if (docsEqual(before, nextDoc)) {
      return Object.keys(defaultMirror).length > 0 ? defaultMirror : state;
    }

    const label = actionLabel || `Updated finish · ${target.name}`;
    const entry = buildHistoryEntry(
      HISTORY_ACTIONS.UPDATE_ROOM_SURFACE,
      '🎨',
      label,
      {
        roomId: targetId,
        surface: surfacePatch,
        ...(coalesceTopic ? { coalesceKey: `surface:${targetId}:${coalesceTopic}` } : {}),
      }
    );
    return {
      ...commitDocEdit(state, nextDoc, entry),
      ...defaultMirror,
    };
  }),

  setRoomPalette: (paletteId, roomId) => {
    const preset = ROOM_PALETTES.find((p) => p.id === paletteId);
    if (!preset) return;
    get().setRoomSurface(
      roomId,
      { paletteId, wallColor: null, floorColor: null },
      `Applied ${preset.name} palette`
    );
  },

  setCustomWallColor: (color, roomId) => {
    if (color === null) {
      get().setRoomSurface(roomId, { wallColor: null }, 'Reset wall color');
      return;
    }
    if (isValidHexColor(color)) {
      get().setRoomSurface(
        roomId,
        { wallColor: color.trim().toLowerCase() },
        'Changed wall color',
        'wallColor'
      );
    }
  },

  setCustomFloorColor: (color, roomId) => {
    if (color === null) {
      get().setRoomSurface(roomId, { floorColor: null }, 'Reset floor color');
      return;
    }
    if (isValidHexColor(color)) {
      get().setRoomSurface(
        roomId,
        { floorColor: color.trim().toLowerCase() },
        'Changed floor color',
        'floorColor'
      );
    }
  },

  resetRoomPalette: (roomId) => {
    get().setRoomSurface(roomId, { wallColor: null, floorColor: null }, 'Reset custom colors');
  },

  resetRoomSurface: (roomId) => {
    get().setRoomSurface(roomId, null, 'Reset room surfaces to defaults');
  },

  applyRoomSurfaceToAll: (sourceRoomId) => set((state) => {
    const targetId = resolveActiveRoomId(state.rooms, sourceRoomId ?? state.activeRoomId);
    const sourceRoom = state.rooms.find((r) => r.id === targetId) || state.rooms[0];
    if (!sourceRoom) return state;

    const resolved = resolveRoomSurface(
      sourceRoom,
      {
        roomPaletteId: state.roomPaletteId,
        customWallColor: state.customWallColor,
        customFloorColor: state.customFloorColor,
        floorTextureId: state.floorTextureId,
        wallTextureId: state.wallTextureId,
        floorTextureRepeat: state.floorTextureRepeat,
        wallTextureRepeat: state.wallTextureRepeat,
      },
      'day',
      state.customTextures
    );
    const uniformSurface = normalizeRoomSurface({
      paletteId: resolved.paletteId,
      wallColor: sourceRoom.surface?.wallColor !== undefined
        ? sourceRoom.surface.wallColor
        : (resolved.isCustomColors ? resolved.wallBase : null),
      floorColor: sourceRoom.surface?.floorColor !== undefined
        ? sourceRoom.surface.floorColor
        : (resolved.isCustomColors ? resolved.floorBase : null),
      floorTextureId: resolved.floorTextureId,
      wallTextureId: resolved.wallTextureId,
      floorTextureRepeat: resolved.floorTextureRepeat,
      wallTextureRepeat: resolved.wallTextureRepeat,
    });

    const updates = state.rooms.map((r) => ({ roomId: r.id, surface: uniformSurface }));
    const before = createDocSnapshot(state);
    let nextDoc = before;
    for (const u of updates) {
      nextDoc = applyRoomSurfaceToDoc(nextDoc, u.roomId, u.surface);
    }

    const defaultUpdates: Partial<StoreState> = {
      roomPaletteId: resolved.paletteId,
      customWallColor: uniformSurface?.wallColor ?? null,
      customFloorColor: uniformSurface?.floorColor ?? null,
      floorTextureId: resolved.floorTextureId,
      wallTextureId: resolved.wallTextureId,
      floorTextureRepeat: resolved.floorTextureRepeat,
      wallTextureRepeat: resolved.wallTextureRepeat,
    };

    if (docsEqual(before, nextDoc)) return defaultUpdates;

    const entry = buildHistoryEntry(
      HISTORY_ACTIONS.UPDATE_ROOM_SURFACE,
      '🎨',
      `Applied ${sourceRoom.name} finish to all rooms`,
      { updates }
    );
    return {
      ...commitDocEdit(state, nextDoc, entry),
      ...defaultUpdates,
    };
  }),

  setFloorTextureId: (textureId, roomId) => {
    if (typeof textureId !== 'string') return;
    const validBuiltIn = FLOOR_TEXTURES.some((t) => t.id === textureId);
    const validCustom = textureId.startsWith('custom:') &&
      get().customTextures.some((c) => `custom:${c.id}` === textureId);
    if (validBuiltIn || validCustom) {
      get().setRoomSurface(roomId, { floorTextureId: textureId }, 'Changed floor texture');
    }
  },

  setWallTextureId: (textureId, roomId) => {
    if (typeof textureId !== 'string') return;
    const validBuiltIn = WALL_TEXTURES.some((t) => t.id === textureId);
    const validCustom = textureId.startsWith('custom:') &&
      get().customTextures.some((c) => `custom:${c.id}` === textureId);
    if (validBuiltIn || validCustom) {
      get().setRoomSurface(roomId, { wallTextureId: textureId }, 'Changed wall texture');
    }
  },

  setFloorTextureRepeat: (repeat, roomId) => {
    const next = Number(repeat);
    if (!Number.isFinite(next)) return;
    const clamped = Math.max(0.5, Math.min(10, Math.round(next * 2) / 2));
    get().setRoomSurface(roomId, { floorTextureRepeat: clamped }, 'Adjusted floor texture scale', 'floorRepeat');
  },

  setWallTextureRepeat: (repeat, roomId) => {
    const next = Number(repeat);
    if (!Number.isFinite(next)) return;
    const clamped = Math.max(0.5, Math.min(10, Math.round(next * 2) / 2));
    get().setRoomSurface(roomId, { wallTextureRepeat: clamped }, 'Adjusted wall texture scale', 'wallRepeat');
  },

  addTracedRoom: (rect, options = {}) => set((state) => {
    if (!rect || typeof rect !== 'object') return state;
    const active = getActiveRoom(state.rooms, state.activeRoomId);
    const height = Number(options.height) || active?.height || 270;
    const presetName = getRoomNameForDimensions(rect.width, rect.depth, height);
    const requestedName =
      typeof options.name === 'string' && options.name.trim()
        ? options.name.trim()
        : (presetName === 'Custom Room' ? `Room ${state.rooms.length + 1}` : presetName);
    const name = getUniqueRoomName(requestedName, state.rooms);
    const room = normalizeRoom({
      id: `room-${generateId()}`,
      name,
      x: rect.x,
      y: rect.y,
      width: rect.width,
      depth: rect.depth,
      height,
    }, state.rooms.length);

    const nextDoc: DocSnapshot = {
      ...createDocSnapshot(state),
      rooms: [...state.rooms, room],
    };
    const entry = buildHistoryEntry(
      HISTORY_ACTIONS.ADD_ROOM,
      '🏠',
      `Traced ${room.name} (${room.width} × ${room.depth} cm)`,
      { room }
    );
    return commitDocEdit(state, nextDoc, entry, { activeRoomId: room.id });
  }),
});
