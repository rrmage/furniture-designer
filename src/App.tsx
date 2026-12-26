import { Suspense, lazy, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Bookmark,
  Box,
  ChevronDown,
  Copy,
  Download,
  FileJson,
  FileText,
  FolderOpen,
  History,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  MoreVertical,
  Printer,
  Redo2,
  SlidersHorizontal,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import { useIsCompact, useIsMobile } from './hooks/useMediaQuery';
import Sidebar from './components/Sidebar';
import Editor from './components/Editor';
import PropertiesPanel from './components/PropertiesPanel';
import PanelRail from './components/PanelRail';
import ErrorBoundary from './components/ErrorBoundary';
import LanguageSwitcher from './components/LanguageSwitcher';
import {
  StudioAlert,
  StudioButton,
  StudioModal,
  StudioTextarea,
} from './components/ui/StudioPrimitives';
import { useShallow } from 'zustand/react/shallow';
import { useI18n } from './i18n';
import { useStore } from './store/useStore';
import { countSavedLayouts } from './utils/savedLayouts';
import { getRedoEntry, getUndoEntry, replayHistory } from './utils/history';
import { getRoomsBounds } from './utils/rooms';
import { normalizeRotation } from './utils/rotation';
import {
  type CapturedLayoutImage,
  captureLayoutImage,
  downloadFile,
  downloadJSONText,
  exportLayoutPDF,
  exportLayoutPNG,
  formatAreaM2,
} from './utils/exportLayout';

const HistoryPanel = lazy(() => import('./components/HistoryPanel'));
const PrintModal = lazy(() => import('./components/PrintModal'));
const SavedLayoutsModal = lazy(() => import('./components/SavedLayoutsModal'));

const PANELS_STORAGE_KEY = 'furniture-designer-panels';

interface PanelState {
  catalog: boolean;
  properties: boolean;
}

type NoticeVariant = 'info' | 'success' | 'warning' | 'danger';

interface NoticeMessage {
  variant: NoticeVariant;
  text: string;
}

const readPanelState = (): PanelState => {
  try {
    const parsed = JSON.parse(localStorage.getItem(PANELS_STORAGE_KEY) || 'null') as Partial<PanelState> | null;
    return {
      catalog: parsed?.catalog !== false,
      properties: parsed?.properties !== false,
    };
  } catch {
    return { catalog: true, properties: true };
  }
};

function App() {
  const {
    viewMode, setViewMode, exportToJSON, rooms,
    furniture, clearFurniture, historyEntries, historyBase, interactionActive, undo, redo,
    lightingMode, shadowsEnabled, getTotalPrice,
    selectedId, selectedOpeningId, measureMode,
  } = useStore(
    useShallow((s) => ({
      viewMode: s.viewMode,
      setViewMode: s.setViewMode,
      exportToJSON: s.exportToJSON,
      rooms: s.rooms,
      furniture: s.furniture,
      clearFurniture: s.clearFurniture,
      historyEntries: s.historyEntries,
      historyBase: s.historyBase,
      interactionActive: s.interactionActive,
      undo: s.undo,
      redo: s.redo,
      lightingMode: s.lightingMode,
      shadowsEnabled: s.shadowsEnabled,
      getTotalPrice: s.getTotalPrice,
      selectedId: s.selectedId,
      selectedOpeningId: s.selectedOpeningId,
      measureMode: s.measureMode,
    }))
  );
  const isCompact = useIsCompact();
  const isMobile = useIsMobile();
  const t = useI18n((s) => s.t);
  const locale = useI18n((s) => s.locale);
  const bounds = useMemo(() => getRoomsBounds(rooms), [rooms]);
  const totalPrice = getTotalPrice();
  const [showExport, setShowExport] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState<'catalog' | 'inspector' | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showPrint, setShowPrint] = useState(false);
  const [showLayouts, setShowLayouts] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [savedLayoutsCount, setSavedLayoutsCount] = useState(0);
  const [printTitle, setPrintTitle] = useState('');
  const [printOrientation, setPrintOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [printIncludeRooms, setPrintIncludeRooms] = useState(true);
  const [printIncludeFurniture, setPrintIncludeFurniture] = useState(true);
  const [printPreviewImage, setPrintPreviewImage] = useState<CapturedLayoutImage | null>(null);
  const [printLoading, setPrintLoading] = useState(false);
  const [printError, setPrintError] = useState('');
  const [busyExport, setBusyExport] = useState<'' | 'png' | 'pdf'>('');
  const [statusNotice, setStatusNotice] = useState<NoticeMessage | null>(null);
  const [copyNotice, setCopyNotice] = useState<NoticeMessage | null>(null);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');
  const [jsonOutput, setJsonOutput] = useState('');
  const [panels, setPanels] = useState<PanelState>(readPanelState);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const hasSelection = selectedId != null || selectedOpeningId != null || measureMode;

  const showNotice = (variant: NoticeVariant, text: string) => {
    setStatusNotice({ variant, text });
  };

  useEffect(() => {
    if (!statusNotice) return undefined;
    const timer = setTimeout(() => setStatusNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [statusNotice]);

  useEffect(() => {
    if (!confirmClear) return undefined;
    const timer = setTimeout(() => setConfirmClear(false), 4000);
    return () => clearTimeout(timer);
  }, [confirmClear]);

  useEffect(() => {
    if (!showExportMenu) return undefined;
    const onPointerDown = (e: PointerEvent) => {
      if (exportMenuRef.current && e.target instanceof Node && !exportMenuRef.current.contains(e.target)) {
        setShowExportMenu(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowExportMenu(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showExportMenu]);

  useEffect(() => {
    if (!showMoreMenu) return undefined;
    const onPointerDown = (e: PointerEvent) => {
      if (moreMenuRef.current && e.target instanceof Node && !moreMenuRef.current.contains(e.target)) {
        setShowMoreMenu(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowMoreMenu(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showMoreMenu]);

  useEffect(() => {
    if (!isCompact) setMobileDrawer(null);
  }, [isCompact]);

  useEffect(() => {
    if (!mobileDrawer) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileDrawer(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileDrawer]);

  useEffect(() => {
    if (measureMode && isCompact) {
      setMobileDrawer(null);
    }
  }, [measureMode, isCompact]);

  useEffect(() => {
    let cancelled = false;
    countSavedLayouts()
      .then((count) => {
        if (!cancelled) setSavedLayoutsCount(count);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PANELS_STORAGE_KEY, JSON.stringify(panels));
    } catch {
      // Ignore unavailable storage
    }
  }, [panels]);

  const togglePanel = (key: keyof PanelState) => setPanels((prev) => ({ ...prev, [key]: !prev[key] }));

  const { results: historyResults } = useMemo(
    () => replayHistory(historyBase, historyEntries),
    [historyBase, historyEntries]
  );
  const undoEntry = getUndoEntry(historyEntries, historyResults);
  const redoEntry = getRedoEntry(historyEntries);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (target.isContentEditable || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
          return;
        }
      }
      if (document.querySelector('.studio-modal-portal')) return;

      const state = useStore.getState();
      if (state.interactionActive) return;

      if ((event.key === 'Delete' || event.key === 'Backspace') && !event.ctrlKey && !event.metaKey && !event.altKey) {
        if (state.selectedOpeningId != null) {
          event.preventDefault();
          state.removeOpening(state.selectedOpeningId);
          return;
        }
        if (state.selectedId != null) {
          event.preventDefault();
          state.removeFurniture(state.selectedId);
          return;
        }
      }

      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;

      const isRedo = key === 'y' || (key === 'z' && event.shiftKey);
      if (isRedo) {
        if (!getRedoEntry(state.historyEntries)) return;
        event.preventDefault();
        state.redo();
      } else {
        if (!getUndoEntry(state.historyEntries)) return;
        event.preventDefault();
        state.undo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleExportJSON = () => {
    setShowExportMenu(false);
    const json = exportToJSON();
    setJsonOutput(json);
    setCopyNotice(null);
    setShowExport(true);
  };

  const handleDownloadJSON = () => {
    downloadJSONText(jsonOutput, 'furniture-project.json');
    showNotice('success', t('app.exportedFile', { file: 'furniture-project.json' }));
  };

  const handleCopyJSON = async () => {
    try {
      await navigator.clipboard.writeText(jsonOutput);
      setCopyNotice({ variant: 'success', text: t('app.copiedJson') });
    } catch (err) {
      console.error('Clipboard error:', err);
      setCopyNotice({
        variant: 'warning',
        text: t('app.copyJsonFailed'),
      });
    }
  };

  const handleImportJSON = () => {
    try {
      useStore.getState().importFromJSON(importText);
      setShowImport(false);
      setImportText('');
      setImportError('');
      showNotice('success', t('app.importedNotice'));
    } catch (e) {
      setImportError((e as Error)?.message || t('app.invalidJson'));
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setImportText(text);
      setImportError('');
    } catch {
      setImportError(t('app.readFileFailed'));
    }
  };

  const handleClear = () => {
    if (furniture.length === 0) return;
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    clearFurniture();
    setConfirmClear(false);
    showNotice('info', t('app.clearedNotice'));
  };

  const handleExportImage = async () => {
    setShowExportMenu(false);
    setBusyExport('png');
    try {
      const filename = await exportLayoutPNG({ viewMode, bounds });
      showNotice('success', t('app.exportedFile', { file: filename }));
    } catch (err) {
      console.error('Export image failed:', err);
      showNotice('danger', (err as Error)?.message || 'Failed to export PNG image.');
    } finally {
      setBusyExport('');
    }
  };

  const handleExportPDF = async (capturedImage: CapturedLayoutImage | null = null) => {
    setShowExportMenu(false);
    setBusyExport('pdf');
    setPrintError('');
    try {
      const filename = await exportLayoutPDF({
        viewMode,
        bounds,
        rooms,
        furniture,
        lightingMode,
        shadowsEnabled,
        totalPrice,
        title: printTitle.trim() || t('app.printLayoutDefaultTitle'),
        orientation: printOrientation,
        includeRooms: printIncludeRooms,
        includeFurniture: printIncludeFurniture,
        capturedImage,
      });
      showNotice('success', t('app.exportedFile', { file: filename }));
    } catch (err) {
      console.error('Export PDF failed:', err);
      const message = (err as Error)?.message || 'Failed to export PDF document.';
      setPrintError(message);
      showNotice('danger', message);
    } finally {
      setBusyExport('');
    }
  };

  const handleOpenPrint = async () => {
    setShowPrint(true);
    setPrintError('');
    setPrintLoading(true);
    setPrintPreviewImage(null);
    try {
      const image = await captureLayoutImage({ viewMode, bounds, scale: 2 });
      setPrintPreviewImage(image);
    } catch (err) {
      console.error('Print preview capture failed:', err);
      setPrintError((err as Error)?.message || 'Could not capture the current layout for printing.');
    } finally {
      setPrintLoading(false);
    }
  };

  const handlePrintNow = () => {
    if (!printPreviewImage) return;
    setTimeout(() => {
      try {
        window.print();
      } catch (err) {
        console.error('Print failed:', err);
        setPrintError('Could not open the print dialog. Use Download PDF instead.');
      }
    }, 80);
  };

  const handleDownloadPreviewPNG = () => {
    if (!printPreviewImage?.dataUrl) return;
    const filename = viewMode === '3d' ? 'furniture-design-3d.png' : 'furniture-design-2d.png';
    downloadFile(printPreviewImage.dataUrl, filename);
    showNotice('success', t('app.exportedFile', { file: filename }));
  };

  return (
    <>
      <div className="app-container flex h-[100dvh] flex-col bg-slate-50 text-slate-900">
        <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-2.5 sm:px-4 lg:h-auto lg:flex-wrap lg:gap-3 lg:py-2">
          <div className="flex items-center gap-2 whitespace-nowrap shrink-0 min-w-0">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-900 text-white">
              <Box className="h-4 w-4" strokeWidth={1.9} />
            </span>
            <span className="truncate text-sm font-bold tracking-tight text-slate-900">
              {t('app.title')}
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 lg:flex-wrap shrink-0">
            {/* Desktop 2D/3D switcher (tablet/phone uses the thumb-zone bottom bar) */}
            <div className="hidden lg:inline-flex items-center rounded-md border border-slate-200 bg-slate-100 p-0.5" role="group" aria-label={t('app.viewMode')}>
              <button
                type="button"
                onClick={() => setViewMode('2d')}
                className={`h-6 rounded px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  viewMode === '2d'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('app.view2d')}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className={`h-6 rounded px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  viewMode === '3d'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('app.view3d')}
              </button>
            </div>

            <span className="hidden lg:block mx-1 h-4 w-px bg-slate-200" aria-hidden="true" />

            <StudioButton
              variant="ghost"
              size="sm"
              onClick={() => undo()}
              disabled={!undoEntry || interactionActive}
              title={undoEntry ? t('app.undoLabel', { label: undoEntry.label }) : t('app.nothingToUndo')}
              aria-label={t('app.undo')}
              className="h-9 w-9 p-0 lg:h-7 lg:w-auto lg:px-2"
            >
              <Undo2 className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
            </StudioButton>
            <StudioButton
              variant="ghost"
              size="sm"
              onClick={() => redo()}
              disabled={!redoEntry || interactionActive}
              title={redoEntry ? t('app.redoLabel', { label: redoEntry.label }) : t('app.nothingToRedo')}
              aria-label={t('app.redo')}
              className="h-9 w-9 p-0 lg:h-7 lg:w-auto lg:px-2"
            >
              <Redo2 className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
            </StudioButton>

            {/* Full desktop toolbar controls */}
            <div className="hidden lg:flex items-center gap-1.5">
              <StudioButton
                variant="secondary"
                size="sm"
                onClick={() => setShowHistory(true)}
                title={t('app.historyTitle')}
              >
                <History className="h-3.5 w-3.5" />
                <span>{t('app.history')}</span>
                {historyEntries.length > 0 && (
                  <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                    {historyEntries.length}
                  </span>
                )}
              </StudioButton>

              <span className="mx-1 h-4 w-px bg-slate-200" aria-hidden="true" />

              <StudioButton
                variant="secondary"
                size="sm"
                onClick={() => setShowLayouts(true)}
                title={t('app.layoutsTitle')}
              >
                <Bookmark className="h-3.5 w-3.5" />
                <span>{t('app.layouts')}</span>
                {savedLayoutsCount > 0 && (
                  <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                    {savedLayoutsCount}
                  </span>
                )}
              </StudioButton>

              <div ref={exportMenuRef} className="relative">
                <StudioButton
                  variant="secondary"
                  size="sm"
                  disabled={Boolean(busyExport)}
                  aria-expanded={showExportMenu}
                  onClick={() => setShowExportMenu((prev) => !prev)}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {busyExport === 'png'
                      ? t('app.exportingPng')
                      : busyExport === 'pdf'
                        ? t('app.exportingPdf')
                        : t('app.export')}
                  </span>
                  <ChevronDown className="h-3 w-3 text-slate-400" />
                </StudioButton>

                {showExportMenu && (
                  <div
                    role="menu"
                    className="absolute right-0 top-[calc(100%+6px)] z-40 w-52 rounded-lg border border-slate-200 bg-white p-1 shadow-[0_12px_30px_rgba(15,23,42,0.12)]"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleExportImage}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <ImageIcon className="h-3.5 w-3.5 text-slate-400" />
                      <span>{t('app.exportPng')}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleExportPDF()}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <FileText className="h-3.5 w-3.5 text-slate-400" />
                      <span>{t('app.exportPdf')}</span>
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleExportJSON}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <FileJson className="h-3.5 w-3.5 text-slate-400" />
                      <span>{t('app.exportJson')}</span>
                    </button>
                  </div>
                )}
              </div>

              <StudioButton variant="secondary" size="sm" onClick={handleOpenPrint} title={t('app.printTitle')}>
                <Printer className="h-3.5 w-3.5" />
                <span>{t('app.print')}</span>
              </StudioButton>

              <StudioButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  setImportError('');
                  setShowImport(true);
                }}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t('app.import')}</span>
              </StudioButton>

              <StudioButton
                variant={confirmClear ? 'danger' : 'outline-danger'}
                size="sm"
                onClick={handleClear}
                disabled={furniture.length === 0}
                title={confirmClear ? t('app.confirmClearTitle') : t('app.clearTitle')}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{confirmClear ? t('app.confirmClear') : t('app.clear')}</span>
              </StudioButton>

              <span className="mx-0.5 h-4 w-px bg-slate-200" aria-hidden="true" />
            </div>

            <LanguageSwitcher />

            {/* Tablet / Phone overflow menu for secondary project actions */}
            <div ref={moreMenuRef} className="relative lg:hidden">
              <StudioButton
                variant="secondary"
                size="sm"
                aria-expanded={showMoreMenu}
                aria-label={t('nav.more')}
                title={t('nav.more')}
                onClick={() => setShowMoreMenu((prev) => !prev)}
                className="h-9 w-9 p-0"
              >
                <MoreVertical className="h-4 w-4" />
              </StudioButton>

              {showMoreMenu && (
                <div
                  role="menu"
                  className="absolute right-0 top-[calc(100%+6px)] z-50 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-[0_14px_34px_rgba(15,23,42,0.16)]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setShowHistory(true);
                    }}
                    className="flex min-h-[40px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <span className="flex items-center gap-2.5">
                      <History className="h-4 w-4 text-slate-400" />
                      <span>{t('app.history')}</span>
                    </span>
                    {historyEntries.length > 0 && (
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">{historyEntries.length}</span>
                    )}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setShowLayouts(true);
                    }}
                    className="flex min-h-[40px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <span className="flex items-center gap-2.5">
                      <Bookmark className="h-4 w-4 text-slate-400" />
                      <span>{t('app.layouts')}</span>
                    </span>
                    {savedLayoutsCount > 0 && (
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">{savedLayoutsCount}</span>
                    )}
                  </button>

                  <div className="my-1 border-t border-slate-100" />

                  <button
                    type="button"
                    role="menuitem"
                    disabled={Boolean(busyExport)}
                    onClick={() => {
                      setShowMoreMenu(false);
                      void handleExportImage();
                    }}
                    className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45"
                  >
                    <ImageIcon className="h-4 w-4 text-slate-400" />
                    <span>{busyExport === 'png' ? t('app.exportingPng') : t('app.exportPng')}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={Boolean(busyExport)}
                    onClick={() => {
                      setShowMoreMenu(false);
                      void handleExportPDF();
                    }}
                    className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45"
                  >
                    <FileText className="h-4 w-4 text-slate-400" />
                    <span>{busyExport === 'pdf' ? t('app.exportingPdf') : t('app.exportPdf')}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowMoreMenu(false);
                      handleExportJSON();
                    }}
                    className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <FileJson className="h-4 w-4 text-slate-400" />
                    <span>{t('app.exportJson')}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowMoreMenu(false);
                      void handleOpenPrint();
                    }}
                    className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Printer className="h-4 w-4 text-slate-400" />
                    <span>{t('app.print')}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setImportError('');
                      setShowImport(true);
                    }}
                    className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Upload className="h-4 w-4 text-slate-400" />
                    <span>{t('app.import')}</span>
                  </button>

                  <div className="my-1 border-t border-slate-100" />

                  <button
                    type="button"
                    role="menuitem"
                    disabled={furniture.length === 0}
                    onClick={() => {
                      handleClear();
                      if (confirmClear) setShowMoreMenu(false);
                    }}
                    className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors disabled:opacity-45 ${
                      confirmClear
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : 'text-red-600 hover:bg-red-50'
                    }`}
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>{confirmClear ? t('app.confirmClear') : t('app.clear')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="relative flex min-h-0 flex-1 overflow-hidden">
          {!isCompact && (
            panels.catalog ? (
              <Sidebar onCollapse={() => togglePanel('catalog')} />
            ) : (
              <PanelRail
                side="left"
                icon={<LayoutGrid className="h-4 w-4" />}
                label={t('app.catalog')}
                onExpand={() => togglePanel('catalog')}
              />
            )
          )}

          <Editor />

          {!isCompact && (
            panels.properties ? (
              <PropertiesPanel onCollapse={() => togglePanel('properties')} />
            ) : (
              <PanelRail
                side="right"
                icon={<SlidersHorizontal className="h-4 w-4" />}
                label={t('app.inspector')}
                onExpand={() => togglePanel('properties')}
              />
            )
          )}

          {/* Tablet & Phone slide-over drawers / bottom sheet */}
          {isCompact && mobileDrawer === 'catalog' && (
            <div className="fixed inset-0 z-40 flex lg:hidden">
              <div
                className="absolute inset-0 bg-slate-950/40"
                onClick={() => setMobileDrawer(null)}
                aria-hidden="true"
              />
              <div
                className={`relative z-10 flex h-full flex-col bg-white shadow-2xl ${
                  isMobile
                    ? 'w-full max-w-[340px] animate-drawer-left'
                    : 'w-[320px] animate-drawer-left'
                }`}
              >
                <Sidebar
                  isDrawer
                  onCollapse={() => setMobileDrawer(null)}
                  onItemAdded={() => setMobileDrawer(null)}
                />
              </div>
            </div>
          )}

          {isCompact && mobileDrawer === 'inspector' && (
            <div className="fixed inset-0 z-40 flex lg:hidden">
              <div
                className="absolute inset-0 bg-slate-950/40"
                onClick={() => setMobileDrawer(null)}
                aria-hidden="true"
              />
              {isMobile ? (
                <div className="animate-drawer-bottom relative z-10 mt-auto flex max-h-[80dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl pb-safe">
                  <div className="flex justify-center pt-2 pb-1 shrink-0 bg-white">
                    <span className="h-1 w-10 rounded-full bg-slate-300" aria-hidden="true" />
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto studio-scroll flex flex-col">
                    <PropertiesPanel isDrawer onCollapse={() => setMobileDrawer(null)} />
                  </div>
                </div>
              ) : (
                <div className="animate-drawer-right relative z-10 ml-auto flex h-full w-[340px] max-w-[90vw] flex-col bg-white shadow-2xl">
                  <PropertiesPanel isDrawer onCollapse={() => setMobileDrawer(null)} />
                </div>
              )}
            </div>
          )}
        </main>

        {/* Thumb-zone bottom navigation bar for tablets & smartphones */}
        {isCompact && (
          <nav
            aria-label={t('app.viewMode')}
            className="grid h-[52px] shrink-0 grid-cols-4 border-t border-slate-200 bg-white pb-safe lg:hidden z-30"
          >
            <button
              type="button"
              onClick={() => setMobileDrawer((prev) => (prev === 'catalog' ? null : 'catalog'))}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                mobileDrawer === 'catalog'
                  ? 'text-blue-700 bg-blue-50/60'
                  : 'text-slate-600 active:bg-slate-100'
              }`}
            >
              <LayoutGrid className="h-[18px] w-[18px]" />
              <span className="truncate max-w-full px-1">{t('app.catalog')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setViewMode('2d');
                setMobileDrawer(null);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                mobileDrawer === null && viewMode === '2d'
                  ? 'text-blue-700 bg-blue-50/60'
                  : 'text-slate-600 active:bg-slate-100'
              }`}
            >
              <Layers className="h-[18px] w-[18px]" />
              <span className="truncate max-w-full px-1">{t('app.view2d')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setViewMode('3d');
                setMobileDrawer(null);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                mobileDrawer === null && viewMode === '3d'
                  ? 'text-blue-700 bg-blue-50/60'
                  : 'text-slate-600 active:bg-slate-100'
              }`}
            >
              <Box className="h-[18px] w-[18px]" />
              <span className="truncate max-w-full px-1">{t('app.view3d')}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileDrawer((prev) => (prev === 'inspector' ? null : 'inspector'))}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                mobileDrawer === 'inspector'
                  ? 'text-blue-700 bg-blue-50/60'
                  : 'text-slate-600 active:bg-slate-100'
              }`}
            >
              <span className="relative">
                <SlidersHorizontal className="h-[18px] w-[18px]" />
                {hasSelection && mobileDrawer !== 'inspector' && (
                  <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-blue-600 ring-2 ring-white" aria-hidden="true" />
                )}
              </span>
              <span className="truncate max-w-full px-1">{t('app.inspector')}</span>
            </button>
          </nav>
        )}

        <ErrorBoundary variant="silent" resetKey={`${showHistory}-${showLayouts}`}>
          <Suspense fallback={null}>
            {showHistory && (
              <HistoryPanel show={showHistory} onHide={() => setShowHistory(false)} />
            )}

            {showLayouts && (
              <SavedLayoutsModal
                show={showLayouts}
                onHide={() => setShowLayouts(false)}
                onCountChange={setSavedLayoutsCount}
                onNotice={showNotice}
              />
            )}
          </Suspense>
        </ErrorBoundary>

        <StudioModal
          show={showExport}
          onHide={() => setShowExport(false)}
          size="lg"
          title={
            <>
              <FileJson className="h-4 w-4 text-slate-500" />
              <span>{t('app.exportModalTitle')}</span>
            </>
          }
          footer={
            <>
              <StudioButton onClick={() => setShowExport(false)}>{t('common.close')}</StudioButton>
              <StudioButton onClick={handleCopyJSON}>
                <Copy className="h-3.5 w-3.5" />
                <span>{t('common.copy')}</span>
              </StudioButton>
              <StudioButton variant="primary" onClick={handleDownloadJSON}>
                <Download className="h-3.5 w-3.5" />
                <span>{t('app.downloadJson')}</span>
              </StudioButton>
            </>
          }
        >
          <div className="space-y-3">
            {copyNotice && (
              <StudioAlert variant={copyNotice.variant}>{copyNotice.text}</StudioAlert>
            )}
            <StudioTextarea
              rows={14}
              value={jsonOutput}
              readOnly
              className="font-mono text-[11px] leading-relaxed"
            />
          </div>
        </StudioModal>

        <ErrorBoundary variant="silent" resetKey={showPrint}>
          <Suspense fallback={null}>
            {showPrint && (
              <PrintModal
                show={showPrint}
                onHide={() => setShowPrint(false)}
                title={printTitle}
                onTitleChange={setPrintTitle}
                orientation={printOrientation}
                onOrientationChange={setPrintOrientation}
                includeRooms={printIncludeRooms}
                onIncludeRoomsChange={setPrintIncludeRooms}
                includeFurniture={printIncludeFurniture}
                onIncludeFurnitureChange={setPrintIncludeFurniture}
                previewImage={printPreviewImage}
                loading={printLoading}
                error={printError}
                rooms={rooms}
                furniture={furniture}
                totalPrice={totalPrice}
                viewMode={viewMode}
                lightingMode={lightingMode}
                shadowsEnabled={shadowsEnabled}
                onDownloadPNG={handleDownloadPreviewPNG}
                onDownloadPDF={() => handleExportPDF(printPreviewImage)}
                onPrint={handlePrintNow}
                busyAction={busyExport}
              />
            )}
          </Suspense>
        </ErrorBoundary>

        <StudioModal
          show={showImport}
          onHide={() => setShowImport(false)}
          size="lg"
          title={
            <>
              <FolderOpen className="h-4 w-4 text-slate-500" />
              <span>{t('app.importModalTitle')}</span>
            </>
          }
          footer={
            <>
              <StudioButton onClick={() => setShowImport(false)}>{t('common.cancel')}</StudioButton>
              <StudioButton variant="primary" onClick={handleImportJSON} disabled={!importText.trim()}>
                {t('app.import')}
              </StudioButton>
            </>
          }
        >
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">{t('app.loadFromFile')}</label>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="block w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600 file:mr-3 file:rounded file:border-0 file:bg-slate-100 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">{t('app.orPasteJson')}</label>
              <StudioTextarea
                rows={10}
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                  setImportError('');
                }}
                placeholder={t('app.pasteJsonPlaceholder')}
                className="font-mono text-[11px] leading-relaxed"
              />
            </div>
            {importError && <StudioAlert variant="danger">{importError}</StudioAlert>}
          </div>
        </StudioModal>
      </div>

      {statusNotice && (
        <div className="status-banner fixed bottom-16 inset-x-3 lg:inset-x-auto lg:bottom-4 lg:right-4 z-[1060] lg:max-w-sm shadow-lg rounded-md">
          <StudioAlert variant={statusNotice.variant} onClose={() => setStatusNotice(null)}>
            {statusNotice.text}
          </StudioAlert>
        </div>
      )}

      <div className="print-sheet" aria-hidden="true">
        <style>{`@media print { @page { size: ${printOrientation}; margin: 12mm; } }`}</style>
        <div className="print-sheet-header">
          <h1 className="print-sheet-title">{printTitle || t('app.printLayoutDefaultTitle')}</h1>
          <div className="print-sheet-meta">
            {t('print.generated')}: {new Date().toLocaleString(locale)} · {viewMode === '3d' ? t('app.view3d') : t('app.view2d')} · {lightingMode === 'evening' ? t('editor.evening') : t('editor.day')} · {shadowsEnabled ? t('editor.shadows') : t('editor.noShadows')} · {t('print.roomsSummary')}: {rooms.length} · {t('print.items')}: {furniture.length}
          </div>
        </div>

        {printPreviewImage?.dataUrl && (
          <div className="print-sheet-image-box">
            <img src={printPreviewImage.dataUrl} alt={t('app.printLayoutDefaultTitle')} className="print-sheet-image" />
          </div>
        )}

        {printIncludeRooms && rooms.length > 0 && (
          <div className="print-sheet-section">
            <h3>{t('print.roomsSummary')}</h3>
            <table className="print-sheet-table">
              <thead>
                <tr>
                  <th>{t('print.room')}</th>
                  <th>{t('print.dimensionsWDH')}</th>
                  <th className="num">{t('print.floorArea')}</th>
                  <th className="num">{t('print.items')}</th>
                </tr>
              </thead>
              <tbody>
                {rooms.map((room, idx) => {
                  const roomItems = furniture.filter((item) => {
                    const cx = item.x + item.width / 2;
                    const cy = item.y + item.depth / 2;
                    return cx >= room.x && cx <= room.x + room.width && cy >= room.y && cy <= room.y + room.depth;
                  }).length;
                  return (
                    <tr key={room.id || idx}>
                      <td>{room.name || `${t('print.room')} ${idx + 1}`}</td>
                      <td>{room.width} × {room.depth} × {room.height} cm</td>
                      <td className="num">{formatAreaM2(room)} m²</td>
                      <td className="num">{roomItems}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {printIncludeFurniture && (
          <div className="print-sheet-section">
            <h3>{t('print.furnitureSchedule')}</h3>
            {furniture.length === 0 ? (
              <p className="text-xs text-slate-500">{t('print.noFurniture')}</p>
            ) : (
              <table className="print-sheet-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{t('print.item')}</th>
                    <th>{t('print.dimensionsWDH')}</th>
                    <th>{t('print.positionXY')}</th>
                    <th className="num">{t('print.rotation')}</th>
                    <th className="num">{t('print.price')}</th>
                  </tr>
                </thead>
                <tbody>
                  {furniture.map((item, idx) => (
                    <tr key={item.id || idx}>
                      <td>{idx + 1}</td>
                      <td>{item.name || item.type || t('print.item')}</td>
                      <td>{item.width} × {item.depth} × {item.height} cm</td>
                      <td>{Math.round(item.x)}, {Math.round(item.y)} cm</td>
                      <td className="num">{Math.round(normalizeRotation(item.rotation).y || 0)}°</td>
                      <td className="num">${(Number(item.price) || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                  <tr className="total-row">
                    <td colSpan={5}>{t('print.total')}</td>
                    <td className="num">${(Number(totalPrice) || 0).toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </>
  );
}

export default App;
