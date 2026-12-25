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
  LayoutGrid,
  Printer,
  Redo2,
  SlidersHorizontal,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import Sidebar from './components/Sidebar';
import Editor from './components/Editor';
import PropertiesPanel from './components/PropertiesPanel';
import PanelRail from './components/PanelRail';
import {
  StudioAlert,
  StudioButton,
  StudioModal,
  StudioTextarea,
} from './components/ui/StudioPrimitives';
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
  } = useStore();
  const bounds = useMemo(() => getRoomsBounds(rooms), [rooms]);
  const totalPrice = getTotalPrice();
  const [showExport, setShowExport] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showPrint, setShowPrint] = useState(false);
  const [showLayouts, setShowLayouts] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [savedLayoutsCount, setSavedLayoutsCount] = useState(0);
  const [printTitle, setPrintTitle] = useState('Furniture Design Layout');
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
    showNotice('success', 'Exported furniture-project.json');
  };

  const handleCopyJSON = async () => {
    try {
      await navigator.clipboard.writeText(jsonOutput);
      setCopyNotice({ variant: 'success', text: 'JSON configuration copied to clipboard.' });
    } catch (err) {
      console.error('Clipboard error:', err);
      setCopyNotice({
        variant: 'warning',
        text: 'Could not copy automatically. Select the text below and press Ctrl+C / Cmd+C.',
      });
    }
  };

  const handleImportJSON = () => {
    try {
      useStore.getState().importFromJSON(importText);
      setShowImport(false);
      setImportText('');
      setImportError('');
      showNotice('success', 'Project imported (press Ctrl+Z to undo)');
    } catch (e) {
      setImportError((e as Error)?.message || 'Invalid JSON format');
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
      setImportError('Could not read the selected file');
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
    showNotice('info', 'Cleared all furniture (press Ctrl+Z to undo)');
  };

  const handleExportImage = async () => {
    setShowExportMenu(false);
    setBusyExport('png');
    try {
      const filename = await exportLayoutPNG({ viewMode, bounds });
      showNotice('success', `Exported ${filename}`);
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
        title: printTitle,
        orientation: printOrientation,
        includeRooms: printIncludeRooms,
        includeFurniture: printIncludeFurniture,
        capturedImage,
      });
      showNotice('success', `Exported ${filename}`);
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
    showNotice('success', `Exported ${filename}`);
  };

  return (
    <>
      <div className="app-container flex h-screen flex-col bg-slate-50 text-slate-900">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2 shrink-0">
          <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-white">
              <Box className="h-4 w-4" strokeWidth={1.9} />
            </span>
            <span className="text-sm font-bold tracking-tight text-slate-900">
              Furniture Designer
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 p-0.5" role="group" aria-label="View mode">
              <button
                type="button"
                onClick={() => setViewMode('2d')}
                className={`h-6 rounded px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  viewMode === '2d'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                2D Plan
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
                3D Space
              </button>
            </div>

            <span className="mx-1 h-4 w-px bg-slate-200" aria-hidden="true" />

            <StudioButton
              variant="ghost"
              size="sm"
              onClick={() => undo()}
              disabled={!undoEntry || interactionActive}
              title={undoEntry ? `Undo: ${undoEntry.label} (Ctrl+Z)` : 'Nothing to undo'}
              aria-label="Undo"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </StudioButton>
            <StudioButton
              variant="ghost"
              size="sm"
              onClick={() => redo()}
              disabled={!redoEntry || interactionActive}
              title={redoEntry ? `Redo: ${redoEntry.label} (Ctrl+Y)` : 'Nothing to redo'}
              aria-label="Redo"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </StudioButton>
            <StudioButton
              variant="secondary"
              size="sm"
              onClick={() => setShowHistory(true)}
              title="Open edit history"
            >
              <History className="h-3.5 w-3.5" />
              <span>History</span>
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
              title="Save and reload layouts in IndexedDB"
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>Layouts</span>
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
                    ? 'Exporting PNG…'
                    : busyExport === 'pdf'
                      ? 'Exporting PDF…'
                      : 'Export'}
                </span>
                <ChevronDown className="h-3 w-3 text-slate-400" />
              </StudioButton>

              {showExportMenu && (
                <div
                  role="menu"
                  className="absolute right-0 top-[calc(100%+6px)] z-40 w-48 rounded-lg border border-slate-200 bg-white p-1 shadow-[0_12px_30px_rgba(15,23,42,0.12)]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleExportImage}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <ImageIcon className="h-3.5 w-3.5 text-slate-400" />
                    <span>Export PNG Image</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleExportPDF()}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <FileText className="h-3.5 w-3.5 text-slate-400" />
                    <span>Export PDF Document</span>
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleExportJSON}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <FileJson className="h-3.5 w-3.5 text-slate-400" />
                    <span>Export JSON Config</span>
                  </button>
                </div>
              )}
            </div>

            <StudioButton variant="secondary" size="sm" onClick={handleOpenPrint} title="Preview and print sheet">
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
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
              <span>Import</span>
            </StudioButton>

            <StudioButton
              variant={confirmClear ? 'danger' : 'outline-danger'}
              size="sm"
              onClick={handleClear}
              disabled={furniture.length === 0}
              title={confirmClear ? 'Click again to remove all furniture' : 'Clear all furniture'}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{confirmClear ? 'Confirm?' : 'Clear'}</span>
            </StudioButton>
          </div>
        </header>

        <main className="flex min-h-0 flex-1 overflow-hidden">
          {panels.catalog ? (
            <Sidebar onCollapse={() => togglePanel('catalog')} />
          ) : (
            <PanelRail
              side="left"
              icon={<LayoutGrid className="h-4 w-4" />}
              label="Catalog"
              onExpand={() => togglePanel('catalog')}
            />
          )}
          <Editor />
          {panels.properties ? (
            <PropertiesPanel onCollapse={() => togglePanel('properties')} />
          ) : (
            <PanelRail
              side="right"
              icon={<SlidersHorizontal className="h-4 w-4" />}
              label="Inspector"
              onExpand={() => togglePanel('properties')}
            />
          )}
        </main>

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

        <StudioModal
          show={showExport}
          onHide={() => setShowExport(false)}
          size="lg"
          title={
            <>
              <FileJson className="h-4 w-4 text-slate-500" />
              <span>Export Project (JSON)</span>
            </>
          }
          footer={
            <>
              <StudioButton onClick={() => setShowExport(false)}>Close</StudioButton>
              <StudioButton onClick={handleCopyJSON}>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy</span>
              </StudioButton>
              <StudioButton variant="primary" onClick={handleDownloadJSON}>
                <Download className="h-3.5 w-3.5" />
                <span>Download .json</span>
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

        <StudioModal
          show={showImport}
          onHide={() => setShowImport(false)}
          size="lg"
          title={
            <>
              <FolderOpen className="h-4 w-4 text-slate-500" />
              <span>Import Project (JSON)</span>
            </>
          }
          footer={
            <>
              <StudioButton onClick={() => setShowImport(false)}>Cancel</StudioButton>
              <StudioButton variant="primary" onClick={handleImportJSON} disabled={!importText.trim()}>
                Import
              </StudioButton>
            </>
          }
        >
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Load from file</label>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="block w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600 file:mr-3 file:rounded file:border-0 file:bg-slate-100 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Or paste JSON</label>
              <StudioTextarea
                rows={10}
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                  setImportError('');
                }}
                placeholder="Paste your project JSON here…"
                className="font-mono text-[11px] leading-relaxed"
              />
            </div>
            {importError && <StudioAlert variant="danger">{importError}</StudioAlert>}
          </div>
        </StudioModal>
      </div>

      {statusNotice && (
        <div className="status-banner fixed bottom-4 right-4 z-[1060] max-w-sm shadow-lg rounded-md">
          <StudioAlert variant={statusNotice.variant} onClose={() => setStatusNotice(null)}>
            {statusNotice.text}
          </StudioAlert>
        </div>
      )}

      <div className="print-sheet" aria-hidden="true">
        <style>{`@media print { @page { size: ${printOrientation}; margin: 12mm; } }`}</style>
        <div className="print-sheet-header">
          <h1 className="print-sheet-title">{printTitle || 'Furniture Design Layout'}</h1>
          <div className="print-sheet-meta">
            Generated: {new Date().toLocaleString()} · View: {viewMode === '3d' ? '3D Perspective' : '2D Floor Plan'} · Lighting: {lightingMode === 'evening' ? 'Evening' : 'Day'} · Shadows: {shadowsEnabled ? 'On' : 'Off'} · Rooms: {rooms.length} · Items: {furniture.length}
          </div>
        </div>

        {printPreviewImage?.dataUrl && (
          <div className="print-sheet-image-box">
            <img src={printPreviewImage.dataUrl} alt="Furniture design layout" className="print-sheet-image" />
          </div>
        )}

        {printIncludeRooms && rooms.length > 0 && (
          <div className="print-sheet-section">
            <h3>Rooms Summary</h3>
            <table className="print-sheet-table">
              <thead>
                <tr>
                  <th>Room</th>
                  <th>Dimensions (W × D × H)</th>
                  <th className="num">Floor Area</th>
                  <th className="num">Items</th>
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
                      <td>{room.name || `Room ${idx + 1}`}</td>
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
            <h3>Furniture Schedule</h3>
            {furniture.length === 0 ? (
              <p className="text-xs text-slate-500">No furniture items placed in the layout.</p>
            ) : (
              <table className="print-sheet-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Item</th>
                    <th>Dimensions (W × D × H)</th>
                    <th>Position (X, Y)</th>
                    <th className="num">Rotation</th>
                    <th className="num">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {furniture.map((item, idx) => (
                    <tr key={item.id || idx}>
                      <td>{idx + 1}</td>
                      <td>{item.name || item.type || 'Item'}</td>
                      <td>{item.width} × {item.depth} × {item.height} cm</td>
                      <td>{Math.round(item.x)}, {Math.round(item.y)} cm</td>
                      <td className="num">{Math.round(normalizeRotation(item.rotation).y || 0)}°</td>
                      <td className="num">${(Number(item.price) || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                  <tr className="total-row">
                    <td colSpan={5}>Total</td>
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
