import {
  type ChangeEvent,
  type DragEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Armchair, Grid, Image as ImageIcon, Layers, X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useI18n } from '../i18n';
import { useStore } from '../store/useStore';
import type { CustomTextureEntry, TextureWrapMode } from '../types/domain';
import {
  FLOOR_TEXTURES,
  TEXTURES,
  WALL_TEXTURES,
  type SurfaceTextureOption,
  type TextureDefinition,
} from '../utils/primitives';
import { getActiveRoom } from '../utils/rooms';
import { resolveRoomSurface } from '../utils/palettes';
import { isSolidCuttablePartition } from '../utils/architecture';
import {
  getFurnitureTextureDataUrl,
  getSurfaceTextureDataUrl,
  processUploadedTexture,
} from '../utils/texturePainters';
import { MaterialLibraryGrid, type FilterTab } from './materialStudio/MaterialLibraryGrid';
import { MaterialTuningSidebar, type MappingPatch } from './materialStudio/MaterialTuningSidebar';
import { StudioSelect } from './ui/StudioPrimitives';

type StudioTarget = 'furniture' | 'floor' | 'wall';

export function MaterialStudioModal() {
  const {
    materialStudioOpen,
    materialStudioTarget,
    closeMaterialStudio,
    rooms,
    activeRoomId,
    setActiveRoom,
    selectedId,
    furniture,
    updateFurniture,
    roomPaletteId,
    customWallColor,
    customFloorColor,
    floorTextureId,
    wallTextureId,
    floorTextureRepeat,
    wallTextureRepeat,
    setRoomSurface,
    applyRoomSurfaceToAll,
    customTextures,
    addCustomTexture,
    updateCustomTexture,
    removeCustomTexture,
  } = useStore(
    useShallow((s) => ({
      materialStudioOpen: s.materialStudioOpen,
      materialStudioTarget: s.materialStudioTarget,
      closeMaterialStudio: s.closeMaterialStudio,
      rooms: s.rooms,
      activeRoomId: s.activeRoomId,
      setActiveRoom: s.setActiveRoom,
      selectedId: s.selectedId,
      furniture: s.furniture,
      updateFurniture: s.updateFurniture,
      roomPaletteId: s.roomPaletteId,
      customWallColor: s.customWallColor,
      customFloorColor: s.customFloorColor,
      floorTextureId: s.floorTextureId,
      wallTextureId: s.wallTextureId,
      floorTextureRepeat: s.floorTextureRepeat,
      wallTextureRepeat: s.wallTextureRepeat,
      setRoomSurface: s.setRoomSurface,
      applyRoomSurfaceToAll: s.applyRoomSurfaceToAll,
      customTextures: s.customTextures,
      addCustomTexture: s.addCustomTexture,
      updateCustomTexture: s.updateCustomTexture,
      removeCustomTexture: s.removeCustomTexture,
    }))
  );
  const t = useI18n((s) => s.t);

  const selectedItem = useMemo(
    () => furniture.find((f) => f.id === selectedId) || null,
    [furniture, selectedId]
  );

  const [target, setTarget] = useState<StudioTarget>(
    materialStudioTarget === 'furniture' && !selectedItem ? 'floor' : materialStudioTarget
  );
  const [filter, setFilter] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadName, setUploadName] = useState('');
  const [uploadWrap, setUploadWrap] = useState<TextureWrapMode>('repeat');
  const [editingTexId, setEditingTexId] = useState<string | null>(null);
  const [applyAllNotice, setApplyAllNotice] = useState(false);
  const [mobilePane, setMobilePane] = useState<'library' | 'tune'>('library');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!materialStudioOpen) return;
    setTarget(materialStudioTarget === 'furniture' && !selectedItem ? 'floor' : materialStudioTarget);
  }, [materialStudioOpen, materialStudioTarget, selectedItem]);

  useEffect(() => {
    if (!materialStudioOpen) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMaterialStudio();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [materialStudioOpen, closeMaterialStudio]);

  const builtInFloorIds = useMemo(() => new Set(FLOOR_TEXTURES.map((tex) => tex.id)), []);
  const builtInWallIds = useMemo(() => new Set(WALL_TEXTURES.map((tex) => tex.id)), []);
  const targetRoom = getActiveRoom(rooms, activeRoomId) || rooms[0];

  const surface = useMemo(
    () => resolveRoomSurface(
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
    ),
    [
      targetRoom,
      roomPaletteId,
      customWallColor,
      customFloorColor,
      floorTextureId,
      wallTextureId,
      floorTextureRepeat,
      wallTextureRepeat,
      customTextures,
      builtInFloorIds,
      builtInWallIds,
    ]
  );

  const furnitureThumbs = useMemo(() => {
    if (!materialStudioOpen) return new Map<string, string>();
    const map = new Map<string, string>();
    for (const tex of TEXTURES) {
      map.set(tex.name, getFurnitureTextureDataUrl(tex.name));
    }
    return map;
  }, [materialStudioOpen]);

  const floorThumbs = useMemo(() => {
    if (!materialStudioOpen) return new Map<string, string>();
    const map = new Map<string, string>();
    for (const tex of FLOOR_TEXTURES) {
      map.set(tex.id, getSurfaceTextureDataUrl(tex.id, 'floor'));
    }
    return map;
  }, [materialStudioOpen]);

  const wallThumbs = useMemo(() => {
    if (!materialStudioOpen) return new Map<string, string>();
    const map = new Map<string, string>();
    for (const tex of WALL_TEXTURES) {
      map.set(tex.id, getSurfaceTextureDataUrl(tex.id, 'wall'));
    }
    return map;
  }, [materialStudioOpen]);

  if (!materialStudioOpen) return null;

  const isFurniture = target === 'furniture' && Boolean(selectedItem);
  const isFloor = target === 'floor';
  const query = search.trim().toLowerCase();

  const activeCustomEntry: CustomTextureEntry | null = (() => {
    if (isFurniture && selectedItem?.customTextureId) {
      return customTextures.find((tex) => tex.id === selectedItem.customTextureId) || null;
    }
    const surfId = isFloor ? surface.floorTextureId : surface.wallTextureId;
    if (surfId?.startsWith('custom:')) {
      return customTextures.find((tex) => `custom:${tex.id}` === surfId) || null;
    }
    return null;
  })();

  const activeFurnitureDef: TextureDefinition | null = isFurniture && !activeCustomEntry
    ? TEXTURES.find((tex) => tex.name === selectedItem?.material) || null
    : null;

  const activeSurfaceDef: SurfaceTextureOption | null = !isFurniture && !activeCustomEntry
    ? (isFloor
        ? FLOOR_TEXTURES.find((tex) => tex.id === surface.floorTextureId)
        : WALL_TEXTURES.find((tex) => tex.id === surface.wallTextureId)) || null
    : null;

  const activeRepeat = isFurniture
    ? (selectedItem?.textureRepeat ?? activeCustomEntry?.defaultRepeat ?? 2)
    : (isFloor ? surface.floorTextureRepeat : surface.wallTextureRepeat);

  const activeRotation = isFurniture
    ? (selectedItem?.textureRotation ?? 0)
    : (isFloor ? surface.floorTextureRotation : surface.wallTextureRotation);

  const activeWrap: TextureWrapMode = isFurniture
    ? (selectedItem?.textureWrapMode ?? activeCustomEntry?.wrapMode ?? 'repeat')
    : (isFloor ? surface.floorTextureWrap : surface.wallTextureWrap);

  const activeRoughness = isFurniture
    ? (selectedItem?.roughness ?? activeFurnitureDef?.roughness ?? activeCustomEntry?.defaultRoughness ?? 0.55)
    : (isFloor
        ? (surface.floorRoughness ?? activeSurfaceDef?.roughness ?? activeCustomEntry?.defaultRoughness ?? 0.55)
        : (surface.wallRoughness ?? activeSurfaceDef?.roughness ?? activeCustomEntry?.defaultRoughness ?? 0.85));

  const activeMetalness = isFurniture
    ? (selectedItem?.metalness ?? activeFurnitureDef?.metalness ?? activeCustomEntry?.defaultMetalness ?? 0)
    : (isFloor
        ? (surface.floorMetalness ?? activeSurfaceDef?.metalness ?? activeCustomEntry?.defaultMetalness ?? 0.04)
        : (surface.wallMetalness ?? activeSurfaceDef?.metalness ?? activeCustomEntry?.defaultMetalness ?? 0));

  const activeBump = isFurniture
    ? (selectedItem?.textureBumpScale ?? activeFurnitureDef?.bumpScale ?? activeCustomEntry?.defaultBumpScale ?? 0.8)
    : (isFloor
        ? (surface.floorBumpScale ?? activeSurfaceDef?.bumpScale ?? activeCustomEntry?.defaultBumpScale ?? 0.85)
        : (surface.wallBumpScale ?? activeSurfaceDef?.bumpScale ?? activeCustomEntry?.defaultBumpScale ?? 0.65));

  const activeTint: string | null = isFurniture
    ? (activeCustomEntry ? (selectedItem?.textureTint ?? null) : (selectedItem?.color ?? null))
    : (activeCustomEntry ? null : (isFloor ? surface.floorBase : surface.wallBase));

  const previewImageUrl = activeCustomEntry
    ? activeCustomEntry.dataUrl
    : isFurniture
      ? (activeFurnitureDef ? (furnitureThumbs.get(activeFurnitureDef.name) || '') : '')
      : (activeSurfaceDef
          ? ((isFloor ? floorThumbs : wallThumbs).get(activeSurfaceDef.id) || '')
          : '');

  const previewLabel = activeCustomEntry
    ? activeCustomEntry.name
    : isFurniture
      ? (activeFurnitureDef?.name || selectedItem?.name || 'Custom Color')
      : (activeSurfaceDef?.name || (isFloor ? 'Floor' : 'Wall'));

  const applyBuiltInFurniture = (tex: TextureDefinition) => {
    if (!selectedItem) return;
    updateFurniture(selectedItem.id, {
      ...(isSolidCuttablePartition(selectedItem) ? { matchRoomWall: false } : {}),
      ...(selectedItem.type === 'custom-model' || selectedItem.customModelId ? { useOriginalMaterial: false } : {}),
      material: tex.name,
      customTextureId: undefined,
      textureTint: null,
      color: tex.color,
      roughness: tex.roughness,
      metalness: tex.metalness,
      textureBumpScale: tex.bumpScale,
      textureClearcoat: tex.clearcoat ?? 0,
      transparent: tex.transparent || false,
      opacity: tex.opacity || 1,
    });
  };

  const applyBuiltInSurface = (tex: SurfaceTextureOption) => {
    if (!targetRoom) return;
    if (isFloor) {
      setRoomSurface(targetRoom.id, {
        floorTextureId: tex.id,
        floorRoughness: tex.roughness,
        floorMetalness: tex.metalness ?? 0.04,
        floorBumpScale: tex.bumpScale,
      }, `Applied ${tex.name} floor`);
    } else {
      setRoomSurface(targetRoom.id, {
        wallTextureId: tex.id,
        wallRoughness: tex.roughness,
        wallMetalness: tex.metalness ?? 0,
        wallBumpScale: tex.bumpScale,
      }, `Applied ${tex.name} walls`);
    }
  };

  const applyCustomPattern = (entry: CustomTextureEntry) => {
    if (isFurniture && selectedItem) {
      updateFurniture(selectedItem.id, {
        ...(isSolidCuttablePartition(selectedItem) ? { matchRoomWall: false } : {}),
        ...(selectedItem.type === 'custom-model' || selectedItem.customModelId ? { useOriginalMaterial: false } : {}),
        customTextureId: entry.id,
        material: undefined,
        textureRepeat: selectedItem.textureRepeat || entry.defaultRepeat || 2,
        textureWrapMode: entry.wrapMode || 'repeat',
        roughness: entry.defaultRoughness ?? 0.65,
        metalness: entry.defaultMetalness ?? 0.02,
        textureBumpScale: entry.defaultBumpScale ?? 0.75,
        textureClearcoat: 0,
        transparent: false,
        opacity: 1,
      });
    } else if (targetRoom) {
      const key = `custom:${entry.id}`;
      if (isFloor) {
        setRoomSurface(targetRoom.id, {
          floorTextureId: key,
          floorTextureWrap: entry.wrapMode || 'repeat',
          floorRoughness: entry.defaultRoughness ?? 0.65,
          floorMetalness: entry.defaultMetalness ?? 0.04,
          floorBumpScale: entry.defaultBumpScale ?? 0.7,
        }, `Applied pattern ${entry.name} to floor`);
      } else {
        setRoomSurface(targetRoom.id, {
          wallTextureId: key,
          wallTextureWrap: entry.wrapMode || 'repeat',
          wallRoughness: entry.defaultRoughness ?? 0.78,
          wallMetalness: entry.defaultMetalness ?? 0,
          wallBumpScale: entry.defaultBumpScale ?? 0.7,
        }, `Applied pattern ${entry.name} to walls`);
      }
    }
  };

  const updateTargetProp = (patch: MappingPatch) => {
    if (isFurniture && selectedItem) {
      const next: Record<string, unknown> = {};
      if (patch.repeat !== undefined) next.textureRepeat = patch.repeat;
      if (patch.rotation !== undefined) next.textureRotation = patch.rotation;
      if (patch.wrap !== undefined) next.textureWrapMode = patch.wrap;
      if (patch.roughness !== undefined) next.roughness = patch.roughness;
      if (patch.metalness !== undefined) next.metalness = patch.metalness;
      if (patch.bump !== undefined) next.textureBumpScale = patch.bump;
      if (patch.tint !== undefined) {
        if (activeCustomEntry) next.textureTint = patch.tint;
        else if (patch.tint) next.color = patch.tint;
      }
      updateFurniture(selectedItem.id, next);
    } else if (targetRoom) {
      const next: Record<string, unknown> = {};
      if (isFloor) {
        if (patch.repeat !== undefined) next.floorTextureRepeat = patch.repeat;
        if (patch.rotation !== undefined) next.floorTextureRotation = patch.rotation;
        if (patch.wrap !== undefined) next.floorTextureWrap = patch.wrap;
        if (patch.roughness !== undefined) next.floorRoughness = patch.roughness;
        if (patch.metalness !== undefined) next.floorMetalness = patch.metalness;
        if (patch.bump !== undefined) next.floorBumpScale = patch.bump;
        if (patch.tint !== undefined && !activeCustomEntry) next.floorColor = patch.tint;
      } else {
        if (patch.repeat !== undefined) next.wallTextureRepeat = patch.repeat;
        if (patch.rotation !== undefined) next.wallTextureRotation = patch.rotation;
        if (patch.wrap !== undefined) next.wallTextureWrap = patch.wrap;
        if (patch.roughness !== undefined) next.wallRoughness = patch.roughness;
        if (patch.metalness !== undefined) next.wallMetalness = patch.metalness;
        if (patch.bump !== undefined) next.wallBumpScale = patch.bump;
        if (patch.tint !== undefined && !activeCustomEntry) next.wallColor = patch.tint;
      }
      setRoomSurface(targetRoom.id, next, `Adjusted ${isFloor ? 'floor' : 'wall'} finish`, `${isFloor ? 'floor' : 'wall'}Pbr`);
    }
  };

  const handleResetMapping = () => {
    if (activeFurnitureDef) {
      updateTargetProp({
        repeat: 2,
        rotation: 0,
        wrap: 'repeat',
        roughness: activeFurnitureDef.roughness,
        metalness: activeFurnitureDef.metalness,
        bump: activeFurnitureDef.bumpScale ?? 0.75,
        tint: activeFurnitureDef.color,
      });
    } else if (activeSurfaceDef) {
      updateTargetProp({
        repeat: isFloor ? 3 : 2,
        rotation: 0,
        wrap: 'repeat',
        roughness: activeSurfaceDef.roughness,
        metalness: activeSurfaceDef.metalness ?? (isFloor ? 0.04 : 0),
        bump: activeSurfaceDef.bumpScale,
      });
    } else {
      updateTargetProp({
        repeat: 2,
        rotation: 0,
        wrap: 'repeat',
        roughness: 0.65,
        metalness: 0,
        bump: 0.7,
        tint: null,
      });
    }
  };

  const processFile = async (file: File) => {
    setUploadError('');
    setUploading(true);
    try {
      const processed = await processUploadedTexture(file);
      const entry = addCustomTexture({
        name: uploadName.trim() || processed.name,
        dataUrl: processed.dataUrl,
        wrapMode: uploadWrap,
        defaultRoughness: isFloor ? 0.58 : isFurniture ? 0.62 : 0.78,
        defaultMetalness: 0.02,
        defaultBumpScale: 0.75,
        defaultRepeat: isFloor ? 3 : 2,
      });
      if (entry) {
        setUploadName('');
        applyCustomPattern(entry);
        setFilter('uploaded');
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not upload pattern image.');
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void processFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const matchesFilter = (category: string | undefined, advanced: boolean | undefined, text: string) => {
    if (query && !text.toLowerCase().includes(query)) return false;
    if (filter === 'uploaded') return false;
    if (filter === 'all') return true;
    if (filter === 'advanced') return Boolean(advanced);
    if (filter === 'stone') return category === 'stone' || category === 'glass' || category === 'plastic';
    if (filter === 'fabric') return category === 'fabric' || category === 'leather';
    return category === filter;
  };

  const visibleCustomTextures = customTextures.filter((tex) => {
    if (filter !== 'all' && filter !== 'uploaded') return false;
    if (query && !tex.name.toLowerCase().includes(query)) return false;
    return true;
  });

  const visibleFurnitureTextures = isFurniture
    ? TEXTURES.filter((tex) => matchesFilter(tex.type, tex.advanced, `${tex.name} ${tex.type} ${tex.description || ''}`))
    : [];

  const visibleSurfaceTextures = !isFurniture
    ? (isFloor ? FLOOR_TEXTURES : WALL_TEXTURES).filter((tex) =>
        matchesFilter(tex.category, tex.advanced, `${tex.name} ${tex.category || ''} ${tex.description || ''}`)
      )
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="material-studio-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeMaterialStudio();
      }}
    >
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden rounded-none border-0 border-slate-200 bg-white shadow-2xl sm:h-[min(780px,92vh)] sm:w-[min(1080px,96vw)] sm:rounded-xl sm:border">
        <header className="pt-safe flex flex-col gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-5 sm:py-3">
          <div className="flex items-center justify-between gap-2 min-w-0 sm:justify-start sm:gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
                <Layers className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 id="material-studio-title" className="truncate text-sm font-semibold text-slate-900">
                  {t('studio.title')}
                </h2>
                <p className="hidden truncate text-[11px] text-slate-500 sm:block">
                  {t('palette.surfaceTextures')}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={closeMaterialStudio}
              aria-label="Close material studio"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 sm:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <div className="no-scrollbar flex max-w-full flex-1 items-center overflow-x-auto rounded-lg border border-slate-200 bg-white p-0.5 sm:flex-initial" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={target === 'furniture'}
                disabled={!selectedItem}
                onClick={() => setTarget('furniture')}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-40 ${
                  target === 'furniture'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Armchair className="h-3.5 w-3.5 shrink-0" />
                <span className="max-w-[110px] truncate">
                  {selectedItem ? selectedItem.name : t('studio.targetFurniture')}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={target === 'floor'}
                onClick={() => setTarget('floor')}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  target === 'floor'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Grid className="h-3.5 w-3.5 shrink-0" />
                <span>{t('studio.targetFloor')}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={target === 'wall'}
                onClick={() => setTarget('wall')}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  target === 'wall'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{t('studio.targetWall')}</span>
              </button>
            </div>

            {!isFurniture && rooms.length > 1 && targetRoom && (
              <StudioSelect
                aria-label="Target room"
                value={targetRoom.id}
                onChange={(e) => setActiveRoom(e.target.value)}
                className="h-8 w-[112px] shrink-0 text-xs sm:w-[140px]"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </StudioSelect>
            )}

            <button
              type="button"
              onClick={closeMaterialStudio}
              aria-label="Close material studio"
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 sm:flex"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="grid shrink-0 grid-cols-2 gap-1 border-b border-slate-200 bg-slate-100/80 p-1.5 md:hidden" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'library'}
            onClick={() => setMobilePane('library')}
            className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
              mobilePane === 'library'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t('studio.tabLibrary')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'tune'}
            onClick={() => setMobilePane('tune')}
            className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
              mobilePane === 'tune'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t('studio.tabTune')}
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <MaterialLibraryGrid
            visibleOnMobile={mobilePane === 'library'}
            search={search}
            onSearchChange={setSearch}
            filter={filter}
            onFilterChange={setFilter}
            uploading={uploading}
            uploadError={uploadError}
            uploadName={uploadName}
            onUploadNameChange={setUploadName}
            uploadWrap={uploadWrap}
            onUploadWrapChange={setUploadWrap}
            dragActive={dragActive}
            onDragActiveChange={setDragActive}
            onDropFile={handleDrop}
            onFileChange={handleFileChange}
            fileInputRef={fileInputRef}
            customTextures={customTextures}
            visibleCustomTextures={visibleCustomTextures}
            visibleFurnitureTextures={visibleFurnitureTextures}
            visibleSurfaceTextures={visibleSurfaceTextures}
            isFurniture={isFurniture}
            isFloor={isFloor}
            selectedItem={selectedItem}
            activeCustomEntry={activeCustomEntry}
            floorTextureId={surface.floorTextureId}
            wallTextureId={surface.wallTextureId}
            floorBase={surface.floorBase}
            wallBase={surface.wallBase}
            furnitureThumbs={furnitureThumbs}
            floorThumbs={floorThumbs}
            wallThumbs={wallThumbs}
            editingTexId={editingTexId}
            onEditingTexIdChange={setEditingTexId}
            onApplyCustomPattern={applyCustomPattern}
            onUpdateCustomTexture={updateCustomTexture}
            onRemoveCustomTexture={removeCustomTexture}
            onApplyBuiltInFurniture={applyBuiltInFurniture}
            onApplyBuiltInSurface={applyBuiltInSurface}
          />

          <MaterialTuningSidebar
            visibleOnMobile={mobilePane === 'tune'}
            previewImageUrl={previewImageUrl}
            previewTintColor={
              activeCustomEntry
                ? (isFurniture ? selectedItem?.textureTint ?? null : null)
                : (!isFurniture ? (isFloor ? surface.floorBase : surface.wallBase) : null)
            }
            previewLabel={previewLabel}
            activeRepeat={activeRepeat}
            activeRotation={activeRotation}
            activeWrap={activeWrap}
            activeRoughness={activeRoughness}
            activeMetalness={activeMetalness}
            activeBump={activeBump}
            activeTint={activeTint}
            activeCustomEntry={activeCustomEntry}
            isFurniture={isFurniture}
            selectedItem={selectedItem}
            rooms={rooms}
            targetRoom={targetRoom}
            applyAllNotice={applyAllNotice}
            onUpdateProp={updateTargetProp}
            onResetMapping={handleResetMapping}
            onCopyAllRooms={() => {
              if (!targetRoom) return;
              applyRoomSurfaceToAll(targetRoom.id);
              setApplyAllNotice(true);
              window.setTimeout(() => setApplyAllNotice(false), 1800);
            }}
            onClose={closeMaterialStudio}
          />
        </div>
      </div>
    </div>
  );
}

export default MaterialStudioModal;
