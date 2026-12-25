import { useEffect, useMemo, useState } from 'react';
import { Container, Navbar, Button, Dropdown, Modal, Form, Alert } from 'react-bootstrap';
import Sidebar from './components/Sidebar';
import Editor from './components/Editor';
import PropertiesPanel from './components/PropertiesPanel';
import HistoryPanel from './components/HistoryPanel';
import PanelRail from './components/PanelRail';
import PrintModal from './components/PrintModal';
import { useStore } from './store/useStore';
import { getRedoEntry, getUndoEntry, replayHistory } from './utils/history';
import { getRoomsBounds } from './utils/rooms';
import { normalizeRotation } from './utils/rotation';
import {
  captureLayoutImage,
  downloadFile,
  downloadJSONText,
  exportLayoutPDF,
  exportLayoutPNG,
  formatAreaM2,
} from './utils/exportLayout';

// Side panels can be hidden; the choice is remembered between visits.
const PANELS_STORAGE_KEY = 'furniture-designer-panels';

const readPanelState = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(PANELS_STORAGE_KEY) || 'null');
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
  const [showImport, setShowImport] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showPrint, setShowPrint] = useState(false);
  const [printTitle, setPrintTitle] = useState('Furniture Design Layout');
  const [printOrientation, setPrintOrientation] = useState('landscape');
  const [printIncludeRooms, setPrintIncludeRooms] = useState(true);
  const [printIncludeFurniture, setPrintIncludeFurniture] = useState(true);
  const [printPreviewImage, setPrintPreviewImage] = useState(null);
  const [printLoading, setPrintLoading] = useState(false);
  const [printError, setPrintError] = useState('');
  const [busyExport, setBusyExport] = useState('');
  const [statusNotice, setStatusNotice] = useState(null);
  const [copyNotice, setCopyNotice] = useState(null);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');
  const [jsonOutput, setJsonOutput] = useState('');
  const [panels, setPanels] = useState(readPanelState);

  const showNotice = (variant, text) => {
    setStatusNotice({ variant, text });
  };

  useEffect(() => {
    if (!statusNotice) return undefined;
    const timer = setTimeout(() => setStatusNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [statusNotice]);

  useEffect(() => {
    try {
      localStorage.setItem(PANELS_STORAGE_KEY, JSON.stringify(panels));
    } catch {
      // Storage may be unavailable (private mode); panel state is not critical.
    }
  }, [panels]);

  const togglePanel = (key) => setPanels((prev) => ({ ...prev, [key]: !prev[key] }));

  // Replay results tell which applied edits currently have an effect, so Undo
  // skips edits that would not change anything.
  const { results: historyResults } = useMemo(
    () => replayHistory(historyBase, historyEntries),
    [historyBase, historyEntries]
  );
  const undoEntry = getUndoEntry(historyEntries, historyResults);
  const redoEntry = getRedoEntry(historyEntries);

  // Ctrl/Cmd+Z = Undo, Ctrl+Y or Ctrl/Cmd+Shift+Z = Redo. Text fields keep
  // their native undo, and shortcuts pause while a modal or drag is active.
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;

      const target = event.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (
          target.isContentEditable ||
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT'
        ) {
          return;
        }
      }
      if (document.querySelector('.modal.show')) return;

      const state = useStore.getState();
      if (state.interactionActive) return;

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
    } catch (e) {
      setImportError(e.message || 'Invalid JSON format');
    }
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setImportText(text);
      setImportError('');
    } catch (err) {
      setImportError('Could not read the selected file');
    }
  };

  const handleClear = () => {
    if (furniture.length === 0) return;
    if (window.confirm('Remove all furniture from all rooms?')) {
      clearFurniture();
    }
  };

  const handleExportImage = async () => {
    setBusyExport('png');
    try {
      const filename = await exportLayoutPNG({ viewMode, bounds });
      showNotice('success', `Exported ${filename}`);
    } catch (err) {
      console.error('Export image failed:', err);
      showNotice('danger', err.message || 'Failed to export PNG image.');
    } finally {
      setBusyExport('');
    }
  };

  const handleExportPDF = async (capturedImage = null) => {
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
      const message = err.message || 'Failed to export PDF document.';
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
      setPrintError(err.message || 'Could not capture the current layout for printing.');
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
    <div className="app-container">
      <Navbar bg="dark" variant="dark" className="py-2">
        <Container fluid className="d-flex flex-wrap align-items-center gap-2">
          <Navbar.Brand className="me-auto mb-0">🏠 Furniture Designer</Navbar.Brand>
          <div className="d-flex flex-wrap gap-2">
            <Button
              variant={viewMode === '2d' ? 'primary' : 'outline-light'}
              size="sm"
              onClick={() => setViewMode('2d')}
            >
              2D View
            </Button>
            <Button
              variant={viewMode === '3d' ? 'primary' : 'outline-light'}
              size="sm"
              onClick={() => setViewMode('3d')}
            >
              3D View
            </Button>

            <span className="navbar-divider" aria-hidden="true" />

            <div className="d-flex align-items-center gap-1" role="group" aria-label="Undo and redo">
              <Button
                variant="outline-light"
                size="sm"
                onClick={() => undo()}
                disabled={!undoEntry || interactionActive}
                title={undoEntry ? `Undo: ${undoEntry.label} (Ctrl+Z)` : 'Nothing to undo (Ctrl+Z)'}
                aria-label={undoEntry ? `Undo ${undoEntry.label}` : 'Undo'}
              >
                ↶ Undo
              </Button>
              <Button
                variant="outline-light"
                size="sm"
                onClick={() => redo()}
                disabled={!redoEntry || interactionActive}
                title={redoEntry ? `Redo: ${redoEntry.label} (Ctrl+Y)` : 'Nothing to redo (Ctrl+Y)'}
                aria-label={redoEntry ? `Redo ${redoEntry.label}` : 'Redo'}
              >
                ↷ Redo
              </Button>
              <Button
                variant="outline-light"
                size="sm"
                onClick={() => setShowHistory(true)}
                title="Edit history — revert or remove individual edits"
                aria-label="Open edit history"
              >
                🕘 History
                {historyEntries.length > 0 && (
                  <span className="badge history-count ms-1">{historyEntries.length}</span>
                )}
              </Button>
            </div>

            <span className="navbar-divider" aria-hidden="true" />

            <Dropdown align="end">
              <Dropdown.Toggle
                variant="outline-light"
                size="sm"
                id="export-layout-dropdown"
                disabled={Boolean(busyExport)}
              >
                {busyExport === 'png'
                  ? 'Exporting PNG…'
                  : busyExport === 'pdf'
                    ? 'Exporting PDF…'
                    : '📤 Export'}
              </Dropdown.Toggle>
              <Dropdown.Menu>
                <Dropdown.Item onClick={handleExportImage}>
                  🖼️ Export as PNG Image
                </Dropdown.Item>
                <Dropdown.Item onClick={() => handleExportPDF()}>
                  📄 Export as PDF Document
                </Dropdown.Item>
                <Dropdown.Divider />
                <Dropdown.Item onClick={handleExportJSON}>
                  💾 Export as JSON Config
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown>
            <Button
              variant="outline-light"
              size="sm"
              onClick={handleOpenPrint}
              title="Preview and print layout sheet"
            >
              🖨️ Print
            </Button>
            <Button
              variant="outline-light"
              size="sm"
              onClick={() => {
                setImportError('');
                setShowImport(true);
              }}
            >
              📂 Import JSON
            </Button>
            <Button variant="outline-danger" size="sm" onClick={handleClear} disabled={furniture.length === 0}>
              🗑️ Clear
            </Button>
          </div>
        </Container>
      </Navbar>

      <div className="main-content">
        {panels.catalog ? (
          <Sidebar onCollapse={() => togglePanel('catalog')} />
        ) : (
          <PanelRail
            side="left"
            icon="🪑"
            label="Furniture catalog"
            onExpand={() => togglePanel('catalog')}
          />
        )}
        <Editor />
        {panels.properties ? (
          <PropertiesPanel onCollapse={() => togglePanel('properties')} />
        ) : (
          <PanelRail
            side="right"
            icon="⚙️"
            label="Properties"
            onExpand={() => togglePanel('properties')}
          />
        )}
      </div>

      <HistoryPanel show={showHistory} onHide={() => setShowHistory(false)} />

      <Modal show={showExport} onHide={() => setShowExport(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Export Project (JSON)</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {copyNotice && (
            <Alert variant={copyNotice.variant} className="py-2 small">
              {copyNotice.text}
            </Alert>
          )}
          <Form.Control
            as="textarea"
            rows={12}
            value={jsonOutput}
            readOnly
            style={{ fontFamily: 'monospace', fontSize: '12px' }}
          />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowExport(false)}>Close</Button>
          <Button variant="outline-primary" onClick={handleCopyJSON}>Copy to Clipboard</Button>
          <Button variant="primary" onClick={handleDownloadJSON}>Download .json</Button>
        </Modal.Footer>
      </Modal>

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

      <Modal show={showImport} onHide={() => setShowImport(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Import Project (JSON)</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label>Load from file</Form.Label>
            <Form.Control
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
            />
          </Form.Group>
          <Form.Group>
            <Form.Label>...or paste JSON</Form.Label>
            <Form.Control
              as="textarea"
              rows={10}
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                setImportError('');
              }}
              placeholder="Paste your JSON here..."
              style={{ fontFamily: 'monospace', fontSize: '12px' }}
            />
          </Form.Group>
          {importError && <Alert variant="danger" className="mt-3 mb-0">{importError}</Alert>}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowImport(false)}>Cancel</Button>
          <Button variant="primary" onClick={handleImportJSON} disabled={!importText.trim()}>Import</Button>
        </Modal.Footer>
      </Modal>
    </div>

    {statusNotice && (
      <Alert
        variant={statusNotice.variant}
        dismissible
        onClose={() => setStatusNotice(null)}
        className="status-banner py-2 px-3 small mb-0"
      >
        {statusNotice.text}
      </Alert>
    )}

    {/* Dedicated printable layout sheet (visible only via @media print) */}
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
          <img
            src={printPreviewImage.dataUrl}
            alt="Furniture design layout"
            className="print-sheet-image"
          />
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
            <p className="small">No furniture items placed in the layout.</p>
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
