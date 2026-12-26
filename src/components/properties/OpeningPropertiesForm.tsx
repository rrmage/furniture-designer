import { DollarSign, DoorOpen, Palette, Ruler, Trash2 } from 'lucide-react';
import { useI18n } from '../../i18n';
import type { MoveOpeningTarget } from '../../store/useStore';
import type {
  ArchitecturalOpening,
  FurnitureItem,
  OpeningKind,
  Room,
} from '../../types/domain';
import {
  OPENING_DEFAULTS,
  OPENING_KINDS,
  getHostWallGeometry,
  isSolidCuttablePartition,
  resolveOpeningTransform,
} from '../../utils/architecture';
import FurnitureIcon from '../FurnitureIcon';
import {
  StudioButton,
  StudioInput,
  StudioSelect,
  StudioSwitch,
} from '../ui/StudioPrimitives';
import { InspectorSection } from './InspectorSection';

type WallSide = 'top' | 'right' | 'bottom' | 'left';
const WALL_SIDES: readonly WallSide[] = ['top', 'right', 'bottom', 'left'];

interface OpeningPropertiesFormProps {
  opening: ArchitecturalOpening;
  rooms: Room[];
  furniture: FurnitureItem[];
  snapToGrid: boolean;
  gridSize: number;
  showDimensions: boolean;
  setShowDimensions: (enabled: boolean) => void;
  updateOpening: (id: string | number, updates: Partial<ArchitecturalOpening>) => void;
  moveOpening: (id: string | number, target: MoveOpeningTarget) => void;
  removeOpening: (id: string | number) => void;
}

export function OpeningPropertiesForm({
  opening,
  rooms,
  furniture,
  snapToGrid,
  gridSize,
  showDimensions,
  setShowDimensions,
  updateOpening,
  moveOpening,
  removeOpening,
}: OpeningPropertiesFormProps) {
  const t = useI18n((s) => s.t);
  const tr = resolveOpeningTransform(opening, rooms, furniture);
  const hostGeom = getHostWallGeometry(opening, rooms, furniture);
  const maxOffset = hostGeom ? Math.max(20, Math.round(hostGeom.length - opening.width / 2 - 2)) : 500;
  const minOffset = Math.min(maxOffset, Math.round(opening.width / 2 + 2));
  const currentHostKey = opening.hostType === 'partition'
    ? `partition:${opening.partitionId}`
    : `room:${opening.roomId}:${opening.wall}`;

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
      moveOpening(opening.id, { hostType: 'partition', partitionId });
    } else if (val.startsWith('room:')) {
      const [, rIdStr, wall] = val.split(':');
      const matchedRoom = rooms.find((r) => String(r.id) === rIdStr);
      moveOpening(opening.id, {
        hostType: 'room',
        roomId: matchedRoom ? matchedRoom.id : rIdStr,
        wall: wall as WallSide,
      });
    }
  };

  const hasSwingLeaf = ['door', 'double-door', 'sliding-door'].includes(opening.kind);
  const isHingedDoor = opening.kind === 'door' || opening.kind === 'double-door';
  const isWindow = opening.kind === 'window' || opening.kind === 'window-wide';

  return (
    <div className="p-3 space-y-3">
      <InspectorSection
        icon={<FurnitureIcon type={opening.kind} color={opening.leafColor} size={24} />}
        title={opening.name}
        right={
          tr && (
            <span className="text-[10px] font-medium text-slate-400 truncate max-w-[100px]">
              {tr.label}
            </span>
          )
        }
      >
        <div className="space-y-1">
          <label htmlFor="opening-kind" className="text-[11px] text-slate-500">{t('inspector.type')}</label>
          <StudioSelect
            id="opening-kind"
            value={opening.kind}
            onChange={(e) => updateOpening(opening.id, { kind: e.target.value as OpeningKind })}
          >
            {OPENING_KINDS.map((kind) => (
              <option key={kind} value={kind}>{OPENING_DEFAULTS[kind].name}</option>
            ))}
          </StudioSelect>
        </div>

        <div className="space-y-1">
          <label htmlFor="opening-host" className="text-[11px] text-slate-500">{t('inspector.hostWall')}</label>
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
            <label htmlFor="opening-offset" className="text-slate-500">{t('inspector.wallOffset')}</label>
            <span className="font-mono tabular-nums text-slate-700">{Math.round(opening.offset)} cm</span>
          </div>
          <input
            id="opening-offset"
            type="range"
            min={minOffset}
            max={maxOffset}
            step={snapToGrid ? gridSize : 1}
            value={opening.offset}
            onChange={(e) => moveOpening(opening.id, { offset: Number(e.target.value) })}
            className="w-full"
          />
        </div>
      </InspectorSection>

      <InspectorSection
        icon={<Ruler className="h-3.5 w-3.5" />}
        title={t('inspector.dimensions')}
        right={
          <StudioSwitch
            id="opening-show-dimensions"
            label={<span className="text-[11px] text-slate-500">{t('inspector.labels')}</span>}
            checked={showDimensions}
            onChange={setShowDimensions}
          />
        }
      >
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <label className="text-[11px] text-slate-500">{t('inspector.width')}</label>
            <StudioInput
              type="number"
              min={35}
              value={opening.width}
              onChange={(e) => updateOpening(opening.id, { width: Number(e.target.value) })}
              className="font-mono tabular-nums px-2"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-slate-500">{t('inspector.height')}</label>
            <StudioInput
              type="number"
              min={30}
              value={opening.height}
              onChange={(e) => updateOpening(opening.id, { height: Number(e.target.value) })}
              className="font-mono tabular-nums px-2"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-slate-500">{t('inspector.sill')}</label>
            <StudioInput
              type="number"
              min={0}
              value={opening.sillHeight}
              onChange={(e) => updateOpening(opening.id, { sillHeight: Number(e.target.value) })}
              className="font-mono tabular-nums px-2"
            />
          </div>
        </div>
        <StudioSwitch
          id="opening-arch-top"
          label={t('inspector.archedHeader')}
          checked={Boolean(opening.archTop)}
          onChange={(val) => updateOpening(opening.id, { archTop: val })}
          className="w-full pt-1"
        />
      </InspectorSection>

      {hasSwingLeaf && (
        <InspectorSection
          icon={<DoorOpen className="h-3.5 w-3.5" />}
          title={opening.kind === 'sliding-door' ? t('inspector.slidingLeaf') : t('inspector.swingHinge')}
        >
          {opening.kind === 'door' && (
            <div className="space-y-1">
              <span className="text-[11px] text-slate-500">{t('inspector.hingeSide')}</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['left', 'right'] as const).map((side) => (
                  <StudioButton
                    key={side}
                    size="sm"
                    active={opening.hinge === side}
                    onClick={() => updateOpening(opening.id, { hinge: side })}
                  >
                    {side === 'left' ? t('inspector.leftHinge') : t('inspector.rightHinge')}
                  </StudioButton>
                ))}
              </div>
            </div>
          )}

          {isHingedDoor && (
            <div className="space-y-1">
              <span className="text-[11px] text-slate-500">{t('inspector.swingDir')}</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['in', 'out'] as const).map((dir) => (
                  <StudioButton
                    key={dir}
                    size="sm"
                    active={opening.swing === dir}
                    onClick={() => updateOpening(opening.id, { swing: dir })}
                  >
                    {dir === 'in' ? t('inspector.inward') : t('inspector.outward')}
                  </StudioButton>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500">
                {opening.kind === 'sliding-door' ? t('inspector.slideOpen') : t('inspector.openAngle')}
              </span>
              <span className="font-mono tabular-nums text-slate-700">
                {opening.kind === 'sliding-door'
                  ? `${Math.round(((opening.openAngle ?? 0) / 110) * 100)}%`
                  : `${opening.openAngle ?? 0}°`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={110}
              step={5}
              value={opening.openAngle ?? 0}
              onChange={(e) => updateOpening(opening.id, { openAngle: Number(e.target.value) })}
              className="w-full"
            />
          </div>
        </InspectorSection>
      )}

      <InspectorSection icon={<Palette className="h-3.5 w-3.5" />} title={t('inspector.finishColors')}>
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] text-slate-600">{t('inspector.frameTrim')}</label>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-slate-500">{opening.frameColor}</span>
            <input
              type="color"
              value={opening.frameColor || '#f4f1ea'}
              onChange={(e) => updateOpening(opening.id, { frameColor: e.target.value })}
              className="h-6 w-8 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
            />
          </div>
        </div>
        {opening.kind !== 'opening' && (
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] text-slate-600">
              {isWindow || opening.kind === 'sliding-door' ? t('inspector.glazingTint') : t('inspector.doorLeaf')}
            </label>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-slate-500">{opening.leafColor}</span>
              <input
                type="color"
                value={opening.leafColor || '#d4b896'}
                onChange={(e) => updateOpening(opening.id, { leafColor: e.target.value })}
                className="h-6 w-8 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
              />
            </div>
          </div>
        )}
      </InspectorSection>

      <InspectorSection icon={<DollarSign className="h-3.5 w-3.5" />} title={t('inspector.price')}>
        <div className="relative">
          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
            $
          </span>
          <StudioInput
            type="number"
            min="0"
            step="1"
            value={opening.price ?? 0}
            onChange={(e) => updateOpening(opening.id, { price: parseFloat(e.target.value) || 0 })}
            className="pl-6 font-mono text-sm font-semibold tabular-nums text-slate-900"
          />
        </div>
      </InspectorSection>

      <StudioButton
        variant="outline-danger"
        size="md"
        className="w-full"
        onClick={() => removeOpening(opening.id)}
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span>{t('inspector.removeNamed', { name: opening.name })}</span>
      </StudioButton>
    </div>
  );
}
