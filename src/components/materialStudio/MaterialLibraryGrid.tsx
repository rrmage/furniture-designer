import { type ChangeEvent, type DragEvent, type RefObject } from 'react';
import { Check, Search, Sparkles, Trash2, Upload } from 'lucide-react';
import { useI18n, type TranslationKey } from '../../i18n';
import type {
  CustomTextureEntry,
  FurnitureItem,
  TextureWrapMode,
} from '../../types/domain';
import type { SurfaceTextureOption, TextureDefinition } from '../../utils/primitives';
import { StudioAlert, StudioButton, StudioInput, StudioSelect } from '../ui/StudioPrimitives';

export type FilterTab = 'all' | 'advanced' | 'uploaded' | 'wood' | 'stone' | 'fabric' | 'metal' | 'pattern';

const FILTER_TABS: readonly { id: FilterTab; labelKey: TranslationKey }[] = [
  { id: 'all', labelKey: 'studio.filterAll' },
  { id: 'advanced', labelKey: 'studio.filterAdvanced' },
  { id: 'uploaded', labelKey: 'studio.filterUploaded' },
  { id: 'wood', labelKey: 'studio.filterWood' },
  { id: 'stone', labelKey: 'studio.filterStone' },
  { id: 'fabric', labelKey: 'studio.filterFabric' },
  { id: 'metal', labelKey: 'studio.filterMetal' },
  { id: 'pattern', labelKey: 'studio.filterPattern' },
];

interface MaterialLibraryGridProps {
  visibleOnMobile: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  filter: FilterTab;
  onFilterChange: (tab: FilterTab) => void;
  uploading: boolean;
  uploadError: string;
  uploadName: string;
  onUploadNameChange: (value: string) => void;
  uploadWrap: TextureWrapMode;
  onUploadWrapChange: (wrap: TextureWrapMode) => void;
  dragActive: boolean;
  onDragActiveChange: (active: boolean) => void;
  onDropFile: (e: DragEvent<HTMLDivElement>) => void;
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
  fileInputRef: RefObject<HTMLInputElement>;
  customTextures: CustomTextureEntry[];
  visibleCustomTextures: CustomTextureEntry[];
  visibleFurnitureTextures: TextureDefinition[];
  visibleSurfaceTextures: SurfaceTextureOption[];
  isFurniture: boolean;
  isFloor: boolean;
  selectedItem: FurnitureItem | null;
  activeCustomEntry: CustomTextureEntry | null;
  floorTextureId: string;
  wallTextureId: string;
  floorBase: string;
  wallBase: string;
  furnitureThumbs: Map<string, string>;
  floorThumbs: Map<string, string>;
  wallThumbs: Map<string, string>;
  editingTexId: string | null;
  onEditingTexIdChange: (id: string | null) => void;
  onApplyCustomPattern: (entry: CustomTextureEntry) => void;
  onUpdateCustomTexture: (id: string, patch: Partial<Omit<CustomTextureEntry, 'id' | 'dataUrl'>>) => void;
  onRemoveCustomTexture: (id: string) => void;
  onApplyBuiltInFurniture: (tex: TextureDefinition) => void;
  onApplyBuiltInSurface: (tex: SurfaceTextureOption) => void;
}

export function MaterialLibraryGrid({
  visibleOnMobile,
  search,
  onSearchChange,
  filter,
  onFilterChange,
  uploading,
  uploadError,
  uploadName,
  onUploadNameChange,
  uploadWrap,
  onUploadWrapChange,
  dragActive,
  onDragActiveChange,
  onDropFile,
  onFileChange,
  fileInputRef,
  customTextures,
  visibleCustomTextures,
  visibleFurnitureTextures,
  visibleSurfaceTextures,
  isFurniture,
  isFloor,
  selectedItem,
  activeCustomEntry,
  floorTextureId,
  wallTextureId,
  floorBase,
  wallBase,
  furnitureThumbs,
  floorThumbs,
  wallThumbs,
  editingTexId,
  onEditingTexIdChange,
  onApplyCustomPattern,
  onUpdateCustomTexture,
  onRemoveCustomTexture,
  onApplyBuiltInFurniture,
  onApplyBuiltInSurface,
}: MaterialLibraryGridProps) {
  const t = useI18n((s) => s.t);

  return (
    <div className={`${visibleOnMobile ? 'flex' : 'hidden md:flex'} min-h-0 flex-1 flex-col border-b border-slate-200 md:border-b-0 md:border-r`}>
      <div className="space-y-2.5 border-b border-slate-100 px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <StudioInput
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t('studio.searchPlaceholder')}
              className="h-8 pl-8 text-xs"
            />
          </div>
          <StudioButton
            variant="primary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{uploading ? t('common.uploading') : t('common.upload')}</span>
          </StudioButton>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            className="hidden"
            onChange={onFileChange}
          />
        </div>

        <div className="flex flex-wrap gap-1">
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            const count = tab.id === 'uploaded' ? customTextures.length : null;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onFilterChange(tab.id)}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {tab.id === 'advanced' && <Sparkles className="h-3 w-3" />}
                <span>{t(tab.labelKey)}</span>
                {count !== null && count > 0 && (
                  <span className="rounded bg-slate-200/80 px-1 font-mono text-[10px] text-slate-700">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="studio-scroll min-h-0 flex-1 overflow-y-auto p-4 space-y-5">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            onDragActiveChange(true);
          }}
          onDragLeave={() => onDragActiveChange(false)}
          onDrop={onDropFile}
          className={`rounded-lg border border-dashed p-3 transition-colors ${
            dragActive
              ? 'border-blue-500 bg-blue-50/70'
              : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
          }`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500">
              <Upload className="h-4 w-4" />
            </div>
            <div className="min-w-[160px] flex-1">
              <div className="text-xs font-medium text-slate-800">
                Drop a pattern image here (PNG, JPG, WEBP, SVG)
              </div>
              <div className="text-[11px] text-slate-500">
                Normal &amp; roughness maps are generated automatically for realistic lighting
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <StudioInput
                type="text"
                value={uploadName}
                onChange={(e) => onUploadNameChange(e.target.value)}
                placeholder="Optional name"
                className="h-7 w-[120px] text-[11px]"
              />
              <StudioSelect
                aria-label="Upload wrap mode"
                value={uploadWrap}
                onChange={(e) => onUploadWrapChange(e.target.value as TextureWrapMode)}
                className="h-7 w-[92px] text-[11px]"
              >
                <option value="repeat">Tile</option>
                <option value="mirror">Mirror</option>
              </StudioSelect>
            </div>
          </div>
          {uploadError && (
            <div className="mt-2">
              <StudioAlert variant="danger">{uploadError}</StudioAlert>
            </div>
          )}
        </div>

        {(visibleCustomTextures.length > 0 || filter === 'uploaded') && (
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900">
                Uploaded Patterns ({visibleCustomTextures.length})
              </h3>
            </div>
            {visibleCustomTextures.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-400">
                No custom patterns uploaded yet. Drop an image above or click Upload Pattern.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                {visibleCustomTextures.map((tex) => {
                  const isActive = activeCustomEntry?.id === tex.id;
                  const isEditing = editingTexId === tex.id;
                  return (
                    <div
                      key={tex.id}
                      className={`group relative overflow-hidden rounded-lg border text-left transition-all ${
                        isActive
                          ? 'border-blue-600 ring-2 ring-blue-600/20'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onApplyCustomPattern(tex)}
                        className="block w-full text-left"
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                          <img
                            src={tex.dataUrl}
                            alt={tex.name}
                            className="h-full w-full object-cover"
                          />
                          {isActive && (
                            <span className="absolute left-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white shadow">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                          <span className="absolute bottom-1 right-1 rounded bg-slate-900/75 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-white">
                            {tex.wrapMode === 'mirror' ? 'Mirror' : 'Custom'}
                          </span>
                        </div>
                      </button>
                      <div className="flex items-center justify-between gap-1 bg-white px-2 py-1.5">
                        {isEditing ? (
                          <input
                            type="text"
                            defaultValue={tex.name}
                            autoFocus
                            onBlur={(e) => {
                              onUpdateCustomTexture(tex.id, { name: e.target.value });
                              onEditingTexIdChange(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                onUpdateCustomTexture(tex.id, { name: e.currentTarget.value });
                                onEditingTexIdChange(null);
                              } else if (e.key === 'Escape') {
                                onEditingTexIdChange(null);
                              }
                            }}
                            className="w-full rounded border border-blue-400 px-1 py-0.5 text-[11px] outline-none"
                          />
                        ) : (
                          <button
                            type="button"
                            onDoubleClick={() => onEditingTexIdChange(tex.id)}
                            onClick={() => onApplyCustomPattern(tex)}
                            title="Click to apply, double-click to rename"
                            className="min-w-0 flex-1 truncate text-left text-[11px] font-medium text-slate-800"
                          >
                            {tex.name}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveCustomTexture(tex.id)}
                          title={`Delete ${tex.name}`}
                          aria-label={`Delete ${tex.name}`}
                          className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {filter !== 'uploaded' && (
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900">
                {isFurniture
                  ? `Furniture Materials (${visibleFurnitureTextures.length})`
                  : isFloor
                    ? `Floor Surfaces (${visibleSurfaceTextures.length})`
                    : `Wall Finishes (${visibleSurfaceTextures.length})`}
              </h3>
              <span className="text-[11px] text-slate-400">
                Includes auto normal &amp; roughness maps
              </span>
            </div>

            {isFurniture ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                {visibleFurnitureTextures.map((tex) => {
                  const isActive = !activeCustomEntry && selectedItem?.material === tex.name;
                  const thumb = furnitureThumbs.get(tex.name);
                  return (
                    <button
                      key={tex.name}
                      type="button"
                      onClick={() => onApplyBuiltInFurniture(tex)}
                      className={`group overflow-hidden rounded-lg border text-left transition-all ${
                        isActive
                          ? 'border-blue-600 ring-2 ring-blue-600/20'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={tex.name}
                            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                          />
                        ) : (
                          <div className="h-full w-full" style={{ backgroundColor: tex.color }} />
                        )}
                        {isActive && (
                          <span className="absolute left-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white shadow">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                        {tex.advanced && (
                          <span className="absolute right-1.5 top-1.5 rounded bg-slate-900/80 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-300">
                            PBR
                          </span>
                        )}
                      </div>
                      <div className="bg-white px-2 py-1.5">
                        <div className="truncate text-[11px] font-semibold text-slate-900">
                          {tex.name}
                        </div>
                        <div className="truncate text-[10px] text-slate-500">
                          {tex.description || `${tex.type} · r${tex.roughness} m${tex.metalness}`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                {visibleSurfaceTextures.map((tex) => {
                  const isActive = !activeCustomEntry && (isFloor ? floorTextureId : wallTextureId) === tex.id;
                  const thumb = (isFloor ? floorThumbs : wallThumbs).get(tex.id);
                  return (
                    <button
                      key={tex.id}
                      type="button"
                      onClick={() => onApplyBuiltInSurface(tex)}
                      className={`group overflow-hidden rounded-lg border text-left transition-all ${
                        isActive
                          ? 'border-blue-600 ring-2 ring-blue-600/20'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                        <div
                          className="h-full w-full bg-cover bg-center transition-transform duration-200 group-hover:scale-105"
                          style={{
                            backgroundImage: thumb ? `url("${thumb}")` : undefined,
                            backgroundColor: isFloor ? floorBase : wallBase,
                          }}
                        />
                        <div
                          className="pointer-events-none absolute inset-0"
                          style={{
                            backgroundColor: isFloor ? floorBase : wallBase,
                            mixBlendMode: 'multiply',
                            opacity: 0.72,
                          }}
                        />
                        {isActive && (
                          <span className="absolute left-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white shadow">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                        {tex.advanced && (
                          <span className="absolute right-1.5 top-1.5 rounded bg-slate-900/80 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-300">
                            PBR
                          </span>
                        )}
                      </div>
                      <div className="bg-white px-2 py-1.5">
                        <div className="truncate text-[11px] font-semibold text-slate-900">
                          {tex.name}
                        </div>
                        <div className="truncate text-[10px] text-slate-500">
                          {tex.description || `roughness ${tex.roughness}`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
