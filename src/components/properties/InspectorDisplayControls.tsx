import { Grid3X3 } from 'lucide-react';
import { useI18n } from '../../i18n';
import { StudioSelect, StudioSwitch } from '../ui/StudioPrimitives';
import { InspectorSection } from './InspectorSection';

interface InspectorDisplayControlsProps {
  snapToGrid: boolean;
  setSnapToGrid: (enabled: boolean) => void;
  gridSize: number;
  setGridSize: (size: number) => void;
  smartSnap: boolean;
  setSmartSnap: (enabled: boolean) => void;
  showDimensions: boolean;
  setShowDimensions: (enabled: boolean) => void;
  showErgonomics: boolean;
  setShowErgonomics: (enabled: boolean) => void;
  animateSelection: boolean;
  setAnimateSelection: (enabled: boolean) => void;
}

export function InspectorDisplayControls({
  snapToGrid,
  setSnapToGrid,
  gridSize,
  setGridSize,
  smartSnap,
  setSmartSnap,
  showDimensions,
  setShowDimensions,
  showErgonomics,
  setShowErgonomics,
  animateSelection,
  setAnimateSelection,
}: InspectorDisplayControlsProps) {
  const t = useI18n((s) => s.t);

  return (
    <div className="p-3 space-y-3">
      <InspectorSection icon={<Grid3X3 className="h-3.5 w-3.5" />} title={t('inspector.gridDisplay')}>
        <StudioSwitch
          id="settings-snap-to-grid"
          label={t('inspector.snapToGrid')}
          checked={snapToGrid}
          onChange={setSnapToGrid}
          className="w-full"
        />
        <div className="space-y-1">
          <label htmlFor="settings-grid-size" className="text-[11px] font-medium text-slate-600">
            {t('inspector.gridSpacing')}
          </label>
          <StudioSelect
            id="settings-grid-size"
            value={gridSize}
            onChange={(e) => setGridSize(Number(e.target.value))}
          >
            <option value={5}>{t('inspector.gridFine')}</option>
            <option value={10}>{t('inspector.gridDefault')}</option>
            <option value={20}>20 cm</option>
            <option value={25}>25 cm</option>
            <option value={50}>{t('inspector.gridCoarse')}</option>
          </StudioSelect>
          <p className="text-[11px] text-slate-500">
            {t('inspector.gridDesc', { size: gridSize })}
          </p>
        </div>
        <div className="border-t border-slate-100 pt-2.5 space-y-2.5">
          <StudioSwitch
            id="settings-smart-snap"
            label={t('inspector.smartSnap')}
            checked={smartSnap}
            onChange={setSmartSnap}
            className="w-full"
          />
          <StudioSwitch
            id="settings-show-dimensions"
            label={t('inspector.dimensionLabels')}
            checked={showDimensions}
            onChange={setShowDimensions}
            className="w-full"
          />
          <StudioSwitch
            id="settings-show-ergonomics"
            label={t('inspector.ergoOverlay')}
            checked={showErgonomics}
            onChange={setShowErgonomics}
            className="w-full"
          />
          <StudioSwitch
            id="settings-animate-selection"
            label={t('inspector.animateSelection')}
            checked={animateSelection}
            onChange={setAnimateSelection}
            className="w-full"
          />
        </div>
      </InspectorSection>

      <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center">
        <p className="text-xs font-medium text-slate-600">{t('inspector.noSelection')}</p>
        <p className="mt-1 text-[11px] text-slate-400">
          {t('inspector.noSelectionHint')}
        </p>
      </div>
    </div>
  );
}
