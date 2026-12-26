import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Image as ImageIcon,
  Layers,
  Palette,
  Trash2,
  Upload,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import type { CustomTextureEntry, FurnitureItem } from '../../types/domain';
import { MATERIAL_CATEGORIES, TEXTURES } from '../../utils/primitives';
import { isSolidCuttablePartition } from '../../utils/architecture';
import { getFurnitureTextureDataUrl, processUploadedTexture } from '../../utils/texturePainters';
import { StudioAlert, StudioButton, StudioSwitch } from '../ui/StudioPrimitives';
import { InspectorSection } from './InspectorSection';

type MaterialSwatch = (typeof TEXTURES)[number];

interface FurnitureMaterialSectionProps {
  item: FurnitureItem;
  isCustomModel: boolean;
  customTextures: CustomTextureEntry[];
  updateFurniture: (id: string | number, updates: Partial<FurnitureItem> & Record<string, unknown>) => void;
  addCustomTexture: (input: {
    name?: string;
    dataUrl: string;
    category?: string;
    wrapMode?: 'repeat' | 'mirror';
    defaultRoughness?: number;
    defaultMetalness?: number;
    defaultBumpScale?: number;
    defaultRepeat?: number;
  }) => CustomTextureEntry | null;
  removeCustomTexture: (id: string) => void;
  openMaterialStudio: (target?: 'furniture' | 'floor' | 'wall') => void;
}

export function FurnitureMaterialSection({
  item,
  isCustomModel,
  customTextures,
  updateFurniture,
  addCustomTexture,
  removeCustomTexture,
  openMaterialStudio,
}: FurnitureMaterialSectionProps) {
  const t = useI18n((s) => s.t);
  const textureThumbs = useMemo(() => {
    const map: Record<string, string> = {};
    for (const tex of TEXTURES) {
      map[tex.name] = getFurnitureTextureDataUrl(tex.name);
    }
    return map;
  }, []);
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const patternInputRef = useRef<HTMLInputElement | null>(null);
  const itemId = item.id;

  const handleMaterialSelect = (texture: MaterialSwatch) => {
    updateFurniture(itemId, {
      ...(isSolidCuttablePartition(item) ? { matchRoomWall: false } : {}),
      ...(isCustomModel ? { useOriginalMaterial: false } : {}),
      material: texture.name,
      customTextureId: undefined,
      color: texture.color,
      roughness: texture.roughness,
      metalness: texture.metalness,
      textureBumpScale: texture.bumpScale ?? 1,
      textureClearcoat: texture.clearcoat ?? 0,
      textureTint: null,
      transparent: texture.transparent || false,
      opacity: texture.opacity || 1,
    });
  };

  const handleCustomColor = (color: string) => {
    updateFurniture(itemId, {
      ...(isSolidCuttablePartition(item) ? { matchRoomWall: false } : {}),
      ...(isCustomModel ? { useOriginalMaterial: false } : {}),
      color,
      material: undefined,
      customTextureId: undefined,
    });
  };

  const handleApplyCustomPattern = (textureEntry: CustomTextureEntry) => {
    updateFurniture(itemId, {
      ...(isSolidCuttablePartition(item) ? { matchRoomWall: false } : {}),
      ...(isCustomModel ? { useOriginalMaterial: false } : {}),
      customTextureId: textureEntry.id,
      material: undefined,
      textureRepeat: item.textureRepeat || textureEntry.defaultRepeat || 2,
      textureWrapMode: item.textureWrapMode || textureEntry.wrapMode || 'repeat',
      textureBumpScale: textureEntry.defaultBumpScale ?? 1,
      roughness: textureEntry.defaultRoughness ?? 0.65,
      metalness: textureEntry.defaultMetalness ?? 0.02,
      textureClearcoat: 0,
      transparent: false,
      opacity: 1,
    });
  };

  const handlePatternUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      const processed = await processUploadedTexture(file);
      const entry = addCustomTexture(processed);
      if (entry) {
        handleApplyCustomPattern(entry);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('palette.uploadError');
      setUploadError(msg || t('palette.uploadError'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <InspectorSection
      icon={<Palette className="h-3.5 w-3.5" />}
      title={t('inspector.materialTexture')}
      right={
        <button
          type="button"
          onClick={() => openMaterialStudio('furniture')}
          className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
          title={t('palette.openStudioTitle')}
        >
          <Layers className="h-2.5 w-2.5" />
          <span>{t('palette.studio')}</span>
        </button>
      }
    >
      {isCustomModel && (
        <div className="border-b border-slate-100 pb-2">
          <StudioSwitch
            id="custom-model-original-mat"
            label={t('inspector.useOriginalGlb')}
            checked={item.useOriginalMaterial !== false}
            onChange={(val) => updateFurniture(itemId, { useOriginalMaterial: val })}
            className="w-full"
          />
        </div>
      )}
      <p className="text-[11px] text-slate-500">
        {isCustomModel && item.useOriginalMaterial !== false
          ? t('inspector.glbHint')
          : item.customTextureId
            ? `${t('common.custom')}: ${customTextures.find((tex) => tex.id === item.customTextureId)?.name || t('studio.filterUploaded')}`
            : typeof item.material === 'string' && item.material
              ? t('inspector.activeMaterial', { name: item.material })
              : t('inspector.selectSwatchHint')}
      </p>

      <div className="space-y-2.5">
        {MATERIAL_CATEGORIES.map((category) => {
          const categoryTextures = TEXTURES.filter((tex) => tex.type === category.type);
          return (
            <div key={category.type} className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
                <Layers className="h-3 w-3 text-slate-400" />
                <span>{category.name}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {categoryTextures.map((texture) => {
                  const isActive = !item.customTextureId && (item.material
                    ? item.material === texture.name
                    : item.color === texture.color && !item.material);
                  const thumbUrl = textureThumbs[texture.name];
                  return (
                    <button
                      key={texture.name}
                      type="button"
                      onClick={() => handleMaterialSelect(texture)}
                      title={`${texture.name}${texture.advanced ? ' (PBR)' : ''} — roughness ${texture.roughness}, metalness ${texture.metalness}`}
                      aria-label={texture.name}
                      aria-pressed={isActive}
                      className={`relative h-7 w-7 overflow-hidden rounded-md border transition-transform hover:scale-105 ${
                        isActive
                          ? 'border-blue-600 ring-2 ring-blue-600/30 scale-105'
                          : 'border-black/15'
                      }`}
                      style={{
                        backgroundColor: texture.color,
                        opacity: texture.transparent ? 0.55 : 1,
                      }}
                    >
                      {thumbUrl && !texture.transparent && (
                        <img
                          src={thumbUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      )}
                      {texture.advanced && (
                        <span
                          className="pointer-events-none absolute right-0 top-0 h-1.5 w-1.5 rounded-bl-sm bg-blue-500 ring-1 ring-white/80"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t border-slate-100 pt-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-800">
            <ImageIcon className="h-3.5 w-3.5 text-slate-500" />
            {t('inspector.customPatterns')}
          </span>
          <StudioButton
            variant="secondary"
            size="xs"
            onClick={() => patternInputRef.current?.click()}
            disabled={uploading}
          >
            <Upload className="h-3 w-3" />
            <span>{uploading ? t('common.uploading') : t('common.upload')}</span>
          </StudioButton>
          <input
            ref={patternInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            className="hidden"
            onChange={handlePatternUpload}
          />
        </div>

        {uploadError && <StudioAlert variant="danger">{uploadError}</StudioAlert>}

        {customTextures.length === 0 ? (
          <p className="text-[11px] text-slate-400">
            {t('inspector.customPatternsEmpty')}
          </p>
        ) : (
          <div className="grid grid-cols-4 gap-1.5">
            {customTextures.map((tex) => {
              const isActive = item.customTextureId === tex.id;
              return (
                <div
                  key={tex.id}
                  title={tex.name}
                  className={`group relative aspect-square overflow-hidden rounded-md border ${
                    isActive
                      ? 'border-blue-600 ring-2 ring-blue-600/25'
                      : 'border-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleApplyCustomPattern(tex)}
                    aria-pressed={isActive}
                    className="h-full w-full block"
                  >
                    <img src={tex.dataUrl} alt={tex.name} className="h-full w-full object-cover" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeCustomTexture(tex.id)}
                    title={`${t('common.delete')} ${tex.name}`}
                    aria-label={`${t('common.delete')} ${tex.name}`}
                    className="absolute right-0.5 top-0.5 hidden h-4 w-4 items-center justify-center rounded bg-slate-900/80 text-white group-hover:flex hover:bg-red-600"
                  >
                    <Trash2 className="h-2.5 w-2.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {(item.customTextureId || item.material) && (
          <div className="space-y-2 rounded-md border border-slate-200/80 bg-slate-50/70 p-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                {t('inspector.mappingPbr')}
              </span>
              <div className="flex rounded border border-slate-200 bg-white p-0.5 text-[10px]">
                {(['repeat', 'mirror'] as const).map((mode) => {
                  const activeWrap = item.textureWrapMode || 'repeat';
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => updateFurniture(itemId, { textureWrapMode: mode })}
                      className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                        activeWrap === mode
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {mode === 'repeat' ? t('palette.tile') : t('palette.mirror')}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-[10px] text-slate-600">
                  <span>{t('inspector.scale')}</span>
                  <span className="font-mono tabular-nums">{item.textureRepeat || 1}×</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={10}
                  step={0.5}
                  value={item.textureRepeat || 1}
                  onChange={(e) => updateFurniture(itemId, { textureRepeat: parseFloat(e.target.value) })}
                  aria-label={t('inspector.scale')}
                  className="w-full"
                />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-[10px] text-slate-600">
                  <span>{t('palette.rotation')}</span>
                  <span className="font-mono tabular-nums">{item.textureRotation || 0}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={5}
                  value={item.textureRotation || 0}
                  onChange={(e) => updateFurniture(itemId, { textureRotation: parseFloat(e.target.value) })}
                  aria-label={t('palette.rotation')}
                  className="w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-[10px] text-slate-600">
                  <span>{t('inspector.rough')}</span>
                  <span className="font-mono tabular-nums">{(item.roughness ?? 0.65).toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={item.roughness ?? 0.65}
                  onChange={(e) => updateFurniture(itemId, { roughness: parseFloat(e.target.value) })}
                  aria-label={t('palette.roughness')}
                  className="w-full"
                />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-[10px] text-slate-600">
                  <span>{t('inspector.metal')}</span>
                  <span className="font-mono tabular-nums">{(item.metalness ?? 0).toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={item.metalness ?? 0}
                  onChange={(e) => updateFurniture(itemId, { metalness: parseFloat(e.target.value) })}
                  aria-label={t('inspector.metal')}
                  className="w-full"
                />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-[10px] text-slate-600">
                  <span>{t('palette.relief')}</span>
                  <span className="font-mono tabular-nums">{(item.textureBumpScale ?? 1).toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={3}
                  step={0.1}
                  value={item.textureBumpScale ?? 1}
                  onChange={(e) => updateFurniture(itemId, { textureBumpScale: parseFloat(e.target.value) })}
                  aria-label={t('palette.relief')}
                  className="w-full"
                />
              </div>
            </div>

            {item.customTextureId && (
              <button
                type="button"
                onClick={() => updateFurniture(itemId, { customTextureId: undefined })}
                className="text-[11px] font-medium text-blue-700 hover:text-blue-800"
              >
                {t('inspector.removePattern')}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-slate-100 pt-2.5 flex items-center justify-between">
        <label className="text-[11px] text-slate-600">{t('inspector.customColor')}</label>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-slate-500">{item.color}</span>
          <input
            type="color"
            value={/^#[0-9a-f]{6}$/i.test(item.color || '') ? item.color : '#8b4513'}
            onChange={(e) => handleCustomColor(e.target.value)}
            className="h-6 w-8 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
          />
        </div>
      </div>
    </InspectorSection>
  );
}
