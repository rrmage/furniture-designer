import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { normalizeRotation } from '../utils/rotation'
import {
  clampItemToRooms,
  clampRulerMeasurementsToRooms,
  findRoomPlacement,
  getActiveRoom,
  getRoomNameForDimensions,
  getUniqueRoomName,
  isItemInsideRooms,
  normalizeRoom,
  normalizeRoomDimensions,
  normalizeRooms,
  placeNewRoom,
  roomsFromLegacy,
} from '../utils/rooms'
import { formatDistance } from '../utils/measure'
import {
  applyRoomRemoveToDoc,
  applyRoomResizeToDoc,
  createDocSnapshot,
  docsEqual,
  normalizeItem,
  normalizeMeasurementData,
} from '../utils/document'
import {
  HISTORY_ACTIONS,
  HISTORY_STATUS,
  MAX_HISTORY_ENTRIES,
  appendHistoryEntry,
  getRedoEntry,
  getUndoEntry,
  normalizeDocSnapshot,
  normalizeHistoryEntry,
  replayHistory,
  trimHistory,
} from '../utils/history'

let lastId = 0
const generateId = () => {
  const now = Date.now()
  lastId = now > lastId ? now : lastId + 1
  return lastId
}

// Active drag transaction (used to group all live drag moves into one edit).
let activeMove = null

const INITIAL_DOC = {
  rooms: roomsFromLegacy({
    roomName: 'Medium Room',
    roomWidth: 500,
    roomHeight: 400,
    roomHeight3D: 270,
  }),
  furniture: [],
  measurements: [],
}

// Validate and normalise the measurement list of a project.
const normalizeMeasurements = (list, furniture) => {
  if (!Array.isArray(list)) return []
  const itemIds = new Set(furniture.map(item => item.id))
  const usedIds = new Set()

  const result = []
  for (const raw of list) {
    let normalized = normalizeMeasurementData(raw)
    if (!normalized) continue
    if (normalized.type === 'furniture' && (!itemIds.has(normalized.itemA) || !itemIds.has(normalized.itemB))) {
      continue
    }
    if (normalized.id == null || usedIds.has(normalized.id)) {
      normalized = { ...normalized, id: generateId() }
    }
    usedIds.add(normalized.id)
    result.push(normalized)
  }
  return result
}

const resolveActiveRoomId = (rooms, preferred) => {
  const list = Array.isArray(rooms) ? rooms : []
  if (list.length === 0) return null
  return list.some(room => room.id === preferred) ? preferred : list[0].id
}

const shiftItems = (items, dx, dy) =>
  items.map(item => ({ ...item, x: item.x + dx, y: item.y + dy }))

const itemsFitRooms = (items, dx, dy, rooms) => {
  if (!Array.isArray(rooms) || rooms.length === 0) return true
  return items.every(item =>
    isItemInsideRooms({ ...item, x: item.x + dx, y: item.y + dy }, rooms)
  )
}

// Shift an item (or its whole group) while keeping every footprint inside the
// union of the rooms. Furniture can slide across borders between adjacent rooms.
const clampTranslation = (items, dx, dy, rooms) => {
  if (items.length === 0 || !Array.isArray(rooms) || rooms.length === 0) {
    return { dx: 0, dy: 0 }
  }
  if (itemsFitRooms(items, dx, dy, rooms)) return { dx, dy }

  const maxStep = (baseItems, stepX, stepY) => {
    if (stepX === 0 && stepY === 0) return 1
    if (itemsFitRooms(baseItems, stepX, stepY, rooms)) return 1
    let lo = 0
    let hi = 1
    for (let i = 0; i < 16; i += 1) {
      const mid = (lo + hi) / 2
      if (itemsFitRooms(baseItems, stepX * mid, stepY * mid, rooms)) lo = mid
      else hi = mid
    }
    return lo
  }

  // Resolve X first, then let the group slide along Y (and vice versa when
  // the target is blocked by a wall or a gap in the floor plan).
  const tx = dx === 0 ? 1 : maxStep(items, dx, 0)
  const xShift = dx * tx
  const movedX = xShift === 0 ? items : shiftItems(items, xShift, 0)
  const ty = dy === 0 ? 1 : maxStep(movedX, 0, dy)
  const yShift = dy * ty
  return { dx: xShift, dy: yShift }
}

const toHistoryFields = (updates) => {
  const fields = {}
  for (const [key, value] of Object.entries(updates || {})) {
    if (value === undefined || value === null) {
      fields[key] = null
    } else if (typeof value === 'object') {
      fields[key] = { ...value }
    } else {
      fields[key] = value
    }
  }
  return fields
}

const describeItemUpdate = (name, fields) => {
  const keys = Object.keys(fields)
  if (keys.some(key => ['width', 'depth', 'height'].includes(key))) {
    const dims = ['width', 'depth', 'height']
      .filter(key => keys.includes(key))
      .map(key => key[0].toUpperCase() + key.slice(1))
    return {
      icon: '📐',
      label: `Resized ${name} (${dims.join(', ').toLowerCase()})`,
    }
  }
  if (keys.includes('rotation')) {
    return { icon: '🔄', label: `Rotated ${name}` }
  }
  if (keys.includes('material') && fields.material !== null) {
    return { icon: '🎨', label: `Changed material of ${name}` }
  }
  if (keys.includes('color')) {
    return { icon: '🎨', label: `Changed color of ${name}` }
  }
  return { icon: '✏️', label: `Edited ${name}` }
}

const buildHistoryEntry = (action, icon, label, payload = {}) => ({
  id: generateId(),
  action,
  icon,
  label,
  ...payload,
})

// Keep the selection valid for a document produced by replay / undo.
const selectionForDoc = (state, doc, extras = {}) => {
  const ids = new Set(doc.furniture.map(item => item.id))
  const selectedIds = (extras.selectedIds ?? state.selectedIds).filter(id => ids.has(id))
  let selectedId = extras.selectedId !== undefined ? extras.selectedId : state.selectedId
  if (selectedId != null && !ids.has(selectedId)) selectedId = null
  if (
    selectedId == null &&
    extras.selectedId === undefined &&
    selectedIds.length > 0
  ) {
    selectedId = selectedIds[selectedIds.length - 1]
  }
  return { selectedId, selectedIds }
}

// Record a document edit in the history and update the document fields.
const commitDocEdit = (state, nextDoc, entry, extras = {}) => {
  const { base, entries } = appendHistoryEntry(
    state.historyBase,
    state.historyEntries,
    entry
  )
  const selection = selectionForDoc(state, nextDoc, extras)
  const activeRoomId = resolveActiveRoomId(
    nextDoc.rooms,
    extras.activeRoomId !== undefined ? extras.activeRoomId : state.activeRoomId
  )
  return {
    ...nextDoc,
    activeRoomId,
    historyBase: base,
    historyEntries: entries,
    ...selection,
  }
}

const applyReplayResult = (state, base, entries) => {
  const { doc } = replayHistory(base, entries)
  const selection = selectionForDoc(state, doc)
  const activeRoomId = resolveActiveRoomId(doc.rooms, state.activeRoomId)
  return {
    ...doc,
    activeRoomId,
    historyBase: base,
    historyEntries: entries,
    ...selection,
  }
}

// Add one item to the document (clamped into the rooms) as one history edit.
const addItemToState = (state, item) => {
  const newItem = normalizeItem({
    x: 0,
    y: 0,
    width: 50,
    depth: 50,
    height: 50,
    ...item,
    id: generateId(),
    rotation: normalizeRotation(item.rotation),
  })

  // Keep the new item inside the room layout (including rotations)
  newItem.x = Number(newItem.x) || 0
  newItem.y = Number(newItem.y) || 0
  const placed = clampItemToRooms(newItem, state.rooms)

  const nextDoc = {
    ...createDocSnapshot(state),
    furniture: [...state.furniture, placed],
  }
  const entry = buildHistoryEntry(
    HISTORY_ACTIONS.ADD_ITEM,
    '➕',
    `Added ${placed.name}`,
    { item: placed }
  )
  return commitDocEdit(state, nextDoc, entry, {
    selectedId: placed.id,
    selectedIds: [placed.id],
  })
}

// How many later, still-applied edits that used to have an effect stopped
// having one because an earlier edit was reverted/removed.
const countLaterSkipped = (oldEntries, beforeResults, afterResults, targetIndex) => {
  let count = 0
  for (let i = targetIndex + 1; i < oldEntries.length; i += 1) {
    const entry = oldEntries[i]
    if (entry.status !== HISTORY_STATUS.APPLIED) continue
    const was = beforeResults?.[entry.id]?.effective
    const isNow = afterResults?.[entry.id]?.effective
    if (was && !isNow) count += 1
  }
  return count
}

export const useStore = create(
  persist(
    (set, get) => ({
      // Rooms (positions and sizes in world centimetres) and the active room
      rooms: INITIAL_DOC.rooms,
      activeRoomId: INITIAL_DOC.rooms[0].id,

      // Furniture items
      furniture: [],
      selectedId: null,
      selectedIds: [], // Multi-selection (for grouping)

      // Measurements (ruler lines and furniture-to-furniture gaps)
      measurements: [],

      // Undo/redo history
      historyBase: INITIAL_DOC,
      historyEntries: [],
      interactionActive: false, // true while dragging (history actions pause)
      draggingIds: [], // ids of the item(s) currently being dragged (not persisted)

      // View mode
      viewMode: '3d', // '2d' or '3d'
      renderMode: 'schematic', // 'schematic' or 'realistic'
      lightingMode: 'day', // 'day' or 'evening'
      shadowsEnabled: true, // Soft ambient & directional shadows
      snapToGrid: false, // Snap dragged/dropped furniture to grid lines
      gridSize: 10, // Grid cell spacing in centimetres
      walkthroughMode: false, // First-person eye-level VR walkthrough inside rooms
      eyeHeight: 165, // Camera height in cm (120 seated, 165 standing)
      editMode: false, // Edit mode for dragging/transforming items
      measureMode: false, // Ruler / furniture distance mode (2D only)

      // Actions
      setActiveRoom: (roomId) => set((state) => (
        state.rooms.some(room => room.id === roomId) ? { activeRoomId: roomId } : state
      )),

      // Add a room flush against one side of the current layout. New rooms
      // copy the active room's dimensions unless overridden.
      addRoom: (direction = 'right', options = {}) => set((state) => {
        const active = getActiveRoom(state.rooms, state.activeRoomId)
        const dims = normalizeRoomDimensions(
          {
            width: options.width ?? active?.width ?? 500,
            height: options.depth ?? active?.depth ?? 400,
            height3D: options.height ?? active?.height ?? 270,
          },
          active
            ? { width: active.width, height: active.depth, height3D: active.height }
            : {}
        )
        const position = placeNewRoom(
          state.rooms,
          { width: dims.roomWidth, depth: dims.roomHeight },
          direction
        )
        const presetName = getRoomNameForDimensions(
          dims.roomWidth,
          dims.roomHeight,
          dims.roomHeight3D
        )
        const requestedName =
          typeof options.name === 'string' && options.name.trim()
            ? options.name.trim()
            : presetName
        const name = getUniqueRoomName(requestedName, state.rooms)
        let id = options.id != null ? options.id : `room-${generateId()}`
        if (state.rooms.some(room => room.id === id)) id = `room-${generateId()}`

        const room = normalizeRoom({
          id,
          name,
          x: position.x,
          y: position.y,
          width: dims.roomWidth,
          depth: dims.roomHeight,
          height: dims.roomHeight3D,
        }, state.rooms.length)

        const nextDoc = {
          ...createDocSnapshot(state),
          rooms: [...state.rooms, room],
        }
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.ADD_ROOM,
          '🏠',
          `Added room ${room.name} (${room.width} × ${room.depth} × ${room.height} cm)`,
          { room }
        )
        return commitDocEdit(state, nextDoc, entry, { activeRoomId: room.id })
      }),

      // Remove one room with the furniture inside it. At least one room stays.
      removeRoom: (roomId) => set((state) => {
        const targetId = roomId ?? state.activeRoomId
        if (state.rooms.length <= 1) return state
        const target = state.rooms.find(room => room.id === targetId)
        if (!target) return state

        const before = createDocSnapshot(state)
        const nextDoc = applyRoomRemoveToDoc(before, targetId)
        if (docsEqual(before, nextDoc)) return state

        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.REMOVE_ROOM,
          '🗑️',
          `Removed room ${target.name}`,
          { roomId: targetId }
        )
        return commitDocEdit(state, nextDoc, entry)
      }),

      // Resize one room (the active room by default), keep furniture inside the
      // layout and keep ruler annotations inside the floor plan. Neighbouring
      // rooms are pushed away when growth would otherwise overlap them.
      setRoomDimensions: (width, height, height3D, name, roomId) => set((state) => {
        const targetId = resolveActiveRoomId(state.rooms, roomId ?? state.activeRoomId)
        const target = state.rooms.find(room => room.id === targetId)
        if (!target) return state

        const before = createDocSnapshot(state)
        const nextDoc = applyRoomResizeToDoc(before, {
          roomId: targetId,
          width,
          height,
          height3D,
          name,
        })
        if (docsEqual(before, nextDoc)) return state

        const resized = nextDoc.rooms.find(room => room.id === targetId) || target
        const dimsText = `${resized.width} × ${resized.depth} × ${resized.height} cm`
        const label = state.rooms.length > 1
          ? (target.name !== resized.name
              ? `Resized ${target.name} → ${resized.name} (${dimsText})`
              : `Resized ${resized.name} (${dimsText})`)
          : `Resized room → ${resized.name} (${dimsText})`
        const entry = buildHistoryEntry(HISTORY_ACTIONS.RESIZE_ROOM, '🏠', label, {
          roomId: targetId,
          width: resized.width,
          height: resized.depth,
          height3D: resized.height,
          name: resized.name,
        })
        return commitDocEdit(state, nextDoc, entry)
      }),

      setRenderMode: (mode) => set({ renderMode: mode }),

      setLightingMode: (mode) => set({ lightingMode: mode === 'evening' ? 'evening' : 'day' }),

      setShadowsEnabled: (enabled) => set({ shadowsEnabled: Boolean(enabled) }),

      setSnapToGrid: (enabled) => set({ snapToGrid: Boolean(enabled) }),

      setGridSize: (size) => {
        const next = Math.round(Number(size));
        if (!Number.isFinite(next)) return;
        set({ gridSize: Math.max(1, Math.min(100, next)) });
      },

      setWalkthroughMode: (enabled) => set((state) => (
        enabled
          ? {
              walkthroughMode: true,
              viewMode: '3d',
              editMode: false,
              measureMode: false,
              selectedId: null,
              selectedIds: [],
            }
          : { walkthroughMode: false }
      )),

      setEyeHeight: (height) => {
        const next = Math.round(Number(height));
        if (!Number.isFinite(next)) return;
        set({ eyeHeight: Math.max(80, Math.min(220, next)) });
      },

      // Edit mode and measure mode are mutually exclusive.
      setEditMode: (enabled) => set((state) => ({
        editMode: enabled,
        ...(enabled ? { measureMode: false, walkthroughMode: false } : {}),
      })),

      // Measuring happens on the 2D floor plan, so enabling it switches to 2D.
      setMeasureMode: (enabled) => set((state) => (
        enabled
          ? {
              measureMode: true,
              viewMode: '2d',
              editMode: false,
              walkthroughMode: false,
              selectedId: null,
              selectedIds: [],
            }
          : { measureMode: false }
      )),

      addFurniture: (item) => set((state) => addItemToState(state, item)),

      // Add an item without a drop position (clicking a catalog card): put it
      // in the active room, as close to the centre as a free spot allows.
      addFurnitureToActiveRoom: (item) => set((state) => {
        const room = getActiveRoom(state.rooms, state.activeRoomId) || state.rooms[0]
        if (!room) return state
        const spot = findRoomPlacement(room, item, state.furniture)
        return addItemToState(state, {
          ...item,
          x: spot.x,
          y: spot.y,
          rotation: { x: 0, y: 0, z: 0 },
        })
      }),

      updateFurniture: (id, updates) => set((state) => {
        const previous = state.furniture.find(item => item.id === id)
        if (!previous) return state

        let next = { ...previous, ...updates }
        // Drop keys explicitly cleared by the update (e.g. `material: undefined`
        // when a custom color replaces the texture) so the live document matches
        // what is replayed from history.
        for (const key of Object.keys(updates || {})) {
          if (updates[key] === undefined) delete next[key]
        }
        if (updates.rotation !== undefined) {
          next.rotation = normalizeRotation(next.rotation)
        }
        if (['width', 'depth', 'height', 'rotation', 'x', 'y'].some(key => key in updates)) {
          next = clampItemToRooms(next, state.rooms)
        }
        if (JSON.stringify(previous) === JSON.stringify(next)) return state

        const nextDoc = {
          ...createDocSnapshot(state),
          furniture: state.furniture.map(item => (item.id === id ? next : item)),
        }
        const fields = toHistoryFields(updates)
        const { icon, label } = describeItemUpdate(previous.name || 'item', fields)
        const keys = Object.keys(updates).sort().join(',')
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.UPDATE_ITEM,
          icon,
          label,
          {
            itemId: id,
            fields,
            coalesceKey: `item:${id}:${keys}`,
          }
        )
        return commitDocEdit(state, nextDoc, entry)
      }),

      updateFurniturePrice: (id, price) => set((state) => {
        const previous = state.furniture.find(item => item.id === id)
        if (!previous) return state
        const newPrice = parseFloat(price) || 0
        if (previous.price === newPrice) return state

        const nextDoc = {
          ...createDocSnapshot(state),
          furniture: state.furniture.map(item =>
            item.id === id ? { ...item, price: newPrice } : item
          ),
        }
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.UPDATE_ITEM,
          '💰',
          `Changed price of ${previous.name || 'item'}`,
          {
            itemId: id,
            fields: { price: newPrice },
            coalesceKey: `item:${id}:price`,
          }
        )
        return commitDocEdit(state, nextDoc, entry)
      }),

      // ---- Drag transaction: many live moves -> one history entry ----
      beginMove: (itemId) => {
        if (activeMove) get().endMove()
        const state = get()
        const item = state.furniture.find(i => i.id === itemId)
        if (!item) return

        const moving = item.groupId != null
          ? state.furniture.filter(i => i.groupId === item.groupId)
          : [item]
        activeMove = {
          before: new Map(moving.map(i => [i.id, { x: i.x, y: i.y }])),
        }
        set({ interactionActive: true, draggingIds: moving.map(i => i.id) })
      },

      endMove: () => {
        const state = get()
        const transaction = activeMove
        activeMove = null

        if (!transaction) {
          if (state.interactionActive || state.draggingIds.length > 0) {
            set({ interactionActive: false, draggingIds: [] })
          }
          return
        }

        const moves = []
        for (const [id, start] of transaction.before.entries()) {
          const item = state.furniture.find(i => i.id === id)
          if (item && (item.x !== start.x || item.y !== start.y)) {
            moves.push({ id, x: item.x, y: item.y })
          }
        }
        if (moves.length === 0) {
          set({ interactionActive: false, draggingIds: [] })
          return
        }

        const first = state.furniture.find(i => i.id === moves[0].id)
        const label = moves.length > 1
          ? `Moved ${moves.length} items`
          : `Moved ${first?.name || 'item'}`
        const entry = buildHistoryEntry(HISTORY_ACTIONS.MOVE_ITEMS, '✥', label, { moves })
        const { base, entries } = appendHistoryEntry(
          state.historyBase,
          state.historyEntries,
          entry
        )
        set({
          historyBase: base,
          historyEntries: entries,
          interactionActive: false,
          draggingIds: [],
        })
      },

      // Move an item; if it belongs to a group, the whole group moves.
      moveFurniture: (id, x, y) => set((state) => {
        const item = state.furniture.find(i => i.id === id)
        if (!item) return state

        const moving = item.groupId != null
          ? state.furniture.filter(i => i.groupId === item.groupId)
          : [item]
        const movingIds = new Set(moving.map(i => i.id))
        const beforeById = new Map(moving.map(i => [i.id, i]))

        const { dx, dy } = clampTranslation(
          moving,
          x - item.x,
          y - item.y,
          state.rooms
        )

        let changed = false
        const furniture = state.furniture.map(i => {
          if (!movingIds.has(i.id)) return i
          const nextX = Math.round(i.x + dx)
          const nextY = Math.round(i.y + dy)
          if (nextX !== i.x || nextY !== i.y) changed = true
          return { ...i, x: nextX, y: nextY }
        })
        if (!changed) return state

        const nextDoc = { ...createDocSnapshot(state), furniture }

        // Live moves during a mouse drag are recorded as one edit in endMove().
        if (activeMove) return nextDoc

        const moves = []
        for (const i of furniture) {
          if (!movingIds.has(i.id)) continue
          const before = beforeById.get(i.id)
          if (before && (before.x !== i.x || before.y !== i.y)) {
            moves.push({ id: i.id, x: i.x, y: i.y })
          }
        }
        const label = moves.length > 1
          ? `Moved ${moves.length} items`
          : `Moved ${item.name || 'item'}`
        const entry = buildHistoryEntry(HISTORY_ACTIONS.MOVE_ITEMS, '✥', label, {
          moves,
          itemId: id,
          coalesceKey: `move:${id}`,
        })
        return commitDocEdit(state, nextDoc, entry)
      }),

      removeFurniture: (id) => set((state) => {
        const item = state.furniture.find(i => i.id === id)
        if (!item) return state

        const nextDoc = {
          ...createDocSnapshot(state),
          furniture: state.furniture.filter(i => i.id !== id),
          measurements: state.measurements.filter(m =>
            !(m.type === 'furniture' && (m.itemA === id || m.itemB === id))
          ),
        }
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.REMOVE_ITEM,
          '🗑️',
          `Removed ${item.name || 'item'}`,
          { itemId: id }
        )
        return commitDocEdit(state, nextDoc, entry)
      }),

      clearFurniture: () => set((state) => {
        if (state.furniture.length === 0) return state
        const nextDoc = {
          ...createDocSnapshot(state),
          furniture: [],
          // Ruler annotations are independent of furniture; gaps are not.
          measurements: state.measurements.filter(m => m.type === 'ruler'),
        }
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.CLEAR_FURNITURE,
          '🧹',
          'Cleared all furniture'
        )
        return commitDocEdit(state, nextDoc, entry)
      }),

      addMeasurement: (measurement) => set((state) => {
        const normalized = normalizeMeasurementData({
          ...measurement,
          id: generateId(),
        })
        if (!normalized) return state
        if (normalized.type === 'furniture') {
          const ids = new Set(state.furniture.map(item => item.id))
          if (!ids.has(normalized.itemA) || !ids.has(normalized.itemB)) return state
          if (normalized.itemA === normalized.itemB) return state
        }

        const nextDoc = {
          ...createDocSnapshot(state),
          measurements: [...state.measurements, normalized],
        }
        const isRuler = normalized.type === 'ruler'
        const itemA = isRuler ? null : state.furniture.find(i => i.id === normalized.itemA)
        const itemB = isRuler ? null : state.furniture.find(i => i.id === normalized.itemB)
        const label = isRuler
          ? `Added ruler (${formatDistance(Math.hypot(normalized.x2 - normalized.x1, normalized.y2 - normalized.y1))})`
          : `Measured gap: ${itemA?.name || 'item'} ↔ ${itemB?.name || 'item'}`
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.ADD_MEASUREMENT,
          isRuler ? '📏' : '📐',
          label,
          { measurement: normalized }
        )
        return commitDocEdit(state, nextDoc, entry)
      }),

      removeMeasurement: (id) => set((state) => {
        const target = state.measurements.find(m => m.id === id)
        if (!target) return state

        const nextDoc = {
          ...createDocSnapshot(state),
          measurements: state.measurements.filter(m => m.id !== id),
        }
        let label = 'Removed measurement'
        if (target.type === 'ruler') {
          label = 'Removed ruler measurement'
        } else {
          const itemA = state.furniture.find(i => i.id === target.itemA)
          const itemB = state.furniture.find(i => i.id === target.itemB)
          label = `Removed gap: ${itemA?.name || 'item'} ↔ ${itemB?.name || 'item'}`
        }
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.REMOVE_MEASUREMENT,
          '➖',
          label,
          { measurementId: id }
        )
        return commitDocEdit(state, nextDoc, entry)
      }),

      clearMeasurements: () => set((state) => {
        if (state.measurements.length === 0) return state
        const nextDoc = { ...createDocSnapshot(state), measurements: [] }
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.CLEAR_MEASUREMENTS,
          '🧹',
          'Cleared all measurements'
        )
        return commitDocEdit(state, nextDoc, entry)
      }),

      selectFurniture: (id) => set((state) => {
        const item = state.furniture.find(i => i.id === id)
        if (!item) return { selectedId: null, selectedIds: [] }
        const selectedIds = item.groupId != null
          ? state.furniture.filter(i => i.groupId === item.groupId).map(i => i.id)
          : [id]
        return { selectedId: id, selectedIds }
      }),

      toggleSelectFurniture: (id) => set((state) => {
        const item = state.furniture.find(i => i.id === id)
        if (!item) return state

        const targetIds = item.groupId != null
          ? state.furniture.filter(i => i.groupId === item.groupId).map(i => i.id)
          : [id]
        const allSelected = targetIds.every(tid => state.selectedIds.includes(tid))
        const selectedIds = allSelected
          ? state.selectedIds.filter(sid => !targetIds.includes(sid))
          : Array.from(new Set([...state.selectedIds, ...targetIds]))

        return {
          selectedIds,
          selectedId: selectedIds.includes(state.selectedId)
            ? state.selectedId
            : (selectedIds[selectedIds.length - 1] ?? null),
        }
      }),

      clearSelection: () => set({ selectedId: null, selectedIds: [] }),

      setViewMode: (mode) => set((state) => ({
        viewMode: mode,
        // The ruler works on the 2D floor plan only.
        measureMode: mode === '3d' ? false : state.measureMode,
        walkthroughMode: mode === '2d' ? false : state.walkthroughMode,
      })),

      getTotalPrice: () => {
        const state = get()
        return state.furniture.reduce((total, item) => total + (item.price || 0), 0)
      },

      // Rotate furniture in 3D (and keep it inside the room)
      rotateFurniture: (id, axis, angle) => set((state) => {
        const item = state.furniture.find(i => i.id === id)
        if (!item) return state

        const rotation = normalizeRotation(item.rotation)
        const nextRotation = {
          ...rotation,
          [axis]: (rotation[axis] || 0) + angle,
        }
        const rotated = clampItemToRooms(
          { ...item, rotation: nextRotation },
          state.rooms
        )
        if (JSON.stringify(rotated) === JSON.stringify(item)) return state

        const nextDoc = {
          ...createDocSnapshot(state),
          furniture: state.furniture.map(i => (i.id === id ? rotated : i)),
        }
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.UPDATE_ITEM,
          '🔄',
          `Rotated ${item.name || 'item'} (${String(axis).toUpperCase()} ${angle > 0 ? '+' : ''}${angle}°)`,
          {
            itemId: id,
            fields: { rotation: nextRotation },
            coalesceKey: `item:${id}:rotation`,
          }
        )
        return commitDocEdit(state, nextDoc, entry)
      }),

      // Group selected items (keeps their current positions)
      groupSelected: () => set((state) => {
        const existingIds = new Set(state.furniture.map(item => item.id))
        const ids = Array.from(new Set(state.selectedIds.filter(id => existingIds.has(id))))
        if (ids.length < 2) return state

        const groupId = generateId()
        const idSet = new Set(ids)
        const nextDoc = {
          ...createDocSnapshot(state),
          furniture: state.furniture.map(item =>
            idSet.has(item.id) ? { ...item, groupId } : item
          ),
        }
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.GROUP_ITEMS,
          '🔗',
          `Grouped ${ids.length} items`,
          { ids, groupId }
        )
        return commitDocEdit(state, nextDoc, entry)
      }),

      // Ungroup items (keeps their current positions)
      ungroupSelected: (id) => set((state) => {
        const item = state.furniture.find(i => i.id === id)
        if (!item?.groupId) return state
        const groupId = item.groupId
        const members = state.furniture.filter(i => i.groupId === groupId)

        const nextDoc = {
          ...createDocSnapshot(state),
          furniture: state.furniture.map(i => {
            if (i.groupId !== groupId) return i
            const { groupId: _removed, ...rest } = i
            return rest
          }),
        }
        const entry = buildHistoryEntry(
          HISTORY_ACTIONS.UNGROUP_ITEMS,
          '✂️',
          members.length > 1
            ? `Ungrouped ${members.length} items`
            : `Ungrouped ${item.name || 'item'}`,
          { groupId }
        )
        return commitDocEdit(state, nextDoc, entry)
      }),

      // ---- Undo / Redo & selective history ----
      undo: () => set((state) => {
        if (state.interactionActive) return state
        // Skip applied edits that currently have no effect (for example edits
        // to an item whose "add" was reverted) so Undo always changes something.
        const { results } = replayHistory(state.historyBase, state.historyEntries)
        const target = getUndoEntry(state.historyEntries, results)
        if (!target) return state
        const entries = state.historyEntries.map(entry =>
          entry.id === target.id
            ? { ...entry, status: HISTORY_STATUS.UNDONE }
            : entry
        )
        return applyReplayResult(state, state.historyBase, entries)
      }),

      redo: () => set((state) => {
        if (state.interactionActive) return state
        const target = getRedoEntry(state.historyEntries)
        if (!target) return state
        const entries = state.historyEntries.map(entry =>
          entry.id === target.id
            ? { ...entry, status: HISTORY_STATUS.APPLIED }
            : entry
        )
        return applyReplayResult(state, state.historyBase, entries)
      }),

      // Undo only this edit, keeping all other edits. Later edits are replayed
      // on top of the document without it.
      revertHistoryEntry: (id) => {
        const state = get()
        if (state.interactionActive) return { ok: false, reason: 'busy' }
        const targetIndex = state.historyEntries.findIndex(
          entry => entry.id === id && entry.status === HISTORY_STATUS.APPLIED
        )
        if (targetIndex < 0) return { ok: false, reason: 'not-found' }

        const beforeDoc = createDocSnapshot(state)
        const beforeResults = replayHistory(state.historyBase, state.historyEntries).results
        const nextEntries = state.historyEntries
          .filter(entry => entry.status !== HISTORY_STATUS.UNDONE)
          .map(entry =>
            entry.id === id
              ? { ...entry, status: HISTORY_STATUS.REVERTED }
              : entry
          )
        const { doc, results } = replayHistory(state.historyBase, nextEntries)
        const selection = selectionForDoc(state, doc)
        set({
          ...doc,
          activeRoomId: resolveActiveRoomId(doc.rooms, state.activeRoomId),
          historyBase: state.historyBase,
          historyEntries: nextEntries,
          ...selection,
        })
        return {
          ok: true,
          changed: !docsEqual(beforeDoc, doc),
          laterSkipped: countLaterSkipped(state.historyEntries, beforeResults, results, targetIndex),
        }
      },

      // Apply a previously reverted edit again (other edits stay in place).
      restoreHistoryEntry: (id) => {
        const state = get()
        if (state.interactionActive) return { ok: false, reason: 'busy' }
        const targetIndex = state.historyEntries.findIndex(
          entry => entry.id === id && entry.status === HISTORY_STATUS.REVERTED
        )
        if (targetIndex < 0) return { ok: false, reason: 'not-found' }

        const beforeDoc = createDocSnapshot(state)
        const beforeResults = replayHistory(state.historyBase, state.historyEntries).results
        const nextEntries = state.historyEntries
          .filter(entry => entry.status !== HISTORY_STATUS.UNDONE)
          .map(entry =>
            entry.id === id
              ? { ...entry, status: HISTORY_STATUS.APPLIED }
              : entry
          )
        const { doc, results } = replayHistory(state.historyBase, nextEntries)
        const selection = selectionForDoc(state, doc)
        set({
          ...doc,
          activeRoomId: resolveActiveRoomId(doc.rooms, state.activeRoomId),
          historyBase: state.historyBase,
          historyEntries: nextEntries,
          ...selection,
        })
        return {
          ok: true,
          changed: !docsEqual(beforeDoc, doc),
          laterSkipped: countLaterSkipped(state.historyEntries, beforeResults, results, targetIndex),
        }
      },

      // Remove a single entry. Removing an applied entry also reverts its
      // effect; removing an undone/reverted entry only cleans up the list.
      deleteHistoryEntry: (id) => {
        const state = get()
        if (state.interactionActive) return { ok: false, reason: 'busy' }
        const targetIndex = state.historyEntries.findIndex(entry => entry.id === id)
        if (targetIndex < 0) return { ok: false, reason: 'not-found' }
        const target = state.historyEntries[targetIndex]

        if (target.status !== HISTORY_STATUS.APPLIED) {
          const nextEntries = state.historyEntries.filter(entry => entry.id !== id)
          set({ historyEntries: nextEntries })
          return {
            ok: true,
            changed: false,
            laterSkipped: 0,
            removedOnly: true,
            status: target.status,
          }
        }

        const beforeDoc = createDocSnapshot(state)
        const beforeResults = replayHistory(state.historyBase, state.historyEntries).results
        const nextEntries = state.historyEntries.filter(
          entry => entry.status !== HISTORY_STATUS.UNDONE && entry.id !== id
        )
        const { doc, results } = replayHistory(state.historyBase, nextEntries)
        const selection = selectionForDoc(state, doc)
        set({
          ...doc,
          activeRoomId: resolveActiveRoomId(doc.rooms, state.activeRoomId),
          historyBase: state.historyBase,
          historyEntries: nextEntries,
          ...selection,
        })
        return {
          ok: true,
          changed: !docsEqual(beforeDoc, doc),
          laterSkipped: countLaterSkipped(state.historyEntries, beforeResults, results, targetIndex),
          removedOnly: false,
          status: target.status,
        }
      },

      // Forget the undo/redo history. The current project stays untouched.
      clearHistory: () => {
        const state = get()
        if (state.interactionActive) return { ok: false, reason: 'busy' }
        const doc = createDocSnapshot(state)
        activeMove = null
        set({ historyBase: doc, historyEntries: [] })
        return { ok: true }
      },

      getSelectedFurniture: () => {
        const state = get()
        return state.furniture.find(item => item.id === state.selectedId)
      },

      exportToJSON: () => {
        const state = get()
        const active = getActiveRoom(state.rooms, state.activeRoomId) || state.rooms[0]
        return JSON.stringify({
          version: 2,
          rooms: state.rooms,
          // Legacy single-room block mirrors the active room so older builds
          // can still open the file (they will see that room only).
          room: {
            name: active?.name || 'Room',
            width: active?.width || 500,
            height: active?.depth || 400,
            height3D: active?.height || 270,
          },
          furniture: state.furniture,
          measurements: state.measurements,
        }, null, 2)
      },

      importFromJSON: (json) => {
        const data = typeof json === 'string' ? JSON.parse(json) : json
        if (!data || typeof data !== 'object') {
          throw new Error('Invalid project file')
        }
        if (!Array.isArray(data.furniture)) {
          throw new Error('Invalid project: furniture list is missing')
        }
        const legacyRoom = data.room && typeof data.room === 'object' ? data.room : {}
        const rooms = normalizeRooms(
          Array.isArray(data.rooms) && data.rooms.length > 0 ? data.rooms : null,
          {
            roomName: legacyRoom.name,
            roomWidth: legacyRoom.width,
            roomHeight: legacyRoom.height,
            roomHeight3D: legacyRoom.height3D,
          }
        )

        const furniture = data.furniture
          .filter(item => item && typeof item === 'object')
          .map(normalizeItem)
          .map(item => clampItemToRooms(item, rooms))
        const measurements = clampRulerMeasurementsToRooms(
          normalizeMeasurements(data.measurements, furniture),
          rooms
        )
        const importedDoc = {
          rooms,
          furniture,
          measurements,
        }

        // Import starts a fresh history branch: the previous project becomes
        // the base so the import itself can still be undone / reverted.
        const previousDoc = createDocSnapshot(get())
        activeMove = null
        const entry = {
          id: generateId(),
          action: HISTORY_ACTIONS.REPLACE_PROJECT,
          icon: '📂',
          label: 'Imported project',
          status: HISTORY_STATUS.APPLIED,
          timestamp: Date.now(),
          doc: importedDoc,
        }

        set({
          ...importedDoc,
          activeRoomId: rooms[0]?.id ?? null,
          selectedId: null,
          selectedIds: [],
          measureMode: false,
          interactionActive: false,
          draggingIds: [],
          historyBase: previousDoc,
          historyEntries: [entry],
        })
      }
    }),
    {
      name: 'furniture-designer-project',
      partialize: (state) => ({
        rooms: state.rooms,
        activeRoomId: state.activeRoomId,
        furniture: state.furniture,
        measurements: state.measurements,
        historyBase: state.historyBase,
        historyEntries: state.historyEntries,
      }),
      merge: (persisted, current) => {
        if (!persisted || typeof persisted !== 'object') return current

        // Older saved projects only have roomName/roomWidth/... fields; they
        // become a single room at (0, 0).
        const rooms = normalizeRooms(
          Array.isArray(persisted.rooms) && persisted.rooms.length > 0 ? persisted.rooms : null,
          {
            roomName: persisted.roomName,
            roomWidth: persisted.roomWidth,
            roomHeight: persisted.roomHeight,
            roomHeight3D: persisted.roomHeight3D,
          }
        )
        const furniture = (Array.isArray(persisted.furniture)
          ? persisted.furniture.map(normalizeItem)
          : current.furniture
        ).map(item => clampItemToRooms(item, rooms))
        const measurements = clampRulerMeasurementsToRooms(
          normalizeMeasurements(persisted.measurements, furniture),
          rooms
        )

        const savedDoc = {
          rooms,
          furniture,
          measurements,
        }

        // Restore undo history when it is present and consistent.
        let base = savedDoc
        let entries = []
        let finalDoc = savedDoc
        const storedBase = normalizeDocSnapshot(persisted.historyBase)
        if (storedBase && Array.isArray(persisted.historyEntries)) {
          const usedIds = new Set()
          const normalizedEntries = []
          for (let i = 0; i < persisted.historyEntries.length; i += 1) {
            let entry = normalizeHistoryEntry(
              persisted.historyEntries[i],
              `restored-${i + 1}`
            )
            if (!entry) continue
            if (usedIds.has(entry.id)) {
              entry = { ...entry, id: generateId() }
            }
            usedIds.add(entry.id)
            normalizedEntries.push(entry)
          }

          if (normalizedEntries.length > 0 || docsEqual(storedBase, savedDoc)) {
            const trimmed = trimHistory(storedBase, normalizedEntries, MAX_HISTORY_ENTRIES)
            const replayed = replayHistory(trimmed.base, trimmed.entries)
            base = trimmed.base
            entries = trimmed.entries
            finalDoc = replayed.doc
          }
        }

        return {
          ...current,
          ...finalDoc,
          activeRoomId: resolveActiveRoomId(finalDoc.rooms, persisted.activeRoomId),
          historyBase: base,
          historyEntries: entries,
          interactionActive: false,
          draggingIds: [],
          selectedId: null,
          selectedIds: [],
          viewMode: current.viewMode,
          renderMode: current.renderMode,
          lightingMode: current.lightingMode,
          shadowsEnabled: current.shadowsEnabled,
          snapToGrid: current.snapToGrid,
          gridSize: current.gridSize,
          walkthroughMode: false,
          eyeHeight: current.eyeHeight,
          editMode: current.editMode,
          measureMode: current.measureMode,
        }
      },
    }
  )
)
