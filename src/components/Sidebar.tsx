import { type DragEvent, type KeyboardEvent, Suspense, lazy, useMemo, useState } from 'react';
import {
  Box,
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  Cylinder,
  Hexagon,
  LayoutGrid,
  Lightbulb,
  Octagon,
  Pencil,
  Search,
  Shapes,
  Square,
  Trash2,
  Triangle,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { translateCatalogItemName, translateCategory, useI18n } from '../i18n';
import { useStore } from '../store/useStore';
import { type CatalogItem, FURNITURE_CATALOG } from '../utils/catalog';
import { PRIMITIVES } from '../utils/primitives';
import { getActiveRoom } from '../utils/rooms';
import { formatBytes } from '../utils/idb';
import { cloneCustomSpec } from '../utils/customFurniture';
import ErrorBoundary from './ErrorBoundary';
import FurnitureIcon from './FurnitureIcon';
import PaletteSelector from './PaletteSelector';
import type { CustomFurnitureBlueprint, CustomFurnitureSpec, CustomModelEntry, OpeningKind } from '../types/domain';

const ImportModelModal = lazy(() => import('./ImportModelModal'));

const getPrimitiveIcon = (type: string) => {
  switch (type) {
    case 'cylinder':
      return <Cylinder className="h-4 w-4" />;
    case 'cone':
    case 'pyramid':
      return <Triangle className="h-4 w-4" />;
    case 'sphere':
    case 'hemisphere':
      return <Octagon className="h-4 w-4" />;
    case 'torus':
    case 'arch':
      return <Hexagon className="h-4 w-4" />;
    case 'plane':
      return <Square className="h-4 w-4" />;
    default:
      return <Box className="h-4 w-4" />;
  }
};

interface CustomModelDragPayload {
  type: 'custom-model';
  customModelId: string;
  name: string;
  width: number;
  depth: number;
  height: number;
  price: number;
  color: string;
  useOriginalMaterial: boolean;
}

interface CustomBuildDragPayload {
  type: 'custom-build';
  name: string;
  width: number;
  depth: number;
  height: number;
  price: number;
  color: string;
  customBuild: CustomFurnitureSpec;
}

interface SidebarProps {
  onCollapse?: () => void;
  isDrawer?: boolean;
  onItemAdded?: () => void;
}

function Sidebar({ onCollapse, isDrawer = false, onItemAdded }: SidebarProps) {
  const {
    addFurniture,
    addFurnitureToActiveRoom,
    addOpeningToActiveRoom,
    customModels,
    addCustomModelToRoom,
    removeCustomModel,
    customBlueprints,
    addCustomBlueprintToRoom,
    removeCustomBlueprint,
    openFurnitureBuilder,
    rooms,
    activeRoomId,
    editMode,
  } = useStore(
    useShallow((s) => ({
      addFurniture: s.addFurniture,
      addFurnitureToActiveRoom: s.addFurnitureToActiveRoom,
      addOpeningToActiveRoom: s.addOpeningToActiveRoom,
      customModels: s.customModels,
      addCustomModelToRoom: s.addCustomModelToRoom,
      removeCustomModel: s.removeCustomModel,
      customBlueprints: s.customBlueprints,
      addCustomBlueprintToRoom: s.addCustomBlueprintToRoom,
      removeCustomBlueprint: s.removeCustomBlueprint,
      openFurnitureBuilder: s.openFurnitureBuilder,
      rooms: s.rooms,
      activeRoomId: s.activeRoomId,
      editMode: s.editMode,
    }))
  );
  const locale = useI18n((s) => s.locale);
  const t = useI18n((s) => s.t);
  const activeRoom = getActiveRoom(rooms, activeRoomId) || rooms[0];
  const [openCategory, setOpenCategory] = useState(FURNITURE_CATALOG[0]?.category || '');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [modelsOpen, setModelsOpen] = useState(true);
  const [customBuildsOpen, setCustomBuildsOpen] = useState(true);
  const [showImportModel, setShowImportModel] = useState(false);

  const normalizedQuery = catalogQuery.trim().toLowerCase();
  const filteredCatalog = useMemo(() => {
    if (!normalizedQuery) return FURNITURE_CATALOG;
    return FURNITURE_CATALOG.map((cat) => {
      const catMatches =
        cat.category.toLowerCase().includes(normalizedQuery) ||
        translateCategory(locale, cat.category).toLowerCase().includes(normalizedQuery);
      if (catMatches) return cat;
      const items = cat.items.filter((item) => {
        const localizedName = translateCatalogItemName(locale, item.name).toLowerCase();
        return (
          item.name.toLowerCase().includes(normalizedQuery) ||
          localizedName.includes(normalizedQuery) ||
          item.type.toLowerCase().includes(normalizedQuery)
        );
      });
      return { ...cat, items };
    }).filter((cat) => cat.items.length > 0);
  }, [locale, normalizedQuery]);

  const toCustomModelPayload = (model: CustomModelEntry): CustomModelDragPayload => ({
    type: 'custom-model',
    customModelId: model.id,
    name: model.name,
    width: model.defaultWidth,
    depth: model.defaultDepth,
    height: model.defaultHeight,
    price: model.price || 0,
    color: '#cbd5e1',
    useOriginalMaterial: true,
  });

  const toCustomBuildPayload = (bp: CustomFurnitureBlueprint): CustomBuildDragPayload => ({
    type: 'custom-build',
    name: bp.name,
    width: bp.width,
    depth: bp.depth,
    height: bp.height,
    price: bp.price,
    color: bp.spec.parts[0]?.color || '#c49a6c',
    customBuild: {
      ...cloneCustomSpec(bp.spec),
      blueprintId: bp.id,
    },
  });

  const localizeCatalogItem = (item: CatalogItem): CatalogItem => ({
    ...item,
    name: translateCatalogItemName(locale, item.name),
  });

  const handleDragStart = (
    e: DragEvent<HTMLElement>,
    item: CatalogItem | CustomModelDragPayload | CustomBuildDragPayload
  ) => {
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('application/json', JSON.stringify(item));
  };

  const handleAddClick = (item: CatalogItem) => {
    const localized = localizeCatalogItem(item);
    if (localized.isOpening) {
      addOpeningToActiveRoom({
        ...localized,
        kind: (localized.kind || localized.type) as OpeningKind,
      });
    } else {
      addFurnitureToActiveRoom(localized);
    }
    onItemAdded?.();
  };

  const handleItemKeyDown = (e: KeyboardEvent<HTMLElement>, item: CatalogItem) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleAddClick(item);
    }
  };

  return (
    <aside
      className={`studio-scroll flex shrink-0 flex-col overflow-y-auto bg-white ${
        isDrawer
          ? 'h-full w-full pb-safe'
          : 'w-[276px] border-r border-slate-200'
      }`}
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <LayoutGrid className="h-4 w-4 shrink-0 text-slate-500" />
          <h2 className="truncate text-xs font-semibold text-slate-900 tracking-tight">{t('app.catalog')}</h2>
        </div>
        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            title={t('sidebar.hideCatalog')}
            aria-label={t('sidebar.hideCatalog')}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 lg:h-auto lg:w-auto lg:p-1"
          >
            <ChevronsLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex-1 space-y-3 p-3">
        <p className="text-[11px] leading-relaxed text-slate-500 px-0.5">
          {t('sidebar.placeHint', { room: activeRoom?.name || t('sidebar.activeRoom') })}
        </p>

        <PaletteSelector />

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={catalogQuery}
            onChange={(e) => setCatalogQuery(e.target.value)}
            placeholder={t('sidebar.searchCatalog')}
            aria-label={t('sidebar.searchCatalog')}
            className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-8 pr-7 text-xs text-slate-800 placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
          {catalogQuery && (
            <button
              type="button"
              onClick={() => setCatalogQuery('')}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {filteredCatalog.length === 0 ? (
            <div className="px-3 py-5 text-center text-xs text-slate-500">
              {t('sidebar.noCatalogMatches', { query: catalogQuery.trim() })}
            </div>
          ) : (
            filteredCatalog.map((category) => {
              const isOpen = Boolean(normalizedQuery) || openCategory === category.category;
              return (
                <div key={category.category}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!normalizedQuery) {
                        setOpenCategory(isOpen ? '' : category.category);
                      }
                    }}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors hover:bg-slate-50"
                  >
                    <span className="text-xs font-semibold text-slate-800">{translateCategory(locale, category.category)}</span>
                    <span className="flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                      <span>{category.items.length}</span>
                      {isOpen ? (
                        <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="space-y-1.5 border-t border-slate-100 p-2 bg-slate-50/50">
                      {category.items.map((item) => {
                        const displayName = translateCatalogItemName(locale, item.name);
                        const dragPayload = localizeCatalogItem(item);
                        return (
                          <div
                            key={`${item.type}:${item.name}`}
                            draggable
                            role="button"
                            tabIndex={0}
                            aria-label={`Add ${displayName} to the active room, or drag it onto the plan`}
                            title={
                              item.isOpening
                                ? `Click to add to ${activeRoom?.name || 'the active room'}, or drag near any wall or partition`
                                : `Click to add to ${activeRoom?.name || 'the active room'}, or drag to place`
                            }
                            onClick={() => handleAddClick(item)}
                            onKeyDown={(e) => handleItemKeyDown(e, item)}
                            onDragStart={(e) => handleDragStart(e, dragPayload)}
                            className="group flex cursor-grab items-center gap-2.5 rounded-md border border-slate-200 bg-white p-2 transition-all hover:border-slate-300 hover:shadow-[0_1px_4px_rgba(15,23,42,0.06)] active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/35"
                          >
                            <div className="shrink-0 rounded bg-slate-50 p-1 border border-slate-100">
                              <FurnitureIcon type={item.type} color={item.color} size={38} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                                {displayName}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                                {item.isOpening
                                  ? `${item.width}×${item.height} cm${(item.sillHeight ?? 0) > 0 ? ` · sill ${item.sillHeight}` : ''}`
                                  : `${item.width}×${item.depth}×${item.height} cm`}
                              </div>
                              <div className="text-[11px] font-semibold text-slate-800 font-mono tabular-nums">
                                ${item.price}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-3 py-2.5">
            <button
              type="button"
              onClick={() => setCustomBuildsOpen((v) => !v)}
              aria-expanded={customBuildsOpen}
              className="flex flex-1 items-center gap-1.5 text-left text-xs font-semibold text-slate-900 hover:text-blue-700 transition-colors"
            >
              <Wrench className="h-3.5 w-3.5 text-blue-600 shrink-0" />
              <span className="truncate">{t('sidebar.customFurniture')}</span>
              {customBlueprints.length > 0 && (
                <span className="text-[11px] font-normal text-slate-400 tabular-nums">
                  ({customBlueprints.length})
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => openFurnitureBuilder()}
              title={t('sidebar.buildTitle')}
              className="inline-flex h-6 items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 text-[11px] font-semibold text-blue-700 hover:border-blue-300 hover:bg-blue-100 transition-colors"
            >
              <Wrench className="h-3 w-3" />
              <span>{t('sidebar.build')}</span>
            </button>
          </div>

          {customBuildsOpen && (
            <div className="border-t border-slate-100 bg-slate-50/50 p-2 space-y-1.5">
              {customBlueprints.length === 0 ? (
                <p className="px-1 py-1.5 text-[11px] leading-snug text-slate-500">
                  {t('sidebar.customEmpty')}
                </p>
              ) : (
                customBlueprints.map((bp) => {
                  const dragPayload = toCustomBuildPayload(bp);
                  const fastenerCount = bp.spec.joints.reduce((sum, j) => sum + (j.quantity || 1), 0);
                  return (
                    <div
                      key={bp.id}
                      draggable
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        addCustomBlueprintToRoom(bp);
                        onItemAdded?.();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          addCustomBlueprintToRoom(bp);
                          onItemAdded?.();
                        }
                      }}
                      onDragStart={(e) => handleDragStart(e, dragPayload)}
                      className="group flex cursor-grab items-center gap-2.5 rounded-md border border-slate-200 bg-white p-2 transition-all hover:border-slate-300 hover:shadow-[0_1px_4px_rgba(15,23,42,0.06)] active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/35"
                    >
                      <div className="shrink-0 rounded bg-slate-50 p-1 border border-slate-100">
                        <FurnitureIcon type="custom-build" color={bp.spec.parts[0]?.color || '#c49a6c'} size={38} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                          {bp.name}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {bp.width}×{bp.depth}×{bp.height} cm
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                          {t('sidebar.partsCount', { parts: bp.spec.parts.length, fasteners: fastenerCount })} · ${bp.price.toFixed(0)}
                        </div>
                      </div>
                      <div className="flex flex-col gap-0.5 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openFurnitureBuilder({ blueprintId: bp.id });
                          }}
                          title={`Edit ${bp.name}`}
                          className="rounded p-1 text-slate-400 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeCustomBlueprint(bp.id);
                          }}
                          title={`Delete ${bp.name}`}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </section>

        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-3 py-2.5">
            <button
              type="button"
              onClick={() => setModelsOpen((v) => !v)}
              aria-expanded={modelsOpen}
              className="flex flex-1 items-center gap-1.5 text-left text-xs font-semibold text-slate-900 hover:text-blue-700 transition-colors"
            >
              <Box className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              <span className="truncate">{t('sidebar.importedModels')}</span>
              {customModels.length > 0 && (
                <span className="text-[11px] font-normal text-slate-400 tabular-nums">
                  ({customModels.length})
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowImportModel(true)}
              title={t('sidebar.importModelTitle')}
              className="inline-flex h-6 items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 text-[11px] font-medium text-slate-700 hover:border-slate-300 hover:bg-white hover:text-slate-900 transition-colors"
            >
              <Upload className="h-3 w-3" />
              <span>.GLB</span>
            </button>
          </div>

          {modelsOpen && (
            <div className="border-t border-slate-100 bg-slate-50/50 p-2 space-y-1.5">
              {customModels.length === 0 ? (
                <p className="px-1 py-1.5 text-[11px] leading-snug text-slate-500">
                  {t('sidebar.importedEmpty')}
                </p>
              ) : (
                customModels.map((model) => {
                  const dragPayload = toCustomModelPayload(model);
                  return (
                    <div
                      key={model.id}
                      draggable
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        addCustomModelToRoom(model);
                        onItemAdded?.();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          addCustomModelToRoom(model);
                          onItemAdded?.();
                        }
                      }}
                      onDragStart={(e) => handleDragStart(e, dragPayload)}
                      className="group flex cursor-grab items-center gap-2.5 rounded-md border border-slate-200 bg-white p-2 transition-all hover:border-slate-300 hover:shadow-[0_1px_4px_rgba(15,23,42,0.06)] active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/35"
                    >
                      <div className="shrink-0 rounded bg-slate-50 p-1 border border-slate-100">
                        <FurnitureIcon type="custom-model" color="#64748b" size={38} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                          {model.name}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {model.defaultWidth}×{model.defaultDepth}×{model.defaultHeight} cm
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                          {model.meshCount} {model.meshCount === 1 ? 'mesh' : 'meshes'} · {formatBytes(model.sizeBytes)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeCustomModel(model.id);
                        }}
                        title={`Delete ${model.name} from library`}
                        aria-label={`Delete ${model.name}`}
                        className="rounded p-1 text-slate-400 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 hover:bg-red-50 hover:text-red-600 transition-all"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </section>

        {editMode && (
          <section className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <Shapes className="h-3.5 w-3.5 text-slate-500" />
              <span>{t('sidebar.primitives')}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {PRIMITIVES.map((prim) => (
                <button
                  key={prim.type}
                  type="button"
                  onClick={() => {
                    const room = activeRoom || { x: 0, y: 0, width: 500, depth: 400 };
                    const centerX = room.x + room.width / 2 - prim.width / 2;
                    const centerY = room.y + room.depth / 2 - prim.depth / 2;
                    addFurniture({
                      ...prim,
                      x: centerX,
                      y: centerY,
                      rotation: { x: 0, y: 0, z: 0 },
                      isPrimitive: true,
                    });
                    onItemAdded?.();
                  }}
                  className="flex flex-col items-center justify-center gap-1 rounded-md border border-slate-200 bg-slate-50/70 px-1.5 py-2 text-slate-700 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-900"
                >
                  {getPrimitiveIcon(prim.type)}
                  <span className="text-[10px] font-medium truncate max-w-full">{prim.name}</span>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              {t('sidebar.primitivesHint')}
            </p>
          </section>
        )}

        <div className="rounded-lg border border-slate-200/80 bg-slate-50 p-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-800">
            <Lightbulb className="h-3.5 w-3.5 text-slate-500" />
            <span>{t('sidebar.quickTips')}</span>
          </div>
          <ul className="space-y-1 text-[11px] leading-snug text-slate-500 list-disc pl-4">
            <li>{t('sidebar.tip1')}</li>
            <li>{t('sidebar.tip2')}</li>
            <li>{t('sidebar.tip3')}</li>
            <li>{t('sidebar.tip4')}</li>
          </ul>
        </div>
      </div>

      {showImportModel && (
        <ErrorBoundary variant="silent" resetKey={showImportModel}>
          <Suspense fallback={null}>
            <ImportModelModal
              show={showImportModel}
              onHide={() => setShowImportModel(false)}
            />
          </Suspense>
        </ErrorBoundary>
      )}
    </aside>
  );
}

export default Sidebar;
