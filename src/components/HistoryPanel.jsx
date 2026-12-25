import { useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Modal } from 'react-bootstrap';
import { useStore } from '../store/useStore';
import {
  HISTORY_STATUS,
  getRedoEntry,
  getUndoEntry,
  replayHistory,
} from '../utils/history';

const formatTime = (timestamp) => {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return '';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

const getStatusBadge = (entry, result) => {
  if (entry.status === HISTORY_STATUS.UNDONE) {
    return { text: 'Undone', className: 'history-status history-status-undone' };
  }
  if (entry.status === HISTORY_STATUS.REVERTED) {
    return { text: 'Reverted', className: 'history-status history-status-reverted' };
  }
  if (result && !result.effective) {
    return {
      text: 'No effect',
      className: 'history-status history-status-skipped',
      title: result.reasonLabel || 'This edit no longer changes the project.',
    };
  }
  return { text: 'Active', className: 'history-status history-status-active' };
};

function HistoryPanel({ show, onHide }) {
  const {
    historyBase, historyEntries, interactionActive,
    undo, redo, revertHistoryEntry, restoreHistoryEntry, deleteHistoryEntry, clearHistory,
  } = useStore();
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!show) setNotice(null);
  }, [show]);

  const { results } = useMemo(
    () => replayHistory(historyBase, historyEntries),
    [historyBase, historyEntries]
  );

  const undoEntry = getUndoEntry(historyEntries, results);
  const redoEntry = getRedoEntry(historyEntries);
  const appliedCount = historyEntries.filter(e => e.status === HISTORY_STATUS.APPLIED).length;
  const revertedCount = historyEntries.filter(e => e.status === HISTORY_STATUS.REVERTED).length;
  const undoneCount = historyEntries.filter(e => e.status === HISTORY_STATUS.UNDONE).length;

  const busyNotice = () => {
    setNotice({ variant: 'warning', text: 'Finish dragging before changing the history.' });
  };

  const skippedSuffix = (count) =>
    count > 0
      ? ` ${plural(count, 'later edit', 'later edits')} now ${count === 1 ? 'has' : 'have'} no effect.`
      : '';

  const handleRevert = (entry) => {
    const res = revertHistoryEntry(entry.id);
    if (!res.ok) {
      busyNotice();
      return;
    }
    if (!res.changed) {
      setNotice({
        variant: 'info',
        text: `“${entry.label}” was reverted, but the project looks the same — a later edit changes the same thing.`,
      });
    } else if (res.laterSkipped > 0) {
      setNotice({
        variant: 'info',
        text: `Reverted only “${entry.label}”.${skippedSuffix(res.laterSkipped)}`,
      });
    } else {
      setNotice({
        variant: 'success',
        text: `Reverted only “${entry.label}”. All other edits are still in place.`,
      });
    }
  };

  const handleRestore = (entry) => {
    const res = restoreHistoryEntry(entry.id);
    if (!res.ok) {
      busyNotice();
      return;
    }
    if (!res.changed) {
      setNotice({
        variant: 'info',
        text: `“${entry.label}” was restored, but the project looks the same — a later edit already sets the same value.`,
      });
    } else if (res.laterSkipped > 0) {
      setNotice({
        variant: 'info',
        text: `Restored “${entry.label}”.${skippedSuffix(res.laterSkipped)}`,
      });
    } else {
      setNotice({
        variant: 'success',
        text: `Restored “${entry.label}”.`,
      });
    }
  };

  const handleDelete = (entry) => {
    const res = deleteHistoryEntry(entry.id);
    if (!res.ok) {
      busyNotice();
      return;
    }
    if (res.removedOnly) {
      setNotice({
        variant: 'info',
        text: res.status === HISTORY_STATUS.UNDONE
          ? `Discarded the undone edit “${entry.label}”. The project did not change.`
          : `Removed the reverted edit “${entry.label}” from the list. The project did not change.`,
      });
    } else if (!res.changed) {
      setNotice({
        variant: 'info',
        text: `Removed “${entry.label}” and reverted its effect, but the project looks the same — a later edit overrides it.`,
      });
    } else if (res.laterSkipped > 0) {
      setNotice({
        variant: 'info',
        text: `Removed “${entry.label}” and reverted only that edit.${skippedSuffix(res.laterSkipped)}`,
      });
    } else {
      setNotice({
        variant: 'success',
        text: `Removed “${entry.label}” from history and reverted only that edit.`,
      });
    }
  };

  const handleClearHistory = () => {
    const res = clearHistory();
    if (!res.ok) {
      busyNotice();
      return;
    }
    setNotice({
      variant: 'info',
      text: 'History cleared. The current project was kept and is now the starting point.',
    });
  };

  const rows = historyEntries
    .map((entry, index) => ({ entry, index }))
    .reverse();

  return (
    <Modal
      show={show}
      onHide={onHide}
      centered
      size="lg"
      scrollable
      className="history-modal"
    >
      <Modal.Header closeButton>
        <Modal.Title className="d-flex align-items-center gap-2">
          <span>🕘 Edit History</span>
          {historyEntries.length > 0 && (
            <Badge bg="secondary" className="fs-6">
              {historyEntries.length}
            </Badge>
          )}
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>
        <p className="small text-muted mb-3">
          <strong>Undo / Redo</strong> steps through edits in order (newest on top).{' '}
          <strong>Revert</strong> undoes just one edit and keeps every other edit in place;{' '}
          <strong>×</strong> removes an entry from the history.
        </p>

        {notice && (
          <Alert
            variant={notice.variant}
            className="py-2 small history-notice"
            dismissible
            onClose={() => setNotice(null)}
          >
            {notice.text}
          </Alert>
        )}

        {historyEntries.length === 0 ? (
          <div className="text-center text-muted py-4">
            <p className="mb-1">No edits yet</p>
            <small>
              Add, move, resize or style furniture, measure distances or resize the
              room — every edit will appear here.
            </small>
          </div>
        ) : (
          <div className="history-list">
            {rows.map(({ entry, index }) => {
              const result = results[entry.id];
              const badge = getStatusBadge(entry, result);
              const time = formatTime(entry.timestamp);
              const isApplied = entry.status === HISTORY_STATUS.APPLIED;
              const isReverted = entry.status === HISTORY_STATUS.REVERTED;
              const isUndone = entry.status === HISTORY_STATUS.UNDONE;
              const rowClass = [
                'history-row',
                isUndone ? 'is-undone' : '',
                isReverted ? 'is-reverted' : '',
                isApplied && result && !result.effective ? 'is-skipped' : '',
              ].filter(Boolean).join(' ');
              const deleteTitle = isApplied
                ? 'Revert this edit and remove it from history'
                : isUndone
                  ? 'Discard this undone edit (it cannot be redone anymore)'
                  : 'Remove this reverted entry from history (the project stays the same)';

              return (
                <div
                  key={entry.id}
                  className={rowClass}
                  data-history-id={entry.id}
                  data-history-action={entry.action}
                >
                  <span className="history-icon" aria-hidden="true">
                    {entry.icon}
                  </span>

                  <div className="history-main">
                    <div className="history-label">{entry.label}</div>
                    <div className="history-meta">
                      <span>#{index + 1}</span>
                      {time && <span>{time}</span>}
                      <span
                        className={badge.className}
                        title={badge.title || (result && result.reasonLabel) || undefined}
                      >
                        {badge.text}
                      </span>
                      {isUndone && (
                        <span className="history-hint">Use Redo to apply it again</span>
                      )}
                      {isReverted && (
                        <span className="history-hint">Excluded from the project</span>
                      )}
                    </div>
                  </div>

                  <div className="history-actions">
                    {isApplied && (
                      <Button
                        variant="outline-secondary"
                        size="sm"
                        onClick={() => handleRevert(entry)}
                        disabled={interactionActive}
                        title="Undo only this edit; all other edits stay in place"
                      >
                        ↩ Revert
                      </Button>
                    )}
                    {isReverted && (
                      <Button
                        variant="outline-success"
                        size="sm"
                        onClick={() => handleRestore(entry)}
                        disabled={interactionActive}
                        title="Apply this edit again on top of the current history"
                      >
                        ↪ Restore
                      </Button>
                    )}
                    <Button
                      variant="outline-danger"
                      size="sm"
                      onClick={() => handleDelete(entry)}
                      disabled={interactionActive}
                      title={deleteTitle}
                      aria-label={`Remove “${entry.label}” from history`}
                    >
                      ×
                    </Button>
                  </div>
                </div>
              );
            })}

            <div className="history-base-row">
              <span aria-hidden="true">⚑</span>
              <span>
                Starting point — project state before the oldest edit in this list
              </span>
            </div>
          </div>
        )}
      </Modal.Body>

      <Modal.Footer className="justify-content-between flex-wrap gap-2">
        <span className="small text-muted">
          {historyEntries.length > 0
            ? `${appliedCount} active · ${revertedCount} reverted · ${undoneCount} undone`
            : 'Nothing to undo yet'}
        </span>
        <span className="d-flex flex-wrap gap-2">
          <Button
            variant="outline-secondary"
            size="sm"
            onClick={() => { setNotice(null); undo(); }}
            disabled={!undoEntry || interactionActive}
            title={undoEntry ? `Undo: ${undoEntry.label} (Ctrl+Z)` : 'Nothing to undo (Ctrl+Z)'}
          >
            ↶ Undo
          </Button>
          <Button
            variant="outline-secondary"
            size="sm"
            onClick={() => { setNotice(null); redo(); }}
            disabled={!redoEntry || interactionActive}
            title={redoEntry ? `Redo: ${redoEntry.label} (Ctrl+Y)` : 'Nothing to redo (Ctrl+Y)'}
          >
            ↷ Redo
          </Button>
          <Button
            variant="outline-danger"
            size="sm"
            onClick={handleClearHistory}
            disabled={historyEntries.length === 0 || interactionActive}
            title="Forget all undo/redo history. The project stays exactly as it is."
          >
            🧹 Clear History
          </Button>
          <Button variant="secondary" size="sm" onClick={onHide}>
            Close
          </Button>
        </span>
      </Modal.Footer>
    </Modal>
  );
}

export default HistoryPanel;
