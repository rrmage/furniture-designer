import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Col, Modal, Row } from 'react-bootstrap';

function ARVRModal({
  show,
  onHide,
  onEnterWalkthrough,
  onEnterXR,
  onExportGLB,
  onExportUSDZ,
  busyAction,
  error,
}) {
  const [xrSupport, setXrSupport] = useState({ checked: false, vr: false, ar: false });

  useEffect(() => {
    if (!show) return undefined;
    let active = true;

    const probeXR = async () => {
      const xr = typeof navigator !== 'undefined' ? navigator.xr : null;
      if (!xr || typeof xr.isSessionSupported !== 'function') {
        if (active) setXrSupport({ checked: true, vr: false, ar: false });
        return;
      }
      try {
        const [vr, ar] = await Promise.all([
          xr.isSessionSupported('immersive-vr').catch(() => false),
          xr.isSessionSupported('immersive-ar').catch(() => false),
        ]);
        if (active) setXrSupport({ checked: true, vr: Boolean(vr), ar: Boolean(ar) });
      } catch {
        if (active) setXrSupport({ checked: true, vr: false, ar: false });
      }
    };

    probeXR();
    return () => { active = false; };
  }, [show]);

  return (
    <Modal show={show} onHide={onHide} centered size="lg">
      <Modal.Header closeButton>
        <Modal.Title>🥽 AR / VR Viewing</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {error && <Alert variant="danger" className="py-2 small">{error}</Alert>}

        <p className="text-muted small mb-3">
          Step inside your designed space at true human scale, launch a WebXR headset or live AR session on supported devices, or export a 1:1 metre-scaled 3D model for mobile AR Quick Look.
        </p>

        <Row className="g-3">
          <Col md={12}>
            <div className="arvr-option-card is-featured">
              <div className="d-flex flex-wrap justify-content-between align-items-start gap-2">
                <div>
                  <div className="fw-bold d-flex align-items-center gap-2">
                    🚶 First-Person Room Walkthrough
                    <Badge bg="success">All Devices</Badge>
                  </div>
                  <div className="small text-muted mt-1">
                    Explore inside your room at eye level with enclosed walls and ceilings. Drag to look around, move with <strong>WASD / Arrow keys</strong>, and press <strong>Q / E</strong> to adjust height.
                  </div>
                </div>
                <Button variant="primary" size="sm" onClick={onEnterWalkthrough}>
                  Enter Walkthrough
                </Button>
              </div>
            </div>
          </Col>

          <Col md={6}>
            <div className="arvr-option-card h-100 d-flex flex-column">
              <div className="fw-bold d-flex align-items-center justify-content-between gap-2">
                <span>🥽 WebXR Headset (VR)</span>
                <Badge bg={xrSupport.vr ? 'success' : 'secondary'}>
                  {!xrSupport.checked ? 'Checking…' : xrSupport.vr ? 'Supported' : 'No Headset'}
                </Badge>
              </div>
              <div className="small text-muted mt-1 mb-3 flex-grow-1">
                Opens an immersive 1:1 scale VR session on WebXR headsets such as Meta Quest, Apple Vision Pro, or PC VR browsers.
              </div>
              <Button
                variant={xrSupport.vr ? 'primary' : 'outline-secondary'}
                size="sm"
                disabled={!xrSupport.vr || Boolean(busyAction)}
                onClick={() => onEnterXR('immersive-vr')}
              >
                {busyAction === 'vr' ? 'Starting VR…' : 'Launch VR Session'}
              </Button>
            </div>
          </Col>

          <Col md={6}>
            <div className="arvr-option-card h-100 d-flex flex-column">
              <div className="fw-bold d-flex align-items-center justify-content-between gap-2">
                <span>📱 WebXR Live AR</span>
                <Badge bg={xrSupport.ar ? 'success' : 'secondary'}>
                  {!xrSupport.checked ? 'Checking…' : xrSupport.ar ? 'Supported' : 'Unavailable'}
                </Badge>
              </div>
              <div className="small text-muted mt-1 mb-3 flex-grow-1">
                Places your designed room over your camera feed at real-world metre scale on ARCore / WebXR-enabled phones and headsets.
              </div>
              <Button
                variant={xrSupport.ar ? 'primary' : 'outline-secondary'}
                size="sm"
                disabled={!xrSupport.ar || Boolean(busyAction)}
                onClick={() => onEnterXR('immersive-ar')}
              >
                {busyAction === 'ar' ? 'Starting AR…' : 'Launch Live AR'}
              </Button>
            </div>
          </Col>

          <Col md={12}>
            <div className="arvr-option-card">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                <div>
                  <div className="fw-bold">📦 Mobile AR Model Export (1:1 Metre Scale)</div>
                  <div className="small text-muted mt-1">
                    Export the current room layout as <strong>.USDZ</strong> for Apple AR Quick Look (iPhone / iPad) or <strong>.GLB</strong> for Android Scene Viewer and external 3D/VR tools.
                  </div>
                </div>
                <div className="d-flex flex-wrap gap-2">
                  <Button
                    variant="outline-primary"
                    size="sm"
                    disabled={Boolean(busyAction)}
                    onClick={onExportUSDZ}
                  >
                    {busyAction === 'usdz' ? 'Exporting USDZ…' : 'Download .USDZ'}
                  </Button>
                  <Button
                    variant="outline-primary"
                    size="sm"
                    disabled={Boolean(busyAction)}
                    onClick={onExportGLB}
                  >
                    {busyAction === 'glb' ? 'Exporting GLB…' : 'Download .GLB'}
                  </Button>
                </div>
              </div>
            </div>
          </Col>
        </Row>
      </Modal.Body>

      <Modal.Footer>
        <Button variant="secondary" size="sm" onClick={onHide}>
          Close
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

export default ARVRModal;
