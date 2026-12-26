import { Check, Grid, RotateCcw } from 'lucide-react';
import { useI18n } from '../../i18n';
import type { CustomTextureEntry, FurnitureItem, Room, TextureWrapMode } from '../../types/domain';
import { StudioButton } from '../ui/StudioPrimitives';
import { TiledPreviewSquare } from './TiledPreviewSquare';

const ROTATION_PRESETS = [0, 45, 90, 180] as const;

export interface MappingPatch {
  repeat?: number;
  rotation?: number;
  wrap?: TextureWrapMode;
  roughness?: number;
  metalness?: number;
  bump?: number;
  tint?: string | null;
}

interface MaterialTuningSidebarProps {
  visibleOnMobile: boolean;
  previewImageUrl: string;
  previewTintColor: string | null;
  previewLabel: string;
  activeRepeat: number;
  activeRotation: number;
  activeWrap: TextureWrapMode;
  activeRoughness: number;
  activeMetalness: number;
  activeBump: number;
  activeTint: string | null;
  activeCustomEntry: CustomTextureEntry | null;
  isFurniture: boolean;
  selectedItem: FurnitureItem | null;
  rooms: Room[];
  targetRoom: Room | undefined;
  applyAllNotice: boolean;
  onUpdateProp: (patch: MappingPatch) => void;
  onResetMapping: () => void;
  onCopyAllRooms: () => void;
  onClose: () => void;
}

export function MaterialTuningSidebar({
  visibleOnMobile,
  previewImageUrl,
  previewTintColor,
  previewLabel,
  activeRepeat,
  activeRotation,
  activeWrap,
  activeRoughness,
  activeMetalness,
  activeBump,
  activeTint,
  activeCustomEntry,
  isFurniture,
  selectedItem,
  rooms,
  targetRoom,
  applyAllNotice,
  onUpdateProp,
  onResetMapping,
  onCopyAllRooms,
  onClose,
}: MaterialTuningSidebarProps) {
  const t = useI18n((s) => s.t);

  return (
    <aside className={`${visibleOnMobile ? 'flex' : 'hidden md:flex'} studio-scroll pb-safe w-full shrink-0 flex-1 flex-col overflow-y-auto bg-slate-50/70 p-4 space-y-4 md:w-[290px] md:flex-none`}>
      <TiledPreviewSquare
        imageUrl={previewImageUrl}
        tintColor={previewTintColor}
        repeat={activeRepeat}
        rotationDeg={activeRotation}
        wrapMode={activeWrap}
        roughness={activeRoughness}
        bumpScale={activeBump}
        label={previewLabel}
      />

      <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold text-slate-900">Mapping &amp; PBR</h4>
          <button
            type="button"
            onClick={onResetMapping}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:text-blue-800"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-600">Pattern scale</span>
            <span className="font-mono tabular-nums text-slate-800">{activeRepeat.toFixed(1)}×</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={isFurniture ? 8 : 10}
            step={0.5}
            value={activeRepeat}
            onChange={(e) => onUpdateProp({ repeat: parseFloat(e.target.value) })}
            className="w-full"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-600">Rotation</span>
            <span className="font-mono tabular-nums text-slate-800">{Math.round(activeRotation)}°</span>
          </div>
          <input
            type="range"
            min={0}
            max={360}
            step={5}
            value={activeRotation}
            onChange={(e) => onUpdateProp({ rotation: parseInt(e.target.value, 10) })}
            className="w-full"
          />
          <div className="grid grid-cols-4 gap-1 pt-0.5">
            {ROTATION_PRESETS.map((deg) => (
              <button
                key={deg}
                type="button"
                onClick={() => onUpdateProp({ rotation: deg })}
                className={`rounded border py-0.5 font-mono text-[10px] transition-colors ${
                  Math.round(activeRotation) === deg
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {deg}°
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <span className="text-[11px] text-slate-600">Edge tiling</span>
          <div className="grid grid-cols-2 gap-1.5">
            {([
              { id: 'repeat', label: t('studio.repeatTile') },
              { id: 'mirror', label: t('studio.mirrorSeamless') },
            ] as const).map((opt) => (
              <StudioButton
                key={opt.id}
                size="xs"
                active={activeWrap === opt.id}
                onClick={() => onUpdateProp({ wrap: opt.id })}
              >
                {opt.label}
              </StudioButton>
            ))}
          </div>
        </div>

        <div className="space-y-1 border-t border-slate-100 pt-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-600">Roughness (gloss ↔ matte)</span>
            <span className="font-mono tabular-nums text-slate-800">{activeRoughness.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.02}
            value={activeRoughness}
            onChange={(e) => onUpdateProp({ roughness: parseFloat(e.target.value) })}
            className="w-full"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-600">Metalness</span>
            <span className="font-mono tabular-nums text-slate-800">{activeMetalness.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={activeMetalness}
            onChange={(e) => onUpdateProp({ metalness: parseFloat(e.target.value) })}
            className="w-full"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-600">Relief depth</span>
            <span className="font-mono tabular-nums text-slate-800">{activeBump.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={2.4}
            step={0.05}
            value={activeBump}
            onChange={(e) => onUpdateProp({ bump: parseFloat(e.target.value) })}
            className="w-full"
          />
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
          <span className="text-[11px] text-slate-600">
            {activeCustomEntry && isFurniture ? 'Pattern tint' : 'Base color'}
          </span>
          <div className="flex items-center gap-1.5">
            {activeCustomEntry && isFurniture && selectedItem?.textureTint && (
              <button
                type="button"
                onClick={() => onUpdateProp({ tint: null })}
                className="text-[10px] font-medium text-blue-700 hover:underline"
              >
                Clear
              </button>
            )}
            <input
              type="color"
              value={/^#[0-9a-f]{6}$/i.test(activeTint || '') ? (activeTint as string) : '#ffffff'}
              disabled={Boolean(activeCustomEntry && !isFurniture)}
              onChange={(e) => onUpdateProp({ tint: e.target.value })}
              className="h-6 w-8 cursor-pointer rounded border border-slate-300 bg-transparent p-0 disabled:opacity-40"
            />
          </div>
        </div>
      </div>

      {!isFurniture && rooms.length > 1 && targetRoom && (
        <StudioButton
          variant="secondary"
          size="sm"
          className="w-full"
          onClick={onCopyAllRooms}
        >
          {applyAllNotice ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Grid className="h-3.5 w-3.5" />}
          <span>{applyAllNotice ? t('common.done') : t('studio.copyAllRooms')}</span>
        </StudioButton>
      )}

      <StudioButton variant="accent" size="md" className="w-full" onClick={onClose}>
        {t('common.done')}
      </StudioButton>
    </aside>
  );
}
