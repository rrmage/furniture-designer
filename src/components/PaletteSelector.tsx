import { type ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Home,
  Layers,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useI18n } from '../i18n';
import { useStore } from '../store/useStore';
import { ROOM_PALETTES, resolveRoomSurface } from '../utils/palettes';
import { FLOOR_TEXTURES, WALL_TEXTURES } from '../utils/primitives';
import { getActiveRoom } from '../utils/rooms';
import { getSurfaceTextureDataUrl, processUploadedTexture } from '../utils/texturePainters';
import { StudioAlert, StudioButton, StudioSelect } from './ui/StudioPrimitives';

function PaletteSelector() {
  const {
    rooms,
    activeRoomId,
    setActiveRoom,
    roomPaletteId,
    customWallColor,
    customFloorColor,
    setRoomPalette,
    setCustomWallColor,
    setCustomFloorColor,
    resetRoomPalette,
    resetRoomSurface,
    applyRoomSurfaceToAll,
    floorTextureId,
    setFloorTextureId,
    wallTextureId,
    setWallTextureId,
    floorTextureRepeat,
    setFloorTextureRepeat,
    wallTextureRepeat,
    setWallTextureRepeat,
    customTextures,
    addCustomTexture,
    removeCustomTexture,
    setRoomSurface,
    openMaterialStudio,
  } = useStore(
    useShallow((s) => ({
      rooms: s.rooms,
      activeRoomId: s.activeRoomId,
      setActiveRoom: s.setActiveRoom,
      roomPaletteId: s.roomPaletteId,
      customWallColor: s.customWallColor,
      customFloorColor: s.customFloorColor,
      setRoomPalette: s.setRoomPalette,
      setCustomWallColor: s.setCustomWallColor,
      setCustomFloorColor: s.setCustomFloorColor,
      resetRoomPalette: s.resetRoomPalette,
      resetRoomSurface: s.resetRoomSurface,
      applyRoomSurfaceToAll: s.applyRoomSurfaceToAll,
      floorTextureId: s.floorTextureId,
      setFloorTextureId: s.setFloorTextureId,
      wallTextureId: s.wallTextureId,
      setWallTextureId: s.setWallTextureId,
      floorTextureRepeat: s.floorTextureRepeat,
      setFloorTextureRepeat: s.setFloorTextureRepeat,
      wallTextureRepeat: s.wallTextureRepeat,
      setWallTextureRepeat: s.setWallTextureRepeat,
      customTextures: s.customTextures,
      addCustomTexture: s.addCustomTexture,
      removeCustomTexture: s.removeCustomTexture,
      setRoomSurface: s.setRoomSurface,
      openMaterialStudio: s.openMaterialStudio,
    }))
  );
  const t = useI18n((s) => s.t);
  const [open, setOpen] = useState(true);
  const [showFineTune, setShowFineTune] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const builtInFloorIds = useMemo(() => new Set(FLOOR_TEXTURES.map((t) => t.id)), []);
  const builtInWallIds = useMemo(() => new Set(WALL_TEXTURES.map((t) => t.id)), []);

  const targetRoom = getActiveRoom(rooms, activeRoomId) || rooms[0];
  const surface = resolveRoomSurface(
    targetRoom,
    {
      roomPaletteId,
      customWallColor,
      customFloorColor,
      floorTextureId,
      wallTextureId,
      floorTextureRepeat,
      wallTextureRepeat,
    },
    'day',
    customTextures,
    builtInFloorIds,
    builtInWallIds
  );

  const active = surface.palette;

  const floorThumb = useMemo(() => {
    if (surface.floorTextureId.startsWith('custom:')) {
      const id = surface.floorTextureId.slice('custom:'.length);
      return customTextures.find((t) => t.id === id)?.dataUrl || '';
    }
    return getSurfaceTextureDataUrl(surface.floorTextureId, 'floor');
  }, [surface.floorTextureId, customTextures]);

  const wallThumb = useMemo(() => {
    if (surface.wallTextureId.startsWith('custom:')) {
      const id = surface.wallTextureId.slice('custom:'.length);
      return customTextures.find((t) => t.id === id)?.dataUrl || '';
    }
    return getSurfaceTextureDataUrl(surface.wallTextureId, 'wall');
  }, [surface.wallTextureId, customTextures]);

  const floorDef = FLOOR_TEXTURES.find((t) => t.id === surface.floorTextureId);
  const wallDef = WALL_TEXTURES.find((t) => t.id === surface.wallTextureId);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      const processed = await processUploadedTexture(file);
      const entry = addCustomTexture(processed);
      if (entry) {
        setWallTextureId(`custom:${entry.id}`, targetRoom?.id);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : t('palette.uploadError'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors hover:bg-slate-50 rounded-lg"
      >
        <span className="flex min-w-0 items-center gap-2">
          <Palette className="h-3.5 w-3.5 shrink-0 text-slate-500" />
          <span className="truncate text-xs font-semibold text-slate-900">{t('palette.title')}</span>
          <span className="flex shrink-0 items-center overflow-hidden rounded-sm border border-slate-300/70" aria-hidden="true">
            <span className="h-3 w-3" style={{ backgroundColor: surface.wallBase }} />
            <span className="h-3 w-3" style={{ backgroundColor: surface.floorBase }} />
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-[11px] text-slate-500">
          <span className="truncate max-w-[74px]">{active.isCustom ? t('common.custom') : active.name}</span>
          {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        </span>
      </button>

      {open && (
        <div className="border-t border-slate-100 px-3 py-3 space-y-3">
          {rooms.length > 1 && targetRoom && (
            <div className="rounded-md border border-slate-200/80 bg-slate-50/70 p-2 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="surface-room-target" className="flex items-center gap-1 text-[11px] font-medium text-slate-700">
                  <Home className="h-3 w-3 text-slate-400" />
                  <span>{t('palette.roomFinishes')}</span>
                </label>
                {surface.hasOverride && (
                  <button
                    type="button"
                    onClick={() => resetRoomSurface(targetRoom.id)}
                    title={t('palette.resetDefaultTitle')}
                    className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-700 hover:text-blue-800"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    <span>{t('common.default')}</span>
                  </button>
                )}
              </div>
              <StudioSelect
                id="surface-room-target"
                value={targetRoom.id}
                onChange={(e) => {
                  const matched = rooms.find((r) => String(r.id) === e.target.value);
                  setActiveRoom(matched ? matched.id : e.target.value);
                }}
              >
                {rooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.name} ({room.width}×{room.depth})
                  </option>
                ))}
              </StudioSelect>
              <StudioButton
                variant="secondary"
                size="xs"
                className="w-full"
                onClick={() => applyRoomSurfaceToAll(targetRoom.id)}
                title={t('palette.applyAll', { count: rooms.length })}
              >
                <Copy className="h-3 w-3" />
                <span>{t('palette.applyAll', { count: rooms.length })}</span>
              </StudioButton>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Room color palettes">
            {ROOM_PALETTES.map((palette) => {
              const isSelected = !active.isCustom && palette.id === surface.paletteId;
              return (
                <button
                  key={palette.id}
                  type="button"
                  onClick={() => setRoomPalette(palette.id, targetRoom?.id)}
                  aria-pressed={isSelected}
                  title={`${palette.name} — ${palette.subtitle}`}
                  className={`flex flex-col gap-1 rounded-md border p-1.5 text-left transition-colors ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/70 text-blue-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex h-3.5 w-full overflow-hidden rounded-[3px] border border-black/10" aria-hidden="true">
                    <span className="flex-[1.3]" style={{ backgroundColor: palette.wallColor }} />
                    <span className="flex-1" style={{ backgroundColor: palette.floorColor }} />
                    <span className="w-2" style={{ backgroundColor: palette.baseboardColor }} />
                  </span>
                  <span className="truncate text-[11px] font-medium leading-none">{palette.name}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 border-t border-slate-100 pt-2.5">
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer" title="Customize wall color">
              <input
                type="color"
                value={surface.wallBase}
                onChange={(e) => setCustomWallColor(e.target.value, targetRoom?.id)}
                aria-label="Custom wall color"
                className="h-6 w-6 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
              />
              <span>{t('palette.walls')}</span>
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer" title={t('palette.floor')}>
              <input
                type="color"
                value={surface.floorBase}
                onChange={(e) => setCustomFloorColor(e.target.value, targetRoom?.id)}
                aria-label={t('palette.floor')}
                className="h-6 w-6 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
              />
              <span>{t('palette.floor')}</span>
            </label>

            {surface.isCustomColors && (
              <button
                type="button"
                onClick={() => resetRoomPalette(targetRoom?.id)}
                title={t('common.reset')}
                className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:text-blue-800"
              >
                <RotateCcw className="h-3 w-3" />
                {t('common.reset')}
              </button>
            )}
          </div>

          <div className="border-t border-slate-100 pt-2.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-900">{t('palette.surfaceTextures')}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openMaterialStudio('floor')}
                  className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
                  title={t('palette.openStudioTitle')}
                >
                  <Layers className="h-2.5 w-2.5" />
                  <span>{t('palette.studio')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:text-blue-800 disabled:opacity-50"
                >
                  <Upload className="h-3 w-3" />
                  {uploading ? t('common.uploading') : t('common.upload')}
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                className="hidden"
                onChange={handleUpload}
              />
            </div>

            {uploadError && <StudioAlert variant="danger">{uploadError}</StudioAlert>}

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="surface-floor-texture" className="text-slate-600">Floor</label>
                <span className="font-mono tabular-nums text-slate-500">{surface.floorTextureRepeat}×</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openMaterialStudio('floor')}
                  title="Browse floor materials in Studio"
                  aria-label="Open floor material studio"
                  className="h-7 w-7 shrink-0 overflow-hidden rounded border border-slate-300 transition-colors hover:border-blue-500"
                  style={{ backgroundColor: surface.floorBase }}
                >
                  {floorThumb && (
                    <img
                      src={floorThumb}
                      alt=""
                      className="h-full w-full object-cover"
                      style={{
                        mixBlendMode: surface.floorTextureId.startsWith('custom:') ? 'normal' : 'multiply',
                      }}
                    />
                  )}
                </button>
                <StudioSelect
                  id="surface-floor-texture"
                  value={surface.floorTextureId}
                  onChange={(e) => setFloorTextureId(e.target.value, targetRoom?.id)}
                  className="min-w-0 flex-1"
                >
                  <optgroup label={t('palette.builtInSurfaces')}>
                    {FLOOR_TEXTURES.map((tex) => (
                      <option key={tex.id} value={tex.id}>{tex.name}</option>
                    ))}
                  </optgroup>
                  {customTextures.length > 0 && (
                    <optgroup label={t('palette.uploadedPatterns')}>
                      {customTextures.map((tex) => (
                        <option key={tex.id} value={`custom:${tex.id}`}>{tex.name}</option>
                      ))}
                    </optgroup>
                  )}
                </StudioSelect>
              </div>
              <input
                type="range"
                min={0.5}
                max={10}
                step={0.5}
                value={surface.floorTextureRepeat}
                onChange={(e) => setFloorTextureRepeat(parseFloat(e.target.value), targetRoom?.id)}
                aria-label="Floor texture scale"
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="surface-wall-texture" className="text-slate-600">{t('palette.walls')}</label>
                <span className="font-mono tabular-nums text-slate-500">{surface.wallTextureRepeat}×</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openMaterialStudio('wall')}
                  title="Browse wall materials in Studio"
                  aria-label="Open wall material studio"
                  className="h-7 w-7 shrink-0 overflow-hidden rounded border border-slate-300 transition-colors hover:border-blue-500"
                  style={{ backgroundColor: surface.wallBase }}
                >
                  {wallThumb && (
                    <img
                      src={wallThumb}
                      alt=""
                      className="h-full w-full object-cover"
                      style={{
                        mixBlendMode: surface.wallTextureId.startsWith('custom:') ? 'normal' : 'multiply',
                      }}
                    />
                  )}
                </button>
                <StudioSelect
                  id="surface-wall-texture"
                  value={surface.wallTextureId}
                  onChange={(e) => setWallTextureId(e.target.value, targetRoom?.id)}
                  className="min-w-0 flex-1"
                >
                  <optgroup label={t('palette.builtInSurfaces')}>
                    {WALL_TEXTURES.map((tex) => (
                      <option key={tex.id} value={tex.id}>{tex.name}</option>
                    ))}
                  </optgroup>
                  {customTextures.length > 0 && (
                    <optgroup label={t('palette.uploadedPatterns')}>
                      {customTextures.map((tex) => (
                        <option key={tex.id} value={`custom:${tex.id}`}>{tex.name}</option>
                      ))}
                    </optgroup>
                  )}
                </StudioSelect>
              </div>
              <input
                type="range"
                min={0.5}
                max={10}
                step={0.5}
                value={surface.wallTextureRepeat}
                onChange={(e) => setWallTextureRepeat(parseFloat(e.target.value), targetRoom?.id)}
                aria-label="Wall texture scale"
                className="w-full"
              />
            </div>

            <div className="rounded-md border border-slate-200/80 bg-slate-50/70">
              <button
                type="button"
                onClick={() => setShowFineTune((prev) => !prev)}
                aria-expanded={showFineTune}
                className="flex w-full items-center justify-between px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100/70 rounded-md"
              >
                <span className="flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3 w-3 text-slate-400" />
                  <span>{t('palette.fineTune')}</span>
                </span>
                {showFineTune ? <ChevronDown className="h-3 w-3 text-slate-400" /> : <ChevronRight className="h-3 w-3 text-slate-400" />}
              </button>
              {showFineTune && (
                <div className="border-t border-slate-200/70 px-2 py-2 space-y-2.5">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{t('palette.floor')}</span>
                      <div className="flex rounded border border-slate-200 bg-white p-0.5 text-[10px]">
                        {(['repeat', 'mirror'] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setRoomSurface(targetRoom?.id, { floorTextureWrap: mode }, 'Changed floor wrap mode')}
                            className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                              surface.floorTextureWrap === mode
                                ? 'bg-slate-900 text-white'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {mode === 'repeat' ? t('palette.tile') : t('palette.mirror')}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between text-[10px] text-slate-600">
                        <span>{t('palette.rotation')}</span>
                        <span className="font-mono tabular-nums">{surface.floorTextureRotation}°</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        step={5}
                        value={surface.floorTextureRotation}
                        onChange={(e) => setRoomSurface(targetRoom?.id, { floorTextureRotation: Number(e.target.value) }, 'Rotated floor texture', 'floorRotation')}
                        aria-label={t('palette.rotation')}
                        className="w-full"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between text-[10px] text-slate-600">
                          <span>{t('palette.roughness')}</span>
                          <span className="font-mono tabular-nums">{(surface.floorRoughness ?? floorDef?.roughness ?? 0.72).toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.02}
                          value={surface.floorRoughness ?? floorDef?.roughness ?? 0.72}
                          onChange={(e) => setRoomSurface(targetRoom?.id, { floorRoughness: Number(e.target.value) }, 'Adjusted floor roughness', 'floorRoughness')}
                          aria-label={t('palette.roughness')}
                          className="w-full"
                        />
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between text-[10px] text-slate-600">
                          <span>{t('palette.relief')}</span>
                          <span className="font-mono tabular-nums">{(surface.floorBumpScale ?? 1).toFixed(1)}×</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={3}
                          step={0.1}
                          value={surface.floorBumpScale ?? 1}
                          onChange={(e) => setRoomSurface(targetRoom?.id, { floorBumpScale: Number(e.target.value) }, 'Adjusted floor relief', 'floorBump')}
                          aria-label={t('palette.relief')}
                          className="w-full"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-slate-200/70 pt-2 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{t('palette.walls')}</span>
                      <div className="flex rounded border border-slate-200 bg-white p-0.5 text-[10px]">
                        {(['repeat', 'mirror'] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setRoomSurface(targetRoom?.id, { wallTextureWrap: mode }, 'Changed wall wrap mode')}
                            className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                              surface.wallTextureWrap === mode
                                ? 'bg-slate-900 text-white'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {mode === 'repeat' ? t('palette.tile') : t('palette.mirror')}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between text-[10px] text-slate-600">
                        <span>{t('palette.rotation')}</span>
                        <span className="font-mono tabular-nums">{surface.wallTextureRotation}°</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        step={5}
                        value={surface.wallTextureRotation}
                        onChange={(e) => setRoomSurface(targetRoom?.id, { wallTextureRotation: Number(e.target.value) }, 'Rotated wall texture', 'wallRotation')}
                        aria-label={t('palette.rotation')}
                        className="w-full"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between text-[10px] text-slate-600">
                          <span>{t('palette.roughness')}</span>
                          <span className="font-mono tabular-nums">{(surface.wallRoughness ?? wallDef?.roughness ?? 0.88).toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.02}
                          value={surface.wallRoughness ?? wallDef?.roughness ?? 0.88}
                          onChange={(e) => setRoomSurface(targetRoom?.id, { wallRoughness: Number(e.target.value) }, 'Adjusted wall roughness', 'wallRoughness')}
                          aria-label={t('palette.roughness')}
                          className="w-full"
                        />
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between text-[10px] text-slate-600">
                          <span>{t('palette.relief')}</span>
                          <span className="font-mono tabular-nums">{(surface.wallBumpScale ?? 1).toFixed(1)}×</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={3}
                          step={0.1}
                          value={surface.wallBumpScale ?? 1}
                          onChange={(e) => setRoomSurface(targetRoom?.id, { wallBumpScale: Number(e.target.value) }, 'Adjusted wall relief', 'wallBump')}
                          aria-label={t('palette.relief')}
                          className="w-full"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {customTextures.length > 0 && (
              <div className="pt-1 space-y-1.5">
                <div className="text-[11px] text-slate-500">
                  {t('palette.uploadedPatterns')} · {customTextures.length}
                </div>
                <div className="studio-scroll max-h-36 space-y-1 overflow-y-auto pr-0.5">
                  {customTextures.map((tex) => {
                    const customKey = `custom:${tex.id}`;
                    return (
                      <div
                        key={tex.id}
                        className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50/70 px-1.5 py-1"
                      >
                        <img
                          src={tex.dataUrl}
                          alt={tex.name}
                          className="h-6 w-6 shrink-0 rounded object-cover border border-black/10"
                        />
                        <span className="min-w-0 flex-1 truncate text-[11px] text-slate-700" title={tex.name}>
                          {tex.name}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setWallTextureId(customKey, targetRoom?.id)}
                            title="Apply to walls"
                            className={`h-5 w-5 rounded text-[10px] font-semibold transition-colors ${
                              surface.wallTextureId === customKey
                                ? 'bg-slate-900 text-white'
                                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            W
                          </button>
                          <button
                            type="button"
                            onClick={() => setFloorTextureId(customKey, targetRoom?.id)}
                            title="Apply to floor"
                            className={`h-5 w-5 rounded text-[10px] font-semibold transition-colors ${
                              surface.floorTextureId === customKey
                                ? 'bg-slate-900 text-white'
                                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            F
                          </button>
                          <button
                            type="button"
                            onClick={() => removeCustomTexture(tex.id)}
                            title="Delete pattern"
                            aria-label={`Delete ${tex.name}`}
                            className="inline-flex h-5 w-5 items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default PaletteSelector;
