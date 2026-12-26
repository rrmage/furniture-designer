import { useEffect, useMemo, useState } from 'react';
import {
  Flag,
  History,
  Redo2,
  RotateCcw,
  RotateCw,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type { HistoryEntry, HistoryResultEntry } from '../types/domain';
import { useShallow } from 'zustand/react/shallow';
import { type TranslationKey, useI18n } from '../i18n';
import { useStore } from '../store/useStore';
import {
  HISTORY_STATUS,
  getRedoEntry,
  getUndoEntry,
  replayHistory,
} from '../utils/history';
import { StudioAlert, StudioButton, StudioModal } from './ui/StudioPrimitives';

interface HistoryNotice {
  variant: 'info' | 'success' | 'warning' | 'danger';
  text: string;
}

const formatTime = (timestamp: number, locale?: string): string => {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return '';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(locale || undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

const getStatusInfo = (
  entry: HistoryEntry,
  result: HistoryResultEntry | undefined,
  t: (key: TranslationKey) => string
): { text: string; className: string; title?: string } => {
  if (entry.status === HISTORY_STATUS.UNDONE) {
    return { text: t('history.statusUndone'), className: 'text-slate-500' };
  }
  if (entry.status === HISTORY_STATUS.REVERTED) {
    return { text: t('history.statusReverted'), className: 'text-amber-700' };
  }
  if (result && !result.effective) {
    return {
      text: t('history.statusNoEffect'),
      className: 'text-slate-400',
      title: result.reasonLabel || t('history.noEffectDefault'),
    };
  }
  return { text: t('history.statusActive'), className: 'text-emerald-700' };
};

interface HistoryPanelProps {
  show: boolean;
  onHide: () => void;
}

function HistoryPanel({ show, onHide }: HistoryPanelProps) {
  const {
    historyBase, historyEntries, interactionActive,
    undo, redo, revertHistoryEntry, restoreHistoryEntry, deleteHistoryEntry, clearHistory,
  } = useStore(
    useShallow((s) => ({
      historyBase: s.historyBase,
      historyEntries: s.historyEntries,
      interactionActive: s.interactionActive,
      undo: s.undo,
      redo: s.redo,
      revertHistoryEntry: s.revertHistoryEntry,
      restoreHistoryEntry: s.restoreHistoryEntry,
      deleteHistoryEntry: s.deleteHistoryEntry,
      clearHistory: s.clearHistory,
    }))
  );
  const t = useI18n((s) => s.t);
  const locale = useI18n((s) => s.locale);
  const [notice, setNotice] = useState<HistoryNotice | null>(null);

  useEffect(() => {
    if (!show) setNotice(null);
  }, [show]);

  const { results } = useMemo(
    () => replayHistory(historyBase, historyEntries),
    [historyBase, historyEntries]
  );

  const undoEntry = getUndoEntry(historyEntries, results);
  const redoEntry = getRedoEntry(historyEntries);
  const appliedCount = historyEntries.filter((e) => e.status === HISTORY_STATUS.APPLIED).length;
  const revertedCount = historyEntries.filter((e) => e.status === HISTORY_STATUS.REVERTED).length;
  const undoneCount = historyEntries.filter((e) => e.status === HISTORY_STATUS.UNDONE).length;

  const busyNotice = () => {
    setNotice({ variant: 'warning', text: t('history.busyNotice') });
  };

  const skippedText = (count: number) =>
    count > 0 ? t('history.laterSkipped', { count }) : '';

  const handleRevert = (entry: HistoryEntry) => {
    const res = revertHistoryEntry(entry.id);
    if (!res.ok) return busyNotice();
    if (!res.changed) {
      setNotice({
        variant: 'info',
        text: t('history.revertOverridden', { label: entry.label }),
      });
    } else if ((res.laterSkipped ?? 0) > 0) {
      setNotice({
        variant: 'info',
        text: t('history.revertedWithSkipped', {
          label: entry.label,
          skipped: skippedText(res.laterSkipped ?? 0),
        }),
      });
    } else {
      setNotice({ variant: 'success', text: t('history.revertedClean', { label: entry.label }) });
    }
  };

  const handleRestore = (entry: HistoryEntry) => {
    const res = restoreHistoryEntry(entry.id);
    if (!res.ok) return busyNotice();
    if (!res.changed) {
      setNotice({ variant: 'info', text: t('history.restoreSame', { label: entry.label }) });
    } else if ((res.laterSkipped ?? 0) > 0) {
      setNotice({
        variant: 'info',
        text: t('history.restoredWithSkipped', {
          label: entry.label,
          skipped: skippedText(res.laterSkipped ?? 0),
        }),
      });
    } else {
      setNotice({ variant: 'success', text: t('history.restoredClean', { label: entry.label }) });
    }
  };

  const handleDelete = (entry: HistoryEntry) => {
    const res = deleteHistoryEntry(entry.id);
    if (!res.ok) return busyNotice();
    if (res.removedOnly) {
      setNotice({
        variant: 'info',
        text: res.status === HISTORY_STATUS.UNDONE
          ? t('history.discardedUndone', { label: entry.label })
          : t('history.removedReverted', { label: entry.label }),
      });
    } else if (!res.changed) {
      setNotice({ variant: 'info', text: t('history.removedOverridden', { label: entry.label }) });
    } else if ((res.laterSkipped ?? 0) > 0) {
      setNotice({
        variant: 'info',
        text: t('history.removedWithSkipped', {
          label: entry.label,
          skipped: skippedText(res.laterSkipped ?? 0),
        }),
      });
    } else {
      setNotice({ variant: 'success', text: t('history.removedClean', { label: entry.label }) });
    }
  };

  const handleClearHistory = () => {
    const res = clearHistory();
    if (!res.ok) return busyNotice();
    setNotice({ variant: 'info', text: t('history.clearedNotice') });
  };

  const rows = historyEntries.map((entry, index) => ({ entry, index })).reverse();

  return (
    <StudioModal
      show={show}
      onHide={onHide}
      size="lg"
      title={
        <>
          <History className="h-4 w-4 text-slate-500" />
          <span>{t('history.title')}</span>
          {historyEntries.length > 0 && (
            <span className="font-mono text-xs font-normal text-slate-400 tabular-nums">
              {historyEntries.length}
            </span>
          )}
        </>
      }
      subtitle={t('history.subtitle')}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500 tabular-nums">
            {historyEntries.length > 0
              ? t('history.summaryCounts', {
                  applied: appliedCount,
                  reverted: revertedCount,
                  undone: undoneCount,
                })
              : t('history.nothingToUndo')}
          </span>
          <div className="flex items-center gap-1.5">
            <StudioButton
              onClick={() => { setNotice(null); undo(); }}
              disabled={!undoEntry || interactionActive}
              title={undoEntry ? t('app.undoLabel', { label: undoEntry.label }) : t('app.nothingToUndo')}
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>{t('app.undo')}</span>
            </StudioButton>
            <StudioButton
              onClick={() => { setNotice(null); redo(); }}
              disabled={!redoEntry || interactionActive}
              title={redoEntry ? t('app.redoLabel', { label: redoEntry.label }) : t('app.nothingToRedo')}
            >
              <Redo2 className="h-3.5 w-3.5" />
              <span>{t('app.redo')}</span>
            </StudioButton>
            <StudioButton
              variant="outline-danger"
              onClick={handleClearHistory}
              disabled={historyEntries.length === 0 || interactionActive}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('history.clear')}</span>
            </StudioButton>
            <StudioButton variant="primary" onClick={onHide}>
              {t('common.close')}
            </StudioButton>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        {notice && (
          <StudioAlert variant={notice.variant} onClose={() => setNotice(null)}>
            {notice.text}
          </StudioAlert>
        )}

        {historyEntries.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 px-4 py-10 text-center">
            <p className="text-xs font-medium text-slate-600">{t('history.emptyTitle')}</p>
            <p className="mt-1 text-[11px] text-slate-400">
              {t('history.emptyHint')}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
            {rows.map(({ entry, index }) => {
              const result = results[String(entry.id)];
              const status = getStatusInfo(entry, result, t);
              const time = formatTime(entry.timestamp, locale);
              const isApplied = entry.status === HISTORY_STATUS.APPLIED;
              const isReverted = entry.status === HISTORY_STATUS.REVERTED;
              const isUndone = entry.status === HISTORY_STATUS.UNDONE;

              return (
                <div
                  key={entry.id}
                  data-history-id={entry.id}
                  data-history-action={entry.action}
                  className={`flex items-center justify-between gap-3 px-3 py-2.5 ${
                    isUndone || isReverted ? 'bg-slate-50/70 opacity-75' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className={`truncate text-xs font-medium ${isReverted || isUndone ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                      {entry.label}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                      <span className="font-mono">#{index + 1}</span>
                      {time && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{time}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className={`font-medium ${status.className}`} title={status.title}>
                        {status.text}
                      </span>
                      {isUndone && <span>· {t('history.redoHint')}</span>}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {isApplied && (
                      <StudioButton
                        size="xs"
                        onClick={() => handleRevert(entry)}
                        disabled={interactionActive}
                        title={t('history.revertTitle')}
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>{t('history.revert')}</span>
                      </StudioButton>
                    )}
                    {isReverted && (
                      <StudioButton
                        size="xs"
                        onClick={() => handleRestore(entry)}
                        disabled={interactionActive}
                        title={t('history.restoreTitle')}
                      >
                        <RotateCw className="h-3 w-3" />
                        <span>{t('history.restore')}</span>
                      </StudioButton>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(entry)}
                      disabled={interactionActive}
                      aria-label={t('history.removeAria', { label: entry.label })}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors disabled:opacity-40"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            <div className="flex items-center gap-2 bg-slate-50/80 px-3 py-2 text-[11px] text-slate-500">
              <Flag className="h-3.5 w-3.5 text-slate-400" />
              <span>{t('history.baseline')}</span>
            </div>
          </div>
        )}
      </div>
    </StudioModal>
  );
}

export default HistoryPanel;
