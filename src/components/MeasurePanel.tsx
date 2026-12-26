import { ChevronsRight, Ruler, Trash2, X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useI18n } from '../i18n';
import { useStore } from '../store/useStore';
import { formatDistance, formatNumber, getMeasurementResult } from '../utils/measure';
import { StudioButton } from './ui/StudioPrimitives';

interface MeasurePanelProps {
  onCollapse?: () => void;
  isDrawer?: boolean;
}

function MeasurePanel({ onCollapse, isDrawer = false }: MeasurePanelProps) {
  const {
    measurements, furniture, removeMeasurement, clearMeasurements, setMeasureMode,
  } = useStore(
    useShallow((s) => ({
      measurements: s.measurements,
      furniture: s.furniture,
      removeMeasurement: s.removeMeasurement,
      clearMeasurements: s.clearMeasurements,
      setMeasureMode: s.setMeasureMode,
    }))
  );
  const t = useI18n((s) => s.t);

  return (
    <aside
      className={
        isDrawer
          ? 'studio-scroll flex h-full w-full flex-col overflow-y-auto bg-white pb-safe'
          : 'studio-scroll flex w-[292px] shrink-0 flex-col overflow-y-auto border-l border-slate-200 bg-white'
      }
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <Ruler className="h-4 w-4 shrink-0 text-slate-500" />
          <h2 className="truncate text-xs font-semibold text-slate-900 tracking-tight">{t('measure.title')}</h2>
        </div>
        <div className="flex items-center gap-1">
          <StudioButton variant="secondary" size="xs" onClick={() => setMeasureMode(false)}>
            {t('common.done')}
          </StudioButton>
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
      </div>

      <div className="p-3 space-y-3">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-600 space-y-1.5">
          <p>
            <strong className="font-semibold text-slate-800">{t('measure.rulerLabel')}</strong> {t('measure.rulerDesc')}
          </p>
          <p>
            <strong className="font-semibold text-slate-800">{t('measure.gapLabel')}</strong> {t('measure.gapDesc')}
          </p>
        </div>

        {measurements.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center">
            <p className="text-xs font-medium text-slate-600">{t('measure.empty')}</p>
            <p className="mt-1 text-[11px] text-slate-400">{t('measure.emptyHint')}</p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
              {measurements.map((measurement) => {
                const result = getMeasurementResult(measurement, furniture);
                if (!result) return null;

                const isRuler = measurement.type === 'ruler';
                const dx = isRuler ? measurement.x2 - measurement.x1 : 0;
                const dy = isRuler ? measurement.y2 - measurement.y1 : 0;

                return (
                  <div key={measurement.id} className="flex items-start justify-between gap-2 p-2.5">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 text-xs">
                        <span className={result.overlap ? 'text-red-600 font-medium' : 'text-slate-500'}>
                          {isRuler ? t('measure.ruler') : t('measure.gap')}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <strong className={`font-mono tabular-nums ${result.overlap ? 'text-red-700' : 'text-slate-900'}`}>
                          {result.overlap ? t('measure.overlap') : formatDistance(result.distance)}
                        </strong>
                      </div>

                      {result.type === 'ruler' && isRuler ? (
                        <>
                          <div className="font-mono text-[10px] tabular-nums text-slate-500">
                            ({formatNumber(measurement.x1)}, {formatNumber(measurement.y1)}) → ({formatNumber(measurement.x2)}, {formatNumber(measurement.y2)})
                          </div>
                          <div className="font-mono text-[10px] tabular-nums text-slate-400">
                            Δx {formatDistance(Math.abs(dx))} · Δy {formatDistance(Math.abs(dy))}
                          </div>
                        </>
                      ) : result.type === 'furniture' ? (
                        <>
                          <div className="text-[11px] text-slate-600 break-words">
                            {result.itemA.name} ↔ {result.itemB.name}
                          </div>
                          <div className={`text-[10px] ${result.overlap ? 'text-red-600' : 'text-slate-400'}`}>
                            {result.overlap
                              ? t('measure.overlapHint')
                              : t('measure.clearGapHint')}
                          </div>
                        </>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      onClick={() => removeMeasurement(measurement.id)}
                      title={t('common.remove')}
                      aria-label={t('common.remove')}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            <StudioButton variant="outline-danger" className="w-full" onClick={clearMeasurements}>
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('measure.clearAll')}</span>
            </StudioButton>
          </>
        )}
      </div>
    </aside>
  );
}

export default MeasurePanel;
