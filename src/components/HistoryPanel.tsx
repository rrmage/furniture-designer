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

const formatTime = (timestamp: number): string => {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return '';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

const plural = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

const getStatusInfo = (
  entry: HistoryEntry,
  result: HistoryResultEntry | undefined
): { text: string; className: string; title?: string } => {
  if (entry.status === HISTORY_STATUS.UNDONE) {
    return { text: 'Undone', className: 'text-slate-500' };
  }
  if (entry.status === HISTORY_STATUS.REVERTED) {
    return { text: 'Reverted', className: 'text-amber-700' };
  }
  if (result && !result.effective) {
    return {
      text: 'No effect',
      className: 'text-slate-400',
      title: result.reasonLabel || 'This edit no longer changes the project.',
    };
  }
  return { text: 'Active', className: 'text-emerald-700' };
};

interface HistoryPanelProps {
  show: boolean;
  onHide: () => void;
}

function HistoryPanel({ show, onHide }: HistoryPanelProps) {
  const {
    historyBase, historyEntries, interactionActive,
    undo, redo, revertHistoryEntry, restoreHistoryEntry, deleteHistoryEntry, clearHistory,
  } = useStore();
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
    setNotice({ variant: 'warning', text: 'Finish dragging before changing the history.' });
  };

  const skippedSuffix = (count: number) =>
    count > 0
      ? ` ${plural(count, 'later edit', 'later edits')} now ${count === 1 ? 'has' : 'have'} no effect.`
      : '';

  const handleRevert = (entry: HistoryEntry) => {
    const res = revertHistoryEntry(entry.id);
    if (!res.ok) return busyNotice();
    if (!res.changed) {
      setNotice({
        variant: 'info',
        text: `“${entry.label}” was reverted, but a later edit overrides it.`,
      });
    } else if ((res.laterSkipped ?? 0) > 0) {
      setNotice({ variant: 'info', text: `Reverted “${entry.label}”.${skippedSuffix(res.laterSkipped ?? 0)}` });
    } else {
      setNotice({ variant: 'success', text: `Reverted “${entry.label}”. All other edits remain intact.` });
    }
  };

  const handleRestore = (entry: HistoryEntry) => {
    const res = restoreHistoryEntry(entry.id);
    if (!res.ok) return busyNotice();
    if (!res.changed) {
      setNotice({ variant: 'info', text: `“${entry.label}” was restored, but a later edit already sets the same value.` });
    } else if ((res.laterSkipped ?? 0) > 0) {
      setNotice({ variant: 'info', text: `Restored “${entry.label}”.${skippedSuffix(res.laterSkipped ?? 0)}` });
    } else {
      setNotice({ variant: 'success', text: `Restored “${entry.label}”.` });
    }
  };

  const handleDelete = (entry: HistoryEntry) => {
    const res = deleteHistoryEntry(entry.id);
    if (!res.ok) return busyNotice();
    if (res.removedOnly) {
      setNotice({
        variant: 'info',
        text: res.status === HISTORY_STATUS.UNDONE
          ? `Discarded undone edit “${entry.label}”.`
          : `Removed reverted edit “${entry.label}”.`,
      });
    } else if (!res.changed) {
      setNotice({ variant: 'info', text: `Removed “${entry.label}”, though a later edit overrides it.` });
    } else if ((res.laterSkipped ?? 0) > 0) {
      setNotice({ variant: 'info', text: `Removed “${entry.label}”.${skippedSuffix(res.laterSkipped ?? 0)}` });
    } else {
      setNotice({ variant: 'success', text: `Removed and reverted “${entry.label}”.` });
    }
  };

  const handleClearHistory = () => {
    const res = clearHistory();
    if (!res.ok) return busyNotice();
    setNotice({ variant: 'info', text: 'History cleared. Your current layout is now the starting point.' });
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
          <span>Edit History</span>
          {historyEntries.length > 0 && (
            <span className="font-mono text-xs font-normal text-slate-400 tabular-nums">
              {historyEntries.length}
            </span>
          )}
        </>
      }
      subtitle="Undo/Redo steps in order. Revert removes only a single edit while keeping everything else."
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500 tabular-nums">
            {historyEntries.length > 0
              ? `${appliedCount} active · ${revertedCount} reverted · ${undoneCount} undone`
              : 'Nothing to undo yet'}
          </span>
          <div className="flex items-center gap-1.5">
            <StudioButton
              onClick={() => { setNotice(null); undo(); }}
              disabled={!undoEntry || interactionActive}
              title={undoEntry ? `Undo: ${undoEntry.label} (Ctrl+Z)` : 'Nothing to undo'}
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>Undo</span>
            </StudioButton>
            <StudioButton
              onClick={() => { setNotice(null); redo(); }}
              disabled={!redoEntry || interactionActive}
              title={redoEntry ? `Redo: ${redoEntry.label} (Ctrl+Y)` : 'Nothing to redo'}
            >
              <Redo2 className="h-3.5 w-3.5" />
              <span>Redo</span>
            </StudioButton>
            <StudioButton
              variant="outline-danger"
              onClick={handleClearHistory}
              disabled={historyEntries.length === 0 || interactionActive}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear</span>
            </StudioButton>
            <StudioButton variant="primary" onClick={onHide}>
              Close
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
            <p className="text-xs font-medium text-slate-600">No edits yet</p>
            <p className="mt-1 text-[11px] text-slate-400">
              Add, move, resize, or restyle items — every change is tracked here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
            {rows.map(({ entry, index }) => {
              const result = results[String(entry.id)];
              const status = getStatusInfo(entry, result);
              const time = formatTime(entry.timestamp);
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
                      {isUndone && <span>· Use Redo to reapply</span>}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {isApplied && (
                      <StudioButton
                        size="xs"
                        onClick={() => handleRevert(entry)}
                        disabled={interactionActive}
                        title="Revert only this edit"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Revert</span>
                      </StudioButton>
                    )}
                    {isReverted && (
                      <StudioButton
                        size="xs"
                        onClick={() => handleRestore(entry)}
                        disabled={interactionActive}
                        title="Restore this edit"
                      >
                        <RotateCw className="h-3 w-3" />
                        <span>Restore</span>
                      </StudioButton>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(entry)}
                      disabled={interactionActive}
                      aria-label={`Remove “${entry.label}” from history`}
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
              <span>Starting point before the oldest edit in this list</span>
            </div>
          </div>
        )}
      </div>
    </StudioModal>
  );
}

export default HistoryPanel;
