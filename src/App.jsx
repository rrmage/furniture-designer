import { useEffect, useMemo, useState } from 'react';
import { Container, Navbar, Button, Modal, Form, Alert } from 'react-bootstrap';
import Sidebar from './components/Sidebar';
import Editor from './components/Editor';
import PropertiesPanel from './components/PropertiesPanel';
import HistoryPanel from './components/HistoryPanel';
import PanelRail from './components/PanelRail';
import { useStore } from './store/useStore';
import { getRedoEntry, getUndoEntry, replayHistory } from './utils/history';
import { getRoomsBounds } from './utils/rooms';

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

const downloadFile = (href, filename) => {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
};

function App() {
  const {
    viewMode, setViewMode, exportToJSON, rooms,
    furniture, clearFurniture, historyEntries, historyBase, interactionActive, undo, redo,
  } = useStore();
  const bounds = useMemo(() => getRoomsBounds(rooms), [rooms]);
  const [showExport, setShowExport] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');
  const [jsonOutput, setJsonOutput] = useState('');
  const [panels, setPanels] = useState(readPanelState);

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
    setShowExport(true);
  };

  const handleDownloadJSON = () => {
    const blob = new Blob([jsonOutput], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    downloadFile(url, 'furniture-project.json');
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopyJSON = async () => {
    try {
      await navigator.clipboard.writeText(jsonOutput);
      alert('Copied to clipboard!');
    } catch (err) {
      console.error('Clipboard error:', err);
      alert('Could not copy to clipboard. Please select the text and copy it manually.');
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
    try {
      if (viewMode === '3d') {
        const canvas = document.querySelector('.canvas-container canvas');
        if (!canvas) throw new Error('3D canvas not found');
        downloadFile(canvas.toDataURL('image/png'), 'furniture-design.png');
        return;
      }

      // 2D SVG -> PNG
      const svg = document.querySelector('.canvas-container svg');
      if (!svg) throw new Error('2D view not found');
      const viewBox = (svg.getAttribute('viewBox') || `0 0 ${bounds.width} ${bounds.depth}`)
        .split(/\s+/).map(Number);
      const width = viewBox[2] || bounds.width;
      const height = viewBox[3] || bounds.depth;
      const scale = 2;

      const clone = svg.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('width', width * scale);
      clone.setAttribute('height', height * scale);

      const xml = new XMLSerializer().serializeToString(clone);
      const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));

      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = url;
      });

      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);

      downloadFile(canvas.toDataURL('image/png'), 'furniture-design-2d.png');
    } catch (err) {
      console.error('Export image failed:', err);
      alert('Failed to export image');
    }
  };

  return (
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

            <Button variant="outline-light" size="sm" onClick={handleExportImage}>
              📷 Export Image
            </Button>
            <Button variant="outline-light" size="sm" onClick={handleExportJSON}>
              💾 Export JSON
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
  );
}

export default App;
