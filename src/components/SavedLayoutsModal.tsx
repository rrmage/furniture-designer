import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  FolderOpen,
  Home,
  Loader2,
  Pencil,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useI18n } from '../i18n';
import { useStore } from '../store/useStore';
import { captureLayoutImage, formatAreaM2 } from '../utils/exportLayout';
import { getActiveRoom, getRoomsBounds } from '../utils/rooms';
import { formatBytes, getStorageEstimate } from '../utils/idb';
import {
  deleteSavedLayout,
  formatSavedTimestamp,
  getSavedLayoutPayload,
  listSavedLayouts,
  renameSavedLayout,
  saveNamedLayout,
} from '../utils/savedLayouts';
import {
  StudioAlert,
  StudioButton,
  StudioInput,
  StudioModal,
} from './ui/StudioPrimitives';
import type { SavedLayoutEntry } from '../types/domain';

interface StorageEstimateInfo {
  usage?: number;
  quota?: number | null;
}

interface SavedLayoutsModalProps {
  show: boolean;
  onHide: () => void;
  onCountChange?: (count: number) => void;
  onNotice?: (variant: 'success' | 'danger' | 'info' | 'warning', message: string) => void;
}

function createCompactThumbnailBlob(dataUrl: string | null | undefined, maxW = 320): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (!dataUrl) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onerror = () => resolve(null);
    img.onload = () => {
      try {
        const scale = Math.min(1, maxW / (img.width || maxW));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round((img.width || maxW) * scale));
        canvas.height = Math.max(1, Math.round((img.height || 180) * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => resolve(blob || null), 'image/jpeg', 0.78);
      } catch {
        resolve(null);
      }
    };
    img.src = dataUrl;
  });
}

function SavedLayoutsModal({ show, onHide, onCountChange, onNotice }: SavedLayoutsModalProps) {
  const { rooms, activeRoomId, furniture, viewMode, exportToJSON, importFromJSON, getTotalPrice } = useStore(
    useShallow((s) => ({
      rooms: s.rooms,
      activeRoomId: s.activeRoomId,
      furniture: s.furniture,
      viewMode: s.viewMode,
      exportToJSON: s.exportToJSON,
      importFromJSON: s.importFromJSON,
      getTotalPrice: s.getTotalPrice,
    }))
  );
  const t = useI18n((s) => s.t);
  const locale = useI18n((s) => s.locale);
  const [layouts, setLayouts] = useState<SavedLayoutEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [storageInfo, setStorageInfo] = useState<StorageEstimateInfo | null>(null);
  const [layoutName, setLayoutName] = useState('');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const thumbUrlsRef = useRef<string[]>([]);

  const activeRoom = getActiveRoom(rooms, activeRoomId) || rooms[0];
  const bounds = useMemo(() => getRoomsBounds(rooms), [rooms]);
  const totalAreaM2 = useMemo(
    () => rooms.reduce((sum, room) => sum + Number(formatAreaM2(room)), 0).toFixed(1),
    [rooms]
  );

  const thumbnailUrls = useMemo(() => {
    const map: Record<string, string> = {};
    const created: string[] = [];
    for (const entry of layouts) {
      if (entry.thumbnailBlob instanceof Blob) {
        const url = URL.createObjectURL(entry.thumbnailBlob);
        map[entry.id] = url;
        created.push(url);
      }
    }
    return { map, created };
  }, [layouts]);

  useEffect(() => {
    const prev = thumbUrlsRef.current;
    thumbUrlsRef.current = thumbnailUrls.created;
    for (const url of prev) {
      if (!thumbnailUrls.created.includes(url)) {
        URL.revokeObjectURL(url);
      }
    }
  }, [thumbnailUrls]);

  useEffect(() => () => {
    for (const url of thumbUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    thumbUrlsRef.current = [];
  }, []);

  const refreshStorageInfo = async () => {
    const info = await getStorageEstimate();
    setStorageInfo(info);
  };

  useEffect(() => {
    if (!show) return undefined;
    let cancelled = false;
    setError('');
    setConfirmDeleteId(null);
    setEditingId(null);
    setLoading(true);
    const defaultLabel = rooms.length > 1
      ? t('layouts.defaultMultiName', { name: activeRoom?.name || t('layouts.defaultName'), count: rooms.length })
      : (activeRoom?.name || t('layouts.defaultName'));
    setLayoutName(defaultLabel);

    (async () => {
      try {
        const [loaded, estimate] = await Promise.all([
          listSavedLayouts(),
          getStorageEstimate(),
        ]);
        if (cancelled) return;
        setLayouts(loaded);
        setStorageInfo(estimate);
        onCountChange?.(loaded.length);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : t('layouts.readError'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);

  const filteredLayouts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return layouts;
    return layouts.filter((entry) => entry.name.toLowerCase().includes(q));
  }, [layouts, search]);

  const captureSnapshotBlob = async (): Promise<Blob | null> => {
    try {
      const captured = await captureLayoutImage({ viewMode, bounds, scale: 1 });
      return await createCompactThumbnailBlob(captured?.dataUrl, 320);
    } catch {
      return null;
    }
  };

  const handleSave = async (overwriteEntry: SavedLayoutEntry | null = null) => {
    const nameToSave = overwriteEntry ? overwriteEntry.name : layoutName;
    if (!nameToSave.trim()) {
      setError(t('layouts.enterName'));
      return;
    }
    setError('');
    setBusyId(overwriteEntry ? overwriteEntry.id : 'new');
    try {
      const thumbnailBlob = await captureSnapshotBlob();
      const payload = exportToJSON();
      const result = await saveNamedLayout({
        id: overwriteEntry?.id || null,
        name: nameToSave,
        payload,
        roomCount: rooms.length,
        itemCount: furniture.length,
        totalAreaM2,
        totalPrice: getTotalPrice(),
        thumbnailBlob,
      });
      setLayouts(result.layouts);
      onCountChange?.(result.layouts.length);
      refreshStorageInfo();
      onNotice?.(
        'success',
        overwriteEntry
          ? t('layouts.updatedNotice', { name: result.entry.name })
          : t('layouts.savedNotice', { name: result.entry.name })
      );
      if (!overwriteEntry) setLayoutName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('layouts.saveError'));
    } finally {
      setBusyId('');
    }
  };

  const handleLoad = async (entry: SavedLayoutEntry) => {
    setError('');
    setBusyId(entry.id);
    try {
      const payload = entry.payload ?? await getSavedLayoutPayload(entry.id);
      if (!payload || (typeof payload !== 'string' && typeof payload !== 'object')) {
        throw new Error(t('layouts.missingPayload'));
      }
      importFromJSON(payload as string | Record<string, unknown>);
      onNotice?.('success', t('layouts.loadedNotice', { name: entry.name }));
      onHide();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('layouts.loadError'));
    } finally {
      setBusyId('');
    }
  };

  const handleRenameSubmit = async (id: string) => {
    setError('');
    setBusyId(id);
    try {
      const updated = await renameSavedLayout(id, editingName);
      setLayouts(updated);
      setEditingId(null);
      setEditingName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('layouts.renameError'));
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async (id: string) => {
    setError('');
    setBusyId(id);
    try {
      const next = await deleteSavedLayout(id);
      setLayouts(next);
      onCountChange?.(next.length);
      setConfirmDeleteId(null);
      refreshStorageInfo();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('layouts.deleteError'));
    } finally {
      setBusyId('');
    }
  };

  return (
    <StudioModal
      show={show}
      onHide={onHide}
      size="lg"
      title={
        <>
          <Bookmark className="h-4 w-4 text-slate-500" />
          <span>{t('layouts.title')}</span>
          <span className="font-mono text-xs font-normal text-slate-400 tabular-nums">
            {layouts.length}
          </span>
        </>
      }
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            {storageInfo
              ? (storageInfo.quota
                  ? t('layouts.storageQuota', {
                      used: formatBytes(storageInfo.usage ?? 0),
                      quota: formatBytes(storageInfo.quota),
                    })
                  : t('layouts.storageIndexedDb', { used: formatBytes(storageInfo.usage ?? 0) }))
              : t('layouts.storageLocalNote')}
          </span>
          <StudioButton variant="primary" onClick={onHide}>{t('common.close')}</StudioButton>
        </div>
      }
    >
      <div className="space-y-3">
        {error && <StudioAlert variant="danger">{error}</StudioAlert>}

        <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 space-y-1.5">
          <label htmlFor="saved-layout-name" className="block text-xs font-semibold text-slate-800">
            {t('layouts.saveHeading')}
          </label>
          <div className="flex items-center gap-2">
            <StudioInput
              id="saved-layout-name"
              type="text"
              maxLength={60}
              placeholder={t('layouts.namePlaceholder')}
              value={layoutName}
              onChange={(e) => setLayoutName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSave(null);
                }
              }}
            />
            <StudioButton
              variant="primary"
              size="md"
              disabled={!layoutName.trim() || Boolean(busyId)}
              onClick={() => handleSave(null)}
            >
              <Save className="h-3.5 w-3.5" />
              <span>{busyId === 'new' ? t('layouts.saving') : t('layouts.save')}</span>
            </StudioButton>
          </div>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {t('layouts.saveIncludes', { rooms: rooms.length, items: furniture.length })}
          </p>
        </div>

        {layouts.length >= 4 && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <StudioInput
              type="search"
              placeholder={t('layouts.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 py-10 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{t('layouts.loading')}</span>
          </div>
        ) : filteredLayouts.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 py-10 text-center text-xs text-slate-500">
            {layouts.length === 0
              ? t('layouts.empty')
              : t('layouts.emptySearch')}
          </div>
        ) : (
          <div className="space-y-2">
            {filteredLayouts.map((entry) => {
              const isEditing = editingId === entry.id;
              const isConfirmingDelete = confirmDeleteId === entry.id;
              const thumbUrl = thumbnailUrls.map[entry.id] || null;
              return (
                <div
                  key={entry.id}
                  className="flex flex-wrap sm:flex-nowrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-2.5 transition-colors hover:border-slate-300"
                >
                  <div className="flex h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-100 text-slate-400">
                    {thumbUrl ? (
                      <img src={thumbUrl} alt={entry.name} className="h-full w-full object-cover" />
                    ) : (
                      <Home className="h-5 w-5" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <StudioInput
                          autoFocus
                          maxLength={60}
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleRenameSubmit(entry.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          className="h-7"
                        />
                        <StudioButton variant="primary" size="xs" disabled={Boolean(busyId)} onClick={() => handleRenameSubmit(entry.id)}>
                          {t('layouts.save')}
                        </StudioButton>
                        <StudioButton size="xs" onClick={() => setEditingId(null)}>
                          {t('common.cancel')}
                        </StudioButton>
                      </div>
                    ) : (
                      <div className="truncate text-xs font-semibold text-slate-900">{entry.name}</div>
                    )}

                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {t('layouts.metaSummary', {
                        rooms: entry.roomCount,
                        items: entry.itemCount,
                        area: entry.totalAreaM2,
                        price: (Number(entry.totalPrice) || 0).toFixed(0),
                      })}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {t('layouts.updatedAt', { time: formatSavedTimestamp(entry.updatedAt, locale) })}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <StudioButton
                      variant="primary"
                      size="xs"
                      disabled={Boolean(busyId)}
                      onClick={() => handleLoad(entry)}
                    >
                      <FolderOpen className="h-3 w-3" />
                      <span>{t('layouts.load')}</span>
                    </StudioButton>
                    <StudioButton
                      size="xs"
                      disabled={Boolean(busyId)}
                      onClick={() => handleSave(entry)}
                      title={t('layouts.updateTitle')}
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>{busyId === entry.id ? t('layouts.saving') : t('layouts.update')}</span>
                    </StudioButton>
                    <button
                      type="button"
                      disabled={Boolean(busyId)}
                      onClick={() => {
                        setEditingId(entry.id);
                        setEditingName(entry.name);
                      }}
                      title={t('layouts.renameTitle')}
                      aria-label={t('layouts.renameTitle')}
                      className="rounded-md border border-slate-200 bg-white p-1 text-slate-500 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    {isConfirmingDelete ? (
                      <StudioButton
                        variant="danger"
                        size="xs"
                        disabled={Boolean(busyId)}
                        onClick={() => handleDelete(entry.id)}
                      >
                        {t('layouts.confirmDelete')}
                      </StudioButton>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(busyId)}
                        onClick={() => setConfirmDeleteId(entry.id)}
                        title={t('layouts.deleteTitle')}
                        aria-label={t('layouts.deleteTitle')}
                        className="rounded-md border border-red-200 bg-white p-1 text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </StudioModal>
  );
}

export default SavedLayoutsModal;
