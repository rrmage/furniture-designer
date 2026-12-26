import {
  AlertTriangle,
  CheckCircle2,
  DoorOpen,
  Footprints,
  Magnet,
  MoveHorizontal,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useI18n } from '../i18n';
import { useStore } from '../store/useStore';
import {
  MIN_WALKWAY_ERROR_CM,
  MIN_WALKWAY_WARN_CM,
  type ErgonomicsIssue,
  type ErgonomicsReport,
} from '../utils/ergonomics';
import { StudioSwitch } from './ui/StudioPrimitives';

interface ErgonomicsPanelProps {
  report: ErgonomicsReport;
}

function getIssueIcon(issue: ErgonomicsIssue) {
  if (issue.kind === 'door-blocked' || issue.kind === 'passage-blocked') {
    return <DoorOpen className="h-3.5 w-3.5 shrink-0" />;
  }
  if (issue.kind === 'wall-gap') {
    return <MoveHorizontal className="h-3.5 w-3.5 shrink-0" />;
  }
  return <Footprints className="h-3.5 w-3.5 shrink-0" />;
}

function ErgonomicsPanel({ report }: ErgonomicsPanelProps) {
  const {
    setShowErgonomics,
    selectFurniture,
    selectOpening,
    smartSnap,
    setSmartSnap,
  } = useStore(
    useShallow((s) => ({
      setShowErgonomics: s.setShowErgonomics,
      selectFurniture: s.selectFurniture,
      selectOpening: s.selectOpening,
      smartSnap: s.smartSnap,
      setSmartSnap: s.setSmartSnap,
    }))
  );
  const t = useI18n((s) => s.t);

  const handleSelectIssue = (issue: ErgonomicsIssue) => {
    if (issue.openingId != null) {
      selectOpening(issue.openingId);
    } else if (issue.itemId != null) {
      selectFurniture(issue.itemId);
    }
  };

  return (
    <aside
      className="absolute inset-x-2 bottom-2 z-20 flex max-h-[58%] flex-col rounded-xl border border-slate-200 bg-white/95 shadow-[0_12px_32px_rgba(15,23,42,0.14)] sm:inset-x-auto sm:bottom-auto sm:right-3 sm:top-3 sm:max-h-[calc(100%-24px)] sm:w-[300px]"
      aria-label={t('ergo.title')}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <ShieldCheck
            className={`h-4 w-4 shrink-0 ${
              report.errorCount > 0
                ? 'text-red-600'
                : report.warningCount > 0
                  ? 'text-amber-600'
                  : 'text-emerald-600'
            }`}
          />
          <div className="min-w-0">
            <h3 className="truncate text-xs font-semibold text-slate-900">
              {t('ergo.title')}
            </h3>
            <p className="truncate text-[10px] text-slate-500">
              {report.errorCount === 0 && report.warningCount === 0
                ? t('ergo.allClear')
                : t('ergo.counts', { errors: report.errorCount, warnings: report.warningCount })}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowErgonomics(false)}
          className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          aria-label={t('common.close')}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 text-[10px] text-slate-600">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-red-500" aria-hidden="true" />
          &lt;{MIN_WALKWAY_ERROR_CM} cm / {t('ergo.blocked')}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
          {MIN_WALKWAY_ERROR_CM}–{MIN_WALKWAY_WARN_CM - 1} cm {t('ergo.tight')}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
          {t('ergo.clear')}
        </span>
      </div>

      <div className="studio-scroll flex-1 overflow-y-auto p-2.5 space-y-1.5">
        {report.issues.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-5 text-center">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            <p className="mt-2 text-xs font-semibold text-emerald-900">
              {t('ergo.noIssues')}
            </p>
            <p className="mt-0.5 text-[11px] text-emerald-700">
              {t('ergo.noIssuesHint')}
            </p>
          </div>
        ) : (
          report.issues.map((issue) => {
            const isError = issue.severity === 'error';
            return (
              <button
                key={issue.id}
                type="button"
                onClick={() => handleSelectIssue(issue)}
                className={`flex w-full items-start gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                  isError
                    ? 'border-red-200 bg-red-50/70 hover:bg-red-100/70'
                    : 'border-amber-200 bg-amber-50/70 hover:bg-amber-100/70'
                }`}
              >
                <span
                  className={`mt-0.5 ${
                    isError ? 'text-red-600' : 'text-amber-600'
                  }`}
                >
                  {isError ? (
                    issue.kind === 'walkway' ? (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      getIssueIcon(issue)
                    )
                  ) : (
                    getIssueIcon(issue)
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-[11px] font-semibold leading-tight ${
                      isError ? 'text-red-900' : 'text-amber-900'
                    }`}
                  >
                    {issue.title}
                  </div>
                  <div
                    className={`mt-0.5 text-[10px] leading-snug ${
                      isError ? 'text-red-700' : 'text-amber-800'
                    }`}
                  >
                    {issue.detail}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      <div className="border-t border-slate-200 bg-slate-50/70 px-3 py-2 rounded-b-xl space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
            <Magnet className="h-3.5 w-3.5 text-cyan-700" />
            <span>{t('ergo.smartSnap')}</span>
          </div>
          <StudioSwitch
            id="ergo-smart-snap"
            label=""
            checked={smartSnap}
            onChange={setSmartSnap}
          />
        </div>
        <p className="text-[10px] text-slate-500">
          {t('ergo.altBypass')}
        </p>
      </div>
    </aside>
  );
}

export default ErgonomicsPanel;
