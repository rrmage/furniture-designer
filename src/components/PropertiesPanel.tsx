import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  ChevronsRight,
  DollarSign,
  DoorOpen,
  Grid3X3,
  Image as ImageIcon,
  Layers,
  Link2,
  Palette,
  RotateCw,
  Ruler,
  SlidersHorizontal,
  Trash2,
  Unlink2,
  Upload,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import type { CustomTextureEntry, OpeningKind } from '../types/domain';
import { TEXTURES, MATERIAL_CATEGORIES } from '../utils/primitives';
import { processUploadedTexture } from '../utils/texturePainters';
import { normalizeRotation } from '../utils/rotation';
import { getRoomsBounds } from '../utils/rooms';
import {
  OPENING_DEFAULTS,
  OPENING_KINDS,
  getHostWallGeometry,
  isSolidCuttablePartition,
  resolveOpeningTransform,
} from '../utils/architecture';
import MeasurePanel from './MeasurePanel';
import FurnitureIcon from './FurnitureIcon';
import {
  StudioAlert,
  StudioButton,
  StudioInput,
  StudioSelect,
  StudioSwitch,
} from './ui/StudioPrimitives';

interface InspectorSectionProps {
  icon: ReactNode;
  title: string;
  right?: ReactNode;
  children: ReactNode;
}

function InspectorSection({ icon, title, right, children }: InspectorSectionProps) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-slate-500 shrink-0">{icon}</span>
          <h3 className="truncate text-xs font-semibold text-slate-900">{title}</h3>
        </div>
        {right}
      </div>
      <div className="p-3 space-y-2.5">{children}</div>
    </section>
  );
}

interface PropertiesPanelProps {
  onCollapse?: () => void;
}

type MaterialSwatch = (typeof TEXTURES)[number];
type WallSide = 'top' | 'right' | 'bottom' | 'left';
type RotationAxis = 'x' | 'y' | 'z';
type DimensionKey = 'width' | 'depth' | 'height';

const WALL_SIDES: readonly WallSide[] = ['top', 'right', 'bottom', 'left'];

function PropertiesPanel({ onCollapse }: PropertiesPanelProps) {
  const {
    selectedIds, selectedOpeningId, rooms, furniture, openings,
    updateFurniture, updateFurniturePrice, removeFurniture, getSelectedFurniture,
    moveFurniture, rotateFurniture, groupSelected, ungroupSelected, editMode,
    addOpening, updateOpening, moveOpening, removeOpening,
    measureMode, snapToGrid, setSnapToGrid, gridSize, setGridSize,
    showDimensions, setShowDimensions,
    customTextures, addCustomTexture, removeCustomTexture,
  } = useStore();
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const patternInputRef = useRef<HTMLInputElement | null>(null);
  const selectedItem = getSelectedFurniture();
  const selectedOpening = !selectedItem && selectedOpeningId != null
    ? openings.find((o) => o.id === selectedOpeningId) || null
    : null;
  const bounds = getRoomsBounds(rooms);

  const header = (
    <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
      <div className="flex items-center gap-2 min-w-0">
        <SlidersHorizontal className="h-4 w-4 shrink-0 text-slate-500" />
        <h2 className="truncate text-xs font-semibold text-slate-900 tracking-tight">Inspector</h2>
      </div>
      {onCollapse && (
        <button
          type="button"
          onClick={onCollapse}
          title="Hide inspector"
          aria-label="Hide inspector"
          className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <ChevronsRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );

  if (measureMode) {
    return <MeasurePanel onCollapse={onCollapse} />;
  }

  if (selectedOpening) {
    const tr = resolveOpeningTransform(selectedOpening, rooms, furniture);
    const hostGeom = getHostWallGeometry(selectedOpening, rooms, furniture);
    const maxOffset = hostGeom ? Math.max(20, Math.round(hostGeom.length - selectedOpening.width / 2 - 2)) : 500;
    const minOffset = Math.min(maxOffset, Math.round(selectedOpening.width / 2 + 2));
    const currentHostKey = selectedOpening.hostType === 'partition'
      ? `partition:${selectedOpening.partitionId}`
      : `room:${selectedOpening.roomId}:${selectedOpening.wall}`;

    const hostOptions: Array<{ key: string; label: string }> = [];
    for (const room of rooms) {
      for (const wall of WALL_SIDES) {
        hostOptions.push({
          key: `room:${room.id}:${wall}`,
          label: `${room.name} · ${wall[0].toUpperCase()}${wall.slice(1)} wall`,
        });
      }
    }
    for (const item of furniture) {
      if (isSolidCuttablePartition(item)) {
        hostOptions.push({
          key: `partition:${item.id}`,
          label: `Partition · ${item.name}`,
        });
      }
    }

    const handleHostChange = (val: string) => {
      if (val.startsWith('partition:')) {
        const rawPid = val.slice('partition:'.length);
        const matchedPart = furniture.find((f) => String(f.id) === rawPid);
        const partitionId = matchedPart ? matchedPart.id : rawPid;
        moveOpening(selectedOpening.id, { hostType: 'partition', partitionId });
      } else if (val.startsWith('room:')) {
        const [, rIdStr, wall] = val.split(':');
        const matchedRoom = rooms.find((r) => String(r.id) === rIdStr);
        moveOpening(selectedOpening.id, {
          hostType: 'room',
          roomId: matchedRoom ? matchedRoom.id : rIdStr,
          wall: wall as WallSide,
        });
      }
    };

    const hasSwingLeaf = ['door', 'double-door', 'sliding-door'].includes(selectedOpening.kind);
    const isHingedDoor = selectedOpening.kind === 'door' || selectedOpening.kind === 'double-door';
    const isWindow = selectedOpening.kind === 'window' || selectedOpening.kind === 'window-wide';

    return (
      <aside className="studio-scroll flex w-[292px] shrink-0 flex-col overflow-y-auto border-l border-slate-200 bg-white">
        {header}

        <div className="p-3 space-y-3">
          <InspectorSection
            icon={<FurnitureIcon type={selectedOpening.kind} color={selectedOpening.leafColor} size={24} />}
            title={selectedOpening.name}
            right={
              tr && (
                <span className="text-[10px] font-medium text-slate-400 truncate max-w-[100px]">
                  {tr.label}
                </span>
              )
            }
          >
            <div className="space-y-1">
              <label htmlFor="opening-kind" className="text-[11px] text-slate-500">Type</label>
              <StudioSelect
                id="opening-kind"
                value={selectedOpening.kind}
                onChange={(e) => updateOpening(selectedOpening.id, { kind: e.target.value as OpeningKind })}
              >
                {OPENING_KINDS.map((kind) => (
                  <option key={kind} value={kind}>{OPENING_DEFAULTS[kind].name}</option>
                ))}
              </StudioSelect>
            </div>

            <div className="space-y-1">
              <label htmlFor="opening-host" className="text-[11px] text-slate-500">Host Wall / Partition</label>
              <StudioSelect
                id="opening-host"
                value={currentHostKey}
                onChange={(e) => handleHostChange(e.target.value)}
              >
                {hostOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>{opt.label}</option>
                ))}
              </StudioSelect>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="opening-offset" className="text-slate-500">Wall offset (cm)</label>
                <span className="font-mono tabular-nums text-slate-700">{Math.round(selectedOpening.offset)} cm</span>
              </div>
              <input
                id="opening-offset"
                type="range"
                min={minOffset}
                max={maxOffset}
                step={snapToGrid ? gridSize : 1}
                value={selectedOpening.offset}
                onChange={(e) => moveOpening(selectedOpening.id, { offset: Number(e.target.value) })}
                className="w-full"
              />
            </div>
          </InspectorSection>

          <InspectorSection
            icon={<Ruler className="h-3.5 w-3.5" />}
            title="Dimensions"
            right={
              <StudioSwitch
                id="opening-show-dimensions"
                label={<span className="text-[11px] text-slate-500">Labels</span>}
                checked={showDimensions}
                onChange={setShowDimensions}
              />
            }
          >
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">Width</label>
                <StudioInput
                  type="number"
                  min={35}
                  value={selectedOpening.width}
                  onChange={(e) => updateOpening(selectedOpening.id, { width: Number(e.target.value) })}
                  className="font-mono tabular-nums px-2"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">Height</label>
                <StudioInput
                  type="number"
                  min={30}
                  value={selectedOpening.height}
                  onChange={(e) => updateOpening(selectedOpening.id, { height: Number(e.target.value) })}
                  className="font-mono tabular-nums px-2"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">Sill</label>
                <StudioInput
                  type="number"
                  min={0}
                  value={selectedOpening.sillHeight}
                  onChange={(e) => updateOpening(selectedOpening.id, { sillHeight: Number(e.target.value) })}
                  className="font-mono tabular-nums px-2"
                />
              </div>
            </div>
            <StudioSwitch
              id="opening-arch-top"
              label="Arched header"
              checked={Boolean(selectedOpening.archTop)}
              onChange={(val) => updateOpening(selectedOpening.id, { archTop: val })}
              className="w-full pt-1"
            />
          </InspectorSection>

          {hasSwingLeaf && (
            <InspectorSection icon={<DoorOpen className="h-3.5 w-3.5" />} title={selectedOpening.kind === 'sliding-door' ? 'Sliding Leaf' : 'Swing & Hinge'}>
              {selectedOpening.kind === 'door' && (
                <div className="space-y-1">
                  <span className="text-[11px] text-slate-500">Hinge side</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['left', 'right'] as const).map((side) => (
                      <StudioButton
                        key={side}
                        size="sm"
                        active={selectedOpening.hinge === side}
                        onClick={() => updateOpening(selectedOpening.id, { hinge: side })}
                      >
                        {side === 'left' ? 'Left Hinge' : 'Right Hinge'}
                      </StudioButton>
                    ))}
                  </div>
                </div>
              )}

              {isHingedDoor && (
                <div className="space-y-1">
                  <span className="text-[11px] text-slate-500">Swing direction</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['in', 'out'] as const).map((dir) => (
                      <StudioButton
                        key={dir}
                        size="sm"
                        active={selectedOpening.swing === dir}
                        onClick={() => updateOpening(selectedOpening.id, { swing: dir })}
                      >
                        {dir === 'in' ? 'Inward' : 'Outward'}
                      </StudioButton>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">
                    {selectedOpening.kind === 'sliding-door' ? 'Slide open' : 'Open angle'}
                  </span>
                  <span className="font-mono tabular-nums text-slate-700">
                    {selectedOpening.kind === 'sliding-door'
                      ? `${Math.round(((selectedOpening.openAngle ?? 0) / 110) * 100)}%`
                      : `${selectedOpening.openAngle ?? 0}°`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={110}
                  step={5}
                  value={selectedOpening.openAngle ?? 0}
                  onChange={(e) => updateOpening(selectedOpening.id, { openAngle: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
            </InspectorSection>
          )}

          <InspectorSection icon={<Palette className="h-3.5 w-3.5" />} title="Finish Colors">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] text-slate-600">Frame / Trim</label>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-slate-500">{selectedOpening.frameColor}</span>
                <input
                  type="color"
                  value={selectedOpening.frameColor || '#f4f1ea'}
                  onChange={(e) => updateOpening(selectedOpening.id, { frameColor: e.target.value })}
                  className="h-6 w-8 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                />
              </div>
            </div>
            {selectedOpening.kind !== 'opening' && (
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] text-slate-600">
                  {isWindow || selectedOpening.kind === 'sliding-door' ? 'Glazing / Tint' : 'Door Leaf'}
                </label>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-slate-500">{selectedOpening.leafColor}</span>
                  <input
                    type="color"
                    value={selectedOpening.leafColor || '#d4b896'}
                    onChange={(e) => updateOpening(selectedOpening.id, { leafColor: e.target.value })}
                    className="h-6 w-8 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                  />
                </div>
              </div>
            )}
          </InspectorSection>

          <InspectorSection icon={<DollarSign className="h-3.5 w-3.5" />} title="Price">
            <div className="relative">
              <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                $
              </span>
              <StudioInput
                type="number"
                min="0"
                step="1"
                value={selectedOpening.price ?? 0}
                onChange={(e) => updateOpening(selectedOpening.id, { price: parseFloat(e.target.value) || 0 })}
                className="pl-6 font-mono text-sm font-semibold tabular-nums text-slate-900"
              />
            </div>
          </InspectorSection>

          <StudioButton
            variant="outline-danger"
            size="md"
            className="w-full"
            onClick={() => removeOpening(selectedOpening.id)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Remove {selectedOpening.name}</span>
          </StudioButton>
        </div>
      </aside>
    );
  }

  if (!selectedItem) {
    return (
      <aside className="studio-scroll flex w-[292px] shrink-0 flex-col overflow-y-auto border-l border-slate-200 bg-white">
        {header}
        <div className="p-3 space-y-3">
          <InspectorSection icon={<Grid3X3 className="h-3.5 w-3.5" />} title="Grid & Display">
            <StudioSwitch
              id="settings-snap-to-grid"
              label="Snap to grid"
              checked={snapToGrid}
              onChange={setSnapToGrid}
              className="w-full"
            />
            <div className="space-y-1">
              <label htmlFor="settings-grid-size" className="text-[11px] font-medium text-slate-600">
                Grid spacing (cm)
              </label>
              <StudioSelect
                id="settings-grid-size"
                value={gridSize}
                onChange={(e) => setGridSize(Number(e.target.value))}
              >
                <option value={5}>5 cm (Fine)</option>
                <option value={10}>10 cm (Default)</option>
                <option value={20}>20 cm</option>
                <option value={25}>25 cm</option>
                <option value={50}>50 cm (Coarse)</option>
              </StudioSelect>
              <p className="text-[11px] text-slate-500">
                Aligns dragged items to {gridSize} cm increments in 2D and 3D.
              </p>
            </div>
            <div className="border-t border-slate-100 pt-2.5">
              <StudioSwitch
                id="settings-show-dimensions"
                label="Dimension labels on selection"
                checked={showDimensions}
                onChange={setShowDimensions}
                className="w-full"
              />
            </div>
          </InspectorSection>

          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center">
            <p className="text-xs font-medium text-slate-600">No item selected</p>
            <p className="mt-1 text-[11px] text-slate-400">
              Click any furniture piece, door, window, or partition on the canvas to adjust its properties.
            </p>
          </div>
        </div>
      </aside>
    );
  }

  const itemId = selectedItem.id;
  const rotation = normalizeRotation(selectedItem.rotation);
  const isGrouped = selectedItem.groupId != null;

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

  const handlePriceChange = (price: string) => {
    updateFurniturePrice(itemId, price);
  };

  const isCustomModel = selectedItem.type === 'custom-model' || Boolean(selectedItem.customModelId);

  const handleMaterialSelect = (texture: MaterialSwatch) => {
    updateFurniture(itemId, {
      ...(isSolidCuttablePartition(selectedItem) ? { matchRoomWall: false } : {}),
      ...(isCustomModel ? { useOriginalMaterial: false } : {}),
      material: texture.name,
      customTextureId: undefined,
      color: texture.color,
      roughness: texture.roughness,
      metalness: texture.metalness,
      transparent: texture.transparent || false,
      opacity: texture.opacity || 1,
    });
  };

  const handleCustomColor = (color: string) => {
    updateFurniture(itemId, {
      ...(isSolidCuttablePartition(selectedItem) ? { matchRoomWall: false } : {}),
      ...(isCustomModel ? { useOriginalMaterial: false } : {}),
      color,
      material: undefined,
      customTextureId: undefined,
    });
  };

  const handleApplyCustomPattern = (textureEntry: CustomTextureEntry) => {
    updateFurniture(itemId, {
      ...(isSolidCuttablePartition(selectedItem) ? { matchRoomWall: false } : {}),
      ...(isCustomModel ? { useOriginalMaterial: false } : {}),
      customTextureId: textureEntry.id,
      material: undefined,
      textureRepeat: selectedItem.textureRepeat || 2,
      roughness: 0.65,
      metalness: 0.02,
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
      const msg = err instanceof Error ? err.message : 'Could not upload pattern image.';
      setUploadError(msg || 'Could not upload pattern image.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <aside className="studio-scroll flex w-[292px] shrink-0 flex-col overflow-y-auto border-l border-slate-200 bg-white">
      {header}

      <div className="p-3 space-y-3">
        <InspectorSection
          icon={<FurnitureIcon type={selectedItem.type} color={selectedItem.color} size={24} />}
          title={selectedItem.name}
          right={
            isGrouped ? (
              <span className="text-[11px] font-medium text-blue-700">Group</span>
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
            <span>Snap to {gridSize} cm Grid</span>
          </StudioButton>
        </InspectorSection>

        {isSolidCuttablePartition(selectedItem) && (
          <InspectorSection icon={<DoorOpen className="h-3.5 w-3.5" />} title="Partition Wall">
            <StudioSwitch
              id="partition-match-room-wall"
              label="Match room wall finish"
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
                + Insert Door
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
                + Insert Window
              </StudioButton>
            </div>
          </InspectorSection>
        )}

        <InspectorSection icon={<RotateCw className="h-3.5 w-3.5" />} title="Rotation (degrees)">
          {([
            { axis: 'x', label: 'X (tilt)' },
            { axis: 'y', label: 'Y (yaw)' },
            { axis: 'z', label: 'Z (roll)' },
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
          title="Dimensions"
          right={
            <StudioSwitch
              id="selected-show-dimensions"
              label={<span className="text-[11px] text-slate-500">Labels</span>}
              checked={showDimensions}
              onChange={setShowDimensions}
            />
          }
        >
          <div className="grid grid-cols-3 gap-2">
            {([
              { key: 'width', label: 'Width' },
              { key: 'depth', label: 'Depth' },
              { key: 'height', label: 'Height' },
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

        <InspectorSection icon={<Palette className="h-3.5 w-3.5" />} title="Material & Texture">
          {isCustomModel && (
            <div className="border-b border-slate-100 pb-2">
              <StudioSwitch
                id="custom-model-original-mat"
                label="Use original GLB textures"
                checked={selectedItem.useOriginalMaterial !== false}
                onChange={(val) => updateFurniture(itemId, { useOriginalMaterial: val })}
                className="w-full"
              />
            </div>
          )}
          <p className="text-[11px] text-slate-500">
            {isCustomModel && selectedItem.useOriginalMaterial !== false
              ? 'Showing embedded GLB materials. Pick a swatch or pattern to override.'
              : selectedItem.customTextureId
                ? `Custom: ${customTextures.find((t) => t.id === selectedItem.customTextureId)?.name || 'Uploaded'}`
                : typeof selectedItem.material === 'string' && selectedItem.material
                  ? `Active: ${selectedItem.material}`
                  : 'Select a swatch or upload a pattern.'}
          </p>

          <div className="space-y-2.5">
            {MATERIAL_CATEGORIES.map((category) => {
              const categoryTextures = TEXTURES.filter((t) => t.type === category.type);
              return (
                <div key={category.type} className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
                    <Layers className="h-3 w-3 text-slate-400" />
                    <span>{category.name}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {categoryTextures.map((texture) => {
                      const isActive = !selectedItem.customTextureId && (selectedItem.material
                        ? selectedItem.material === texture.name
                        : selectedItem.color === texture.color && !selectedItem.material);
                      return (
                        <button
                          key={texture.name}
                          type="button"
                          onClick={() => handleMaterialSelect(texture)}
                          title={`${texture.name} — roughness ${texture.roughness}, metalness ${texture.metalness}`}
                          aria-label={texture.name}
                          aria-pressed={isActive}
                          className={`h-7 w-7 rounded-md border transition-transform hover:scale-105 ${
                            isActive
                              ? 'border-blue-600 ring-2 ring-blue-600/30 scale-105'
                              : 'border-black/15'
                          }`}
                          style={{
                            backgroundColor: texture.color,
                            opacity: texture.transparent ? 0.55 : 1,
                          }}
                        />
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
                Custom Patterns
              </span>
              <StudioButton
                variant="secondary"
                size="xs"
                onClick={() => patternInputRef.current?.click()}
                disabled={uploading}
              >
                <Upload className="h-3 w-3" />
                <span>{uploading ? 'Uploading…' : 'Upload'}</span>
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
                Upload PNG, JPG, WEBP, or SVG patterns to wrap this item.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-4 gap-1.5">
                  {customTextures.map((tex) => {
                    const isActive = selectedItem.customTextureId === tex.id;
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
                          title={`Delete ${tex.name}`}
                          aria-label={`Delete ${tex.name}`}
                          className="absolute right-0.5 top-0.5 hidden h-4 w-4 items-center justify-center rounded bg-slate-900/80 text-white group-hover:flex hover:bg-red-600"
                        >
                          <Trash2 className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {selectedItem.customTextureId && (
                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-600">Pattern Scale</span>
                      <span className="font-mono tabular-nums text-slate-800">{selectedItem.textureRepeat || 2}×</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={6}
                      step={0.5}
                      value={selectedItem.textureRepeat || 2}
                      onChange={(e) => updateFurniture(itemId, { textureRepeat: parseFloat(e.target.value) })}
                      className="w-full"
                    />
                    <button
                      type="button"
                      onClick={() => updateFurniture(itemId, { customTextureId: undefined })}
                      className="text-[11px] font-medium text-blue-700 hover:text-blue-800"
                    >
                      Remove pattern from item
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="border-t border-slate-100 pt-2.5 flex items-center justify-between">
            <label className="text-[11px] text-slate-600">Custom Color</label>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-slate-500">{selectedItem.color}</span>
              <input
                type="color"
                value={/^#[0-9a-f]{6}$/i.test(selectedItem.color || '') ? selectedItem.color : '#8b4513'}
                onChange={(e) => handleCustomColor(e.target.value)}
                className="h-6 w-8 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
              />
            </div>
          </div>
        </InspectorSection>

        <InspectorSection icon={<DollarSign className="h-3.5 w-3.5" />} title="Price">
          <div className="relative">
            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
              $
            </span>
            <StudioInput
              type="number"
              min="0"
              step="1"
              value={selectedItem.price ?? 0}
              onChange={(e) => handlePriceChange(e.target.value)}
              className="pl-6 font-mono text-sm font-semibold tabular-nums text-slate-900"
            />
          </div>
        </InspectorSection>

        {editMode && (
          <InspectorSection icon={<Link2 className="h-3.5 w-3.5" />} title="Grouping">
            {selectedIds.length > 1 && (
              <p className="text-[11px] text-slate-500">
                {selectedIds.length} items selected
              </p>
            )}
            {isGrouped ? (
              <StudioButton
                variant="secondary"
                className="w-full"
                onClick={() => ungroupSelected(itemId)}
              >
                <Unlink2 className="h-3.5 w-3.5" />
                <span>Ungroup</span>
              </StudioButton>
            ) : (
              <StudioButton
                variant="secondary"
                className="w-full"
                onClick={groupSelected}
                disabled={selectedIds.length < 2}
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>Group Selected ({selectedIds.length})</span>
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
          <span>Remove Item</span>
        </StudioButton>
      </div>
    </aside>
  );
}

export default PropertiesPanel;
