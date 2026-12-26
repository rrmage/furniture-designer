import {
  ChevronsRight,
  DollarSign,
  DoorOpen,
  Grid3X3,
  Link2,
  RotateCw,
  Ruler,
  SlidersHorizontal,
  Trash2,
  Unlink2,
  Wrench,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useI18n } from '../i18n';
import { useStore } from '../store/useStore';
import { normalizeRotation } from '../utils/rotation';
import { getRoomsBounds } from '../utils/rooms';
import { OPENING_DEFAULTS, isSolidCuttablePartition } from '../utils/architecture';
import MeasurePanel from './MeasurePanel';
import FurnitureIcon from './FurnitureIcon';
import ExplodeSettingsPanel from './ExplodeSettingsPanel';
import { InspectorSection } from './properties/InspectorSection';
import { InspectorDisplayControls } from './properties/InspectorDisplayControls';
import { OpeningPropertiesForm } from './properties/OpeningPropertiesForm';
import { FurnitureMaterialSection } from './properties/FurnitureMaterialSection';
import { StudioButton, StudioInput, StudioSwitch } from './ui/StudioPrimitives';

interface PropertiesPanelProps {
  onCollapse?: () => void;
  isDrawer?: boolean;
}

type RotationAxis = 'x' | 'y' | 'z';
type DimensionKey = 'width' | 'depth' | 'height';

function PropertiesPanel({ onCollapse, isDrawer = false }: PropertiesPanelProps) {
  const {
    selectedIds, selectedOpeningId, rooms, furniture, openings,
    updateFurniture, updateFurniturePrice, removeFurniture, getSelectedFurniture,
    moveFurniture, rotateFurniture, groupSelected, ungroupSelected, editMode,
    addOpening, updateOpening, moveOpening, removeOpening,
    measureMode, snapToGrid, setSnapToGrid, smartSnap, setSmartSnap, gridSize, setGridSize,
    showDimensions, setShowDimensions, showErgonomics, setShowErgonomics,
    animateSelection, setAnimateSelection,
    customTextures, addCustomTexture, removeCustomTexture,
    openFurnitureBuilder,
    openMaterialStudio,
    explodedItemId,
    setExplodedItemId,
    explodeSettings,
    setExplodeSettings,
    resetExplodeSettings,
  } = useStore(
    useShallow((s) => ({
      selectedIds: s.selectedIds,
      selectedOpeningId: s.selectedOpeningId,
      rooms: s.rooms,
      furniture: s.furniture,
      openings: s.openings,
      updateFurniture: s.updateFurniture,
      updateFurniturePrice: s.updateFurniturePrice,
      removeFurniture: s.removeFurniture,
      getSelectedFurniture: s.getSelectedFurniture,
      moveFurniture: s.moveFurniture,
      rotateFurniture: s.rotateFurniture,
      groupSelected: s.groupSelected,
      ungroupSelected: s.ungroupSelected,
      editMode: s.editMode,
      addOpening: s.addOpening,
      updateOpening: s.updateOpening,
      moveOpening: s.moveOpening,
      removeOpening: s.removeOpening,
      measureMode: s.measureMode,
      snapToGrid: s.snapToGrid,
      setSnapToGrid: s.setSnapToGrid,
      smartSnap: s.smartSnap,
      setSmartSnap: s.setSmartSnap,
      gridSize: s.gridSize,
      setGridSize: s.setGridSize,
      showDimensions: s.showDimensions,
      setShowDimensions: s.setShowDimensions,
      showErgonomics: s.showErgonomics,
      setShowErgonomics: s.setShowErgonomics,
      animateSelection: s.animateSelection,
      setAnimateSelection: s.setAnimateSelection,
      customTextures: s.customTextures,
      addCustomTexture: s.addCustomTexture,
      removeCustomTexture: s.removeCustomTexture,
      openFurnitureBuilder: s.openFurnitureBuilder,
      openMaterialStudio: s.openMaterialStudio,
      explodedItemId: s.explodedItemId,
      setExplodedItemId: s.setExplodedItemId,
      explodeSettings: s.explodeSettings,
      setExplodeSettings: s.setExplodeSettings,
      resetExplodeSettings: s.resetExplodeSettings,
    }))
  );
  const t = useI18n((s) => s.t);
  const selectedItem = getSelectedFurniture();
  const selectedOpening = !selectedItem && selectedOpeningId != null
    ? openings.find((o) => o.id === selectedOpeningId) || null
    : null;
  const bounds = getRoomsBounds(rooms);

  const header = (
    <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
      <div className="flex items-center gap-2 min-w-0">
        <SlidersHorizontal className="h-4 w-4 shrink-0 text-slate-500" />
        <h2 className="truncate text-xs font-semibold text-slate-900 tracking-tight">{t('app.inspector')}</h2>
      </div>
      {onCollapse && (
        <button
          type="button"
          onClick={onCollapse}
          title={t('inspector.hide')}
          aria-label={t('inspector.hide')}
          className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <ChevronsRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );

  const asideClass = isDrawer
    ? 'studio-scroll flex h-full w-full flex-col overflow-y-auto bg-white pb-safe'
    : 'studio-scroll flex w-[292px] shrink-0 flex-col overflow-y-auto border-l border-slate-200 bg-white';

  if (measureMode) {
    return <MeasurePanel onCollapse={onCollapse} isDrawer={isDrawer} />;
  }

  if (selectedOpening) {
    return (
      <aside className={asideClass}>
        {header}
        <OpeningPropertiesForm
          opening={selectedOpening}
          rooms={rooms}
          furniture={furniture}
          snapToGrid={snapToGrid}
          gridSize={gridSize}
          showDimensions={showDimensions}
          setShowDimensions={setShowDimensions}
          updateOpening={updateOpening}
          moveOpening={moveOpening}
          removeOpening={removeOpening}
        />
      </aside>
    );
  }

  if (!selectedItem) {
    return (
      <aside className={asideClass}>
        {header}
        <InspectorDisplayControls
          snapToGrid={snapToGrid}
          setSnapToGrid={setSnapToGrid}
          gridSize={gridSize}
          setGridSize={setGridSize}
          smartSnap={smartSnap}
          setSmartSnap={setSmartSnap}
          showDimensions={showDimensions}
          setShowDimensions={setShowDimensions}
          showErgonomics={showErgonomics}
          setShowErgonomics={setShowErgonomics}
          animateSelection={animateSelection}
          setAnimateSelection={setAnimateSelection}
        />
      </aside>
    );
  }

  const itemId = selectedItem.id;
  const rotation = normalizeRotation(selectedItem.rotation);
  const isGrouped = selectedItem.groupId != null;
  const isCustomModel = selectedItem.type === 'custom-model' || Boolean(selectedItem.customModelId);

  const handlePositionChange = (axis: 'x' | 'y', value: string) => {
    const num = Number(value);
    if (!Number.isFinite(num)) return;
    if (axis === 'x') {
      moveFurniture(itemId, num, selectedItem.y);
    } else {
      moveFurniture(itemId, selectedItem.x, num);
    }
  };

  const handleDimensionChange = (key: DimensionKey, value: string) => {
    const num = parseInt(value, 10);
    if (!Number.isFinite(num)) return;
    const max = key === 'height' ? 500 : Math.max(bounds.width, bounds.depth);
    updateFurniture(itemId, { [key]: Math.max(1, Math.min(num, max)) });
  };

  const handleRotationChange = (axis: RotationAxis, value: string) => {
    const num = parseInt(value, 10);
    updateFurniture(itemId, {
      rotation: {
        ...rotation,
        [axis]: Number.isFinite(num) ? num : 0,
      },
    });
  };

  return (
    <aside className={asideClass}>
      {header}

      <div className="p-3 space-y-3">
        <InspectorSection
          icon={<FurnitureIcon type={selectedItem.type} color={selectedItem.color} size={24} />}
          title={selectedItem.name}
          right={
            isGrouped ? (
              <span className="text-[11px] font-medium text-blue-700">{t('inspector.group')}</span>
            ) : null
          }
        >
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">X (cm)</label>
              <StudioInput
                type="number"
                step={snapToGrid ? gridSize : 1}
                value={selectedItem.x}
                onChange={(e) => handlePositionChange('x', e.target.value)}
                className="font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500">Y (cm)</label>
              <StudioInput
                type="number"
                step={snapToGrid ? gridSize : 1}
                value={selectedItem.y}
                onChange={(e) => handlePositionChange('y', e.target.value)}
                className="font-mono tabular-nums"
              />
            </div>
          </div>

          <StudioButton
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={() => moveFurniture(
              itemId,
              Math.round(selectedItem.x / gridSize) * gridSize,
              Math.round(selectedItem.y / gridSize) * gridSize
            )}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            <span>{t('inspector.snapBtn', { size: gridSize })}</span>
          </StudioButton>
        </InspectorSection>

        {selectedItem.customBuild && (
          <InspectorSection icon={<Wrench className="h-3.5 w-3.5 text-blue-600" />} title={t('inspector.customAssembly')}>
            <div className="flex items-center justify-between text-[11px] text-slate-600">
              <span>{t('inspector.parts', { count: selectedItem.customBuild.parts.length })}</span>
              <span className="font-mono tabular-nums">
                {t('inspector.fasteners', { count: selectedItem.customBuild.joints.reduce((s, j) => s + (j.quantity || 1), 0) })}
              </span>
            </div>
            <StudioSwitch
              id="custom-build-fasteners"
              label={t('inspector.showFasteners')}
              checked={selectedItem.customBuild.showFasteners !== false}
              onChange={(val) => updateFurniture(itemId, {
                customBuild: {
                  ...selectedItem.customBuild!,
                  showFasteners: val,
                },
              })}
              className="w-full"
            />
            <StudioSwitch
              id="custom-build-exploded"
              label={t('inspector.explodedView')}
              checked={explodedItemId === selectedItem.id}
              onChange={(val) => setExplodedItemId(val ? selectedItem.id : null)}
              className="w-full"
            />
            {explodedItemId === selectedItem.id && (
              <ExplodeSettingsPanel
                variant="inline"
                settings={explodeSettings}
                onChange={setExplodeSettings}
                onReset={resetExplodeSettings}
              />
            )}
            <StudioButton
              variant="accent"
              size="sm"
              className="w-full"
              onClick={() => openFurnitureBuilder({
                itemId: selectedItem.id,
                blueprintId: selectedItem.customBuild?.blueprintId ?? null,
              })}
            >
              <Wrench className="h-3.5 w-3.5" />
              <span>{t('inspector.editParts')}</span>
            </StudioButton>
          </InspectorSection>
        )}

        {isSolidCuttablePartition(selectedItem) && (
          <InspectorSection icon={<DoorOpen className="h-3.5 w-3.5" />} title={t('inspector.partitionWall')}>
            <StudioSwitch
              id="partition-match-room-wall"
              label={t('inspector.matchRoomWall')}
              checked={selectedItem.matchRoomWall !== false}
              onChange={(val) => updateFurniture(itemId, { matchRoomWall: val })}
              className="w-full"
            />
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <StudioButton
                variant="secondary"
                size="xs"
                onClick={() => addOpening({
                  ...OPENING_DEFAULTS.door,
                  hostType: 'partition',
                  partitionId: selectedItem.id,
                  offset: selectedItem.width / 2,
                })}
              >
                {t('inspector.insertDoor')}
              </StudioButton>
              <StudioButton
                variant="secondary"
                size="xs"
                onClick={() => addOpening({
                  ...OPENING_DEFAULTS.window,
                  hostType: 'partition',
                  partitionId: selectedItem.id,
                  offset: selectedItem.width / 2,
                })}
              >
                {t('inspector.insertWindow')}
              </StudioButton>
            </div>
          </InspectorSection>
        )}

        <InspectorSection icon={<RotateCw className="h-3.5 w-3.5" />} title={t('inspector.rotationDeg')}>
          {([
            { axis: 'x', label: t('inspector.tiltX') },
            { axis: 'y', label: t('inspector.yawY') },
            { axis: 'z', label: t('inspector.rollZ') },
          ] as const).map(({ axis, label }) => (
            <div key={axis} className="space-y-1">
              <label className="text-[11px] text-slate-500">{label}</label>
              <div className="flex items-center gap-1">
                <StudioInput
                  type="number"
                  value={rotation[axis]}
                  onChange={(e) => handleRotationChange(axis, e.target.value)}
                  className="font-mono tabular-nums"
                />
                <StudioButton size="sm" onClick={() => rotateFurniture(itemId, axis, 90)}>
                  +90°
                </StudioButton>
                <StudioButton size="sm" onClick={() => rotateFurniture(itemId, axis, -90)}>
                  −90°
                </StudioButton>
              </div>
            </div>
          ))}
        </InspectorSection>

        <InspectorSection
          icon={<Ruler className="h-3.5 w-3.5" />}
          title={t('inspector.dimensions')}
          right={
            <StudioSwitch
              id="selected-show-dimensions"
              label={<span className="text-[11px] text-slate-500">{t('inspector.labels')}</span>}
              checked={showDimensions}
              onChange={setShowDimensions}
            />
          }
        >
          <div className="grid grid-cols-3 gap-2">
            {([
              { key: 'width', label: t('inspector.width') },
              { key: 'depth', label: t('inspector.depth') },
              { key: 'height', label: t('inspector.height') },
            ] as const).map(({ key, label }) => (
              <div key={key} className="space-y-1">
                <label className="text-[11px] text-slate-500">{label}</label>
                <StudioInput
                  type="number"
                  min="1"
                  value={selectedItem[key]}
                  onChange={(e) => handleDimensionChange(key, e.target.value)}
                  className="font-mono tabular-nums px-2"
                />
              </div>
            ))}
          </div>
        </InspectorSection>

        <FurnitureMaterialSection
          item={selectedItem}
          isCustomModel={isCustomModel}
          customTextures={customTextures}
          updateFurniture={updateFurniture}
          addCustomTexture={addCustomTexture}
          removeCustomTexture={removeCustomTexture}
          openMaterialStudio={openMaterialStudio}
        />

        <InspectorSection icon={<DollarSign className="h-3.5 w-3.5" />} title={t('inspector.price')}>
          <div className="relative">
            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
              $
            </span>
            <StudioInput
              type="number"
              min="0"
              step="1"
              value={selectedItem.price ?? 0}
              onChange={(e) => updateFurniturePrice(itemId, e.target.value)}
              className="pl-6 font-mono text-sm font-semibold tabular-nums text-slate-900"
            />
          </div>
        </InspectorSection>

        {editMode && (
          <InspectorSection icon={<Link2 className="h-3.5 w-3.5" />} title={t('inspector.grouping')}>
            {selectedIds.length > 1 && (
              <p className="text-[11px] text-slate-500">
                {t('inspector.selectedCount', { count: selectedIds.length })}
              </p>
            )}
            {isGrouped ? (
              <StudioButton
                variant="secondary"
                className="w-full"
                onClick={() => ungroupSelected(itemId)}
              >
                <Unlink2 className="h-3.5 w-3.5" />
                <span>{t('inspector.ungroup')}</span>
              </StudioButton>
            ) : (
              <StudioButton
                variant="secondary"
                className="w-full"
                onClick={groupSelected}
                disabled={selectedIds.length < 2}
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>{t('inspector.groupSelected', { count: selectedIds.length })}</span>
              </StudioButton>
            )}
          </InspectorSection>
        )}

        <StudioButton
          variant="outline-danger"
          size="md"
          className="w-full"
          onClick={() => removeFurniture(itemId)}
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>{t('inspector.removeItem')}</span>
        </StudioButton>
      </div>
    </aside>
  );
}

export default PropertiesPanel;
