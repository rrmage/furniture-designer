import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Home,
  type LucideIcon,
  Plus,
  Trash2,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store/useStore';
import { ROOM_PRESETS, type RoomPreset } from '../utils/catalog';
import {
  ROOM_DIRECTIONS,
  ROOM_LIMITS,
  type RoomDirection,
  findRoomPreset,
  getActiveRoom,
  getRoomChangeImpact,
  getRoomsBounds,
  getTotalFloorArea,
} from '../utils/rooms';
import {
  StudioAlert,
  StudioButton,
  StudioInput,
  StudioModal,
  StudioSelect,
  StudioSwitch,
} from './ui/StudioPrimitives';
import { type TranslationKey, useI18n } from '../i18n';
import type { Room } from '../types/domain';

type DimensionParseResult =
  | { value: number; error: null }
  | { value: null; error: string };

const parseDimension = (
  raw: string,
  min: number,
  max: number,
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
): DimensionParseResult => {
  if (raw == null || String(raw).trim() === '') {
    return { value: null, error: t('rooms.required') };
  }
  const num = Number(raw);
  if (!Number.isFinite(num)) {
    return { value: null, error: t('rooms.enterNumber') };
  }
  const rounded = Math.round(num);
  if (rounded < min || rounded > max) {
    return { value: null, error: t('rooms.rangeCm', { min, max }) };
  }
  return { value: rounded, error: null };
};

interface DimensionFieldConfig {
  key: 'width' | 'depth' | 'height';
  labelKey: TranslationKey;
  hintKey: TranslationKey;
  min: number;
  max: number;
}

const DIMENSION_FIELDS: DimensionFieldConfig[] = [
  { key: 'width', labelKey: 'rooms.width', hintKey: 'rooms.widthHint', min: ROOM_LIMITS.minSide, max: ROOM_LIMITS.maxSide },
  { key: 'depth', labelKey: 'rooms.depth', hintKey: 'rooms.depthHint', min: ROOM_LIMITS.minSide, max: ROOM_LIMITS.maxSide },
  { key: 'height', labelKey: 'rooms.ceiling', hintKey: 'rooms.ceilingHint', min: ROOM_LIMITS.minHeight, max: ROOM_LIMITS.maxHeight },
];

const DIRECTION_LABEL_KEY: Record<RoomDirection, TranslationKey> = {
  left: 'rooms.attachLeft',
  right: 'rooms.attachRight',
  above: 'rooms.attachAbove',
  below: 'rooms.attachBelow',
};

const DIR_ICON: Record<RoomDirection, LucideIcon> = {
  left: ArrowLeft,
  right: ArrowRight,
  above: ArrowUp,
  below: ArrowDown,
};

interface RoomDraft {
  name: string;
  width: string;
  depth: string;
  height: string;
}

const draftFromRoom = (room: Room | null | undefined): RoomDraft => ({
  name: room?.name || '',
  width: String(room?.width ?? ROOM_LIMITS.defaultWidth),
  depth: String(room?.depth ?? ROOM_LIMITS.defaultDepth),
  height: String(room?.height ?? ROOM_LIMITS.defaultHeight),
});

interface RoomEditorProps {
  show: boolean;
  onHide: () => void;
}

function RoomEditor({ show, onHide }: RoomEditorProps) {
  const {
    rooms, activeRoomId, furniture,
    setRoomDimensions, addRoom, removeRoom, setActiveRoom,
    snapToGrid, setSnapToGrid, gridSize, setGridSize,
  } = useStore(
    useShallow((s) => ({
      rooms: s.rooms,
      activeRoomId: s.activeRoomId,
      furniture: s.furniture,
      setRoomDimensions: s.setRoomDimensions,
      addRoom: s.addRoom,
      removeRoom: s.removeRoom,
      setActiveRoom: s.setActiveRoom,
      snapToGrid: s.snapToGrid,
      setSnapToGrid: s.setSnapToGrid,
      gridSize: s.gridSize,
      setGridSize: s.setGridSize,
    }))
  );

  const t = useI18n((s) => s.t);

  const initialRoom = getActiveRoom(rooms, activeRoomId) || rooms[0];
  const [targetRoomId, setTargetRoomId] = useState<string | null>(initialRoom?.id ?? null);
  const [draft, setDraft] = useState<RoomDraft>(() => draftFromRoom(initialRoom));
  const [addDirection, setAddDirection] = useState<RoomDirection>('right');
  const [addPreset, setAddPreset] = useState('same');

  const targetRoom = rooms.find((room) => room.id === targetRoomId) || initialRoom;

  const parsed = useMemo(() => {
    const width = parseDimension(draft.width, ROOM_LIMITS.minSide, ROOM_LIMITS.maxSide, t);
    const depth = parseDimension(draft.depth, ROOM_LIMITS.minSide, ROOM_LIMITS.maxSide, t);
    const height = parseDimension(draft.height, ROOM_LIMITS.minHeight, ROOM_LIMITS.maxHeight, t);
    const valid = width.value !== null && depth.value !== null && height.value !== null;
    return {
      errors: { width: width.error, depth: depth.error, height: height.error },
      valid,
      values:
        width.value !== null && depth.value !== null && height.value !== null
          ? { width: width.value, depth: depth.value, height: height.value }
          : null,
    };
  }, [draft, t]);

  const matchedPreset = parsed.values
    ? findRoomPreset(parsed.values.width, parsed.values.depth, parsed.values.height)
    : null;
  const previewName = draft.name.trim() || matchedPreset?.name || t('rooms.customRoom');

  const impact = useMemo(() => {
    if (!parsed.values || !targetRoom) return null;
    return getRoomChangeImpact(furniture, rooms, targetRoom.id, parsed.values.width, parsed.values.depth);
  }, [furniture, rooms, targetRoom, parsed]);

  const bounds = useMemo(() => getRoomsBounds(rooms), [rooms]);
  const totalArea = useMemo(() => getTotalFloorArea(rooms), [rooms]);

  const selectRoomForEdit = (room: Room) => {
    setTargetRoomId(room.id);
    setDraft(draftFromRoom(room));
    setActiveRoom(room.id);
  };

  const selectPreset = (preset: RoomPreset) => {
    setDraft((prev) => ({
      ...prev,
      width: String(preset.width),
      depth: String(preset.height),
      height: String(preset.height3D),
      name: !prev.name.trim() || ROOM_PRESETS.some((p) => p.name === prev.name.trim())
        ? preset.name
        : prev.name,
    }));
  };

  const updateField = (key: keyof RoomDraft, value: string) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const resetToCurrent = () => {
    if (targetRoom) setDraft(draftFromRoom(targetRoom));
  };

  const handleApply = () => {
    if (!parsed.values || !targetRoom) return;
    setRoomDimensions(parsed.values.width, parsed.values.depth, parsed.values.height, previewName, targetRoom.id);
    onHide();
  };

  const handleRemove = (room: Room) => {
    if (rooms.length <= 1) return;
    removeRoom(room.id);
    const remaining = rooms.filter((item) => item.id !== room.id);
    const next = remaining.find((item) => item.id === activeRoomId) || remaining[0];
    if (next) {
      setTargetRoomId(next.id);
      setDraft(draftFromRoom(next));
    }
  };

  const handleAddRoom = () => {
    const preset = ROOM_PRESETS.find((p) => p.name === addPreset);
    const active = getActiveRoom(rooms, activeRoomId) || rooms[0];
    const options = preset
      ? { width: preset.width, depth: preset.height, height: preset.height3D, name: preset.name }
      : active
        ? { width: active.width, depth: active.depth, height: active.height, name: active.name }
        : {};
    addRoom(addDirection, options);
    onHide();
  };

  const area = parsed.values ? (parsed.values.width * parsed.values.depth) / 10000 : null;
  const volume = parsed.values
    ? (parsed.values.width * parsed.values.depth * parsed.values.height) / 1000000
    : null;

  let impactMessage = '';
  let impactVariant: 'info' | 'warning' = 'info';
  if (impact && (impact.moved > 0 || impact.shiftedRooms > 0)) {
    const parts: string[] = [];
    if (impact.moved > 0) {
      if (impact.tooLarge > 0) {
        impactVariant = 'warning';
        parts.push(t('rooms.impactTooLarge', { count: impact.tooLarge }));
        const others = impact.moved - impact.tooLarge;
        if (others > 0) parts.push(t('rooms.impactMoreMove', { count: others }));
      } else {
        parts.push(t('rooms.impactMoved', { count: impact.moved }));
      }
    }
    if (impact.shiftedRooms > 0) {
      parts.push(t('rooms.impactShifted', { count: impact.shiftedRooms }));
    }
    impactMessage = parts.join(' ');
  }

  return (
    <StudioModal
      show={show}
      onHide={onHide}
      size="lg"
      title={
        <>
          <Home className="h-4 w-4 text-slate-500" />
          <span>{t('rooms.title')}</span>
        </>
      }
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            {targetRoom
              ? `${targetRoom.name} · ${targetRoom.width}×${targetRoom.depth}×${targetRoom.height} cm`
              : ''}
          </span>
          <div className="flex items-center gap-2">
            <StudioButton onClick={resetToCurrent}>{t('common.reset')}</StudioButton>
            <StudioButton onClick={onHide}>{t('common.cancel')}</StudioButton>
            <StudioButton variant="primary" onClick={handleApply} disabled={!parsed.valid || !targetRoom}>
              {t('rooms.applyChanges')}
            </StudioButton>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Summary strip */}
        <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3">
          <div>
            <div className="text-[11px] text-slate-500">{t('rooms.countLabel')}</div>
            <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">{rooms.length}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">{t('rooms.totalArea')}</div>
            <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">{totalArea.toFixed(2)} m²</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">{t('rooms.layoutFootprint')}</div>
            <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">{bounds.width}×{bounds.depth} cm</div>
          </div>
        </div>

        {/* Rooms list */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-900">{t('rooms.countLabel')}</h3>
            <span className="text-[11px] text-slate-400">{t('rooms.pickHint')}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {rooms.map((room) => {
              const isTarget = room.id === targetRoom?.id;
              const isActive = room.id === activeRoomId;
              return (
                <div
                  key={room.id}
                  data-room-card={room.id}
                  className={`flex items-center justify-between gap-2 rounded-lg border p-2.5 transition-colors ${
                    isTarget
                      ? 'border-blue-600 bg-blue-50/50'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectRoomForEdit(room)}
                    aria-pressed={isTarget}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="truncate font-semibold text-slate-900">{room.name}</span>
                      {(isActive || isTarget) && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-[11px] font-medium text-blue-700">
                            {isActive ? t('rooms.active') : t('rooms.editing')}
                          </span>
                        </>
                      )}
                    </div>
                    <div className="font-mono text-[11px] tabular-nums text-slate-500">
                      {room.width}×{room.depth}×{room.height} cm · {((room.width * room.depth) / 10000).toFixed(2)} m²
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={rooms.length <= 1}
                    onClick={() => handleRemove(room)}
                    title={rooms.length <= 1 ? t('rooms.minOneRequired') : t('rooms.removeTitle')}
                    aria-label={`${t('rooms.removeTitle')} ${room.name}`}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Edit selected room */}
        {targetRoom && (
          <div className="space-y-3 border-t border-slate-200 pt-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-900">{t('rooms.editHeading', { name: targetRoom.name })}</h3>
              <span className="text-[11px] text-slate-400">
                {area !== null && volume !== null
                  ? `${area.toFixed(2)} m² · ${volume.toFixed(1)} m³`
                  : t('rooms.invalidDims')}
              </span>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600">{t('rooms.roomName')}</label>
              <StudioInput
                type="text"
                value={draft.name}
                maxLength={40}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder={matchedPreset?.name || t('rooms.customRoom')}
                aria-label={t('rooms.roomName')}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {ROOM_PRESETS.map((preset) => {
                const active = matchedPreset?.name === preset.name;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => selectPreset(preset)}
                    aria-pressed={active}
                    className={`rounded-md border p-2 text-left transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-50/70 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="truncate text-[11px] font-semibold">{preset.name}</div>
                    <div className="font-mono text-[10px] tabular-nums text-slate-500">
                      {preset.width}×{preset.height} cm
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-3">
              {DIMENSION_FIELDS.map((field) => {
                const label = t(field.labelKey);
                const hint = t(field.hintKey);
                return (
                  <div key={field.key} className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600">
                      {label} ({t('underlay.unitCm')})
                    </label>
                    <StudioInput
                      type="number"
                      min={field.min}
                      max={field.max}
                      step={1}
                      value={draft[field.key]}
                      onChange={(e) => updateField(field.key, e.target.value)}
                      aria-label={label}
                      className={`font-mono tabular-nums ${parsed.errors[field.key] ? 'border-red-400 focus:border-red-500' : ''}`}
                    />
                    <div className={`text-[10px] ${parsed.errors[field.key] ? 'text-red-600' : 'text-slate-400'}`}>
                      {parsed.errors[field.key] || `${hint} · ${field.min}–${field.max}`}
                    </div>
                  </div>
                );
              })}
            </div>

            {impactMessage && <StudioAlert variant={impactVariant}>{impactMessage}</StudioAlert>}
          </div>
        )}

        {/* Add room */}
        <div className="space-y-2.5 border-t border-slate-200 pt-4">
          <h3 className="text-xs font-semibold text-slate-900">{t('rooms.addHeading')}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-5 space-y-1">
              <label className="text-[11px] font-medium text-slate-600">{t('rooms.presetSize')}</label>
              <StudioSelect value={addPreset} onChange={(e) => setAddPreset(e.target.value)} aria-label={t('rooms.presetSize')}>
                <option value="same">
                  {t('rooms.sameAsActive')} {initialRoom ? `(${initialRoom.width}×${initialRoom.depth})` : ''}
                </option>
                {ROOM_PRESETS.map((preset) => (
                  <option key={preset.name} value={preset.name}>
                    {preset.name} ({preset.width}×{preset.height} cm)
                  </option>
                ))}
              </StudioSelect>
            </div>
            <div className="sm:col-span-4 space-y-1">
              <label className="text-[11px] font-medium text-slate-600">{t('rooms.attachSide')}</label>
              <div className="grid grid-cols-4 gap-1" role="group" aria-label={t('rooms.attachSide')}>
                {ROOM_DIRECTIONS.map((direction) => {
                  const Icon = DIR_ICON[direction.key] || ArrowRight;
                  const active = addDirection === direction.key;
                  const dirLabel = t(DIRECTION_LABEL_KEY[direction.key]);
                  return (
                    <button
                      key={direction.key}
                      type="button"
                      onClick={() => setAddDirection(direction.key)}
                      aria-pressed={active}
                      title={dirLabel}
                      className={`inline-flex h-8 items-center justify-center rounded-md border transition-colors ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="sm:col-span-3">
              <StudioButton variant="accent" size="md" className="w-full" onClick={handleAddRoom}>
                <Plus className="h-3.5 w-3.5" />
                <span>{t('rooms.addButton')}</span>
              </StudioButton>
            </div>
          </div>
        </div>

        {/* Grid settings */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4">
          <StudioSwitch
            id="room-modal-snap-to-grid"
            label={<span className="font-medium text-slate-800">{t('rooms.snapToGrid')}</span>}
            checked={snapToGrid}
            onChange={setSnapToGrid}
          />
          <div className="flex items-center gap-2">
            <label htmlFor="room-modal-grid-size" className="text-xs text-slate-600 whitespace-nowrap">
              {t('rooms.gridSpacing')}
            </label>
            <StudioSelect
              id="room-modal-grid-size"
              value={gridSize}
              onChange={(e) => setGridSize(Number(e.target.value))}
              className="w-36"
            >
              <option value={5}>{t('inspector.gridFine')}</option>
              <option value={10}>{t('inspector.gridDefault')}</option>
              <option value={20}>{t('rooms.gridCm', { size: 20 })}</option>
              <option value={25}>{t('rooms.gridCm', { size: 25 })}</option>
              <option value={50}>{t('inspector.gridCoarse')}</option>
            </StudioSelect>
          </div>
        </div>
      </div>
    </StudioModal>
  );
}

export default RoomEditor;
