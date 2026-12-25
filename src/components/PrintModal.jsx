import { Alert, Button, Form, Modal, Spinner, Table } from 'react-bootstrap';
import { formatAreaM2 } from '../utils/exportLayout';
import { normalizeRotation } from '../utils/rotation';

function PrintModal({
  show,
  onHide,
  title,
  onTitleChange,
  orientation,
  onOrientationChange,
  includeRooms,
  onIncludeRoomsChange,
  includeFurniture,
  onIncludeFurnitureChange,
  previewImage,
  loading,
  error,
  rooms,
  furniture,
  totalPrice,
  viewMode,
  lightingMode,
  shadowsEnabled,
  onDownloadPNG,
  onDownloadPDF,
  onPrint,
  busyAction,
}) {
  return (
    <Modal show={show} onHide={onHide} size="xl" scrollable>
      <Modal.Header closeButton>
        <Modal.Title>Print &amp; Layout Sheet</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {error && <Alert variant="danger">{error}</Alert>}

        <div className="row g-3 mb-3">
          <div className="col-md-5">
            <Form.Group controlId="print-layout-title">
              <Form.Label className="small fw-semibold mb-1">Sheet Title</Form.Label>
              <Form.Control
                size="sm"
                type="text"
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
                placeholder="Furniture Design Layout"
              />
            </Form.Group>
          </div>
          <div className="col-md-3">
            <Form.Group controlId="print-orientation">
              <Form.Label className="small fw-semibold mb-1">Orientation</Form.Label>
              <Form.Select
                size="sm"
                value={orientation}
                onChange={(e) => onOrientationChange(e.target.value)}
              >
                <option value="landscape">Landscape (Recommended)</option>
                <option value="portrait">Portrait</option>
              </Form.Select>
            </Form.Group>
          </div>
          <div className="col-md-4 d-flex flex-column justify-content-end gap-1 pb-1">
            <Form.Check
              type="checkbox"
              id="print-include-rooms"
              label="Include rooms summary"
              checked={includeRooms}
              onChange={(e) => onIncludeRoomsChange(e.target.checked)}
            />
            <Form.Check
              type="checkbox"
              id="print-include-furniture"
              label="Include furniture schedule & prices"
              checked={includeFurniture}
              onChange={(e) => onIncludeFurnitureChange(e.target.checked)}
            />
          </div>
        </div>

        <div className={`print-preview-frame is-${orientation}`}>
          {loading ? (
            <div className="d-flex flex-column align-items-center justify-content-center py-5 text-muted">
              <Spinner animation="border" size="sm" className="mb-2" />
              <span className="small">Preparing layout preview…</span>
            </div>
          ) : (
            <div className="print-preview-paper">
              <div className="print-preview-header">
                <div className="fw-bold fs-6">{title || 'Furniture Design Layout'}</div>
                <div className="small opacity-75">
                  View: {viewMode === '3d' ? '3D' : '2D'} · Lighting: {lightingMode === 'evening' ? 'Evening' : 'Day'} · Shadows: {shadowsEnabled ? 'On' : 'Off'} · Rooms: {rooms.length} · Items: {furniture.length}
                </div>
              </div>

              {previewImage?.dataUrl ? (
                <div className="print-preview-image-wrap">
                  <img
                    src={previewImage.dataUrl}
                    alt="Layout preview"
                    className="print-preview-image"
                  />
                </div>
              ) : (
                <div className="text-center text-muted small py-4 border rounded bg-light">
                  Preview unavailable
                </div>
              )}

              {includeRooms && rooms.length > 0 && (
                <div className="mt-3">
                  <div className="fw-semibold small mb-1">Rooms Summary</div>
                  <Table size="sm" bordered className="mb-0 print-preview-table">
                    <thead>
                      <tr>
                        <th>Room</th>
                        <th>Dimensions (W × D × H)</th>
                        <th className="text-end">Area</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rooms.map((room, idx) => (
                        <tr key={room.id || idx}>
                          <td>{room.name || `Room ${idx + 1}`}</td>
                          <td>{room.width} × {room.depth} × {room.height} cm</td>
                          <td className="text-end">{formatAreaM2(room)} m²</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}

              {includeFurniture && (
                <div className="mt-3">
                  <div className="fw-semibold small mb-1">Furniture Schedule</div>
                  {furniture.length === 0 ? (
                    <div className="small text-muted fst-italic">No furniture placed in the layout.</div>
                  ) : (
                    <Table size="sm" bordered className="mb-0 print-preview-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Item</th>
                          <th>Dimensions</th>
                          <th className="text-end">Rotation</th>
                          <th className="text-end">Price</th>
                        </tr>
                      </thead>
                      <tbody>
                        {furniture.map((item, idx) => (
                          <tr key={item.id || idx}>
                            <td>{idx + 1}</td>
                            <td>{item.name || item.type || 'Item'}</td>
                            <td>{item.width} × {item.depth} × {item.height} cm</td>
                            <td className="text-end">{Math.round(normalizeRotation(item.rotation).y || 0)}°</td>
                            <td className="text-end">${(Number(item.price) || 0).toFixed(2)}</td>
                          </tr>
                        ))}
                        <tr className="table-light fw-bold">
                          <td colSpan={4}>Total</td>
                          <td className="text-end">${(Number(totalPrice) || 0).toFixed(2)}</td>
                        </tr>
                      </tbody>
                    </Table>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </Modal.Body>

      <Modal.Footer className="d-flex flex-wrap gap-2">
        <span className="text-muted small me-auto">
          Tip: If your browser blocks print dialogs inside embedded frames, use Download PDF.
        </span>
        <Button variant="secondary" onClick={onHide}>
          Close
        </Button>
        <Button
          variant="outline-primary"
          onClick={onDownloadPNG}
          disabled={loading || !previewImage || Boolean(busyAction)}
        >
          {busyAction === 'png' ? 'Saving PNG…' : 'Download PNG'}
        </Button>
        <Button
          variant="outline-primary"
          onClick={onDownloadPDF}
          disabled={loading || !previewImage || Boolean(busyAction)}
        >
          {busyAction === 'pdf' ? 'Generating PDF…' : 'Download PDF'}
        </Button>
        <Button
          variant="primary"
          onClick={onPrint}
          disabled={loading || !previewImage || Boolean(busyAction)}
        >
          🖨️ Print
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

export default PrintModal;
