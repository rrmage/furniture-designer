import { Badge, Button, Card, ListGroup } from 'react-bootstrap';
import { useStore } from '../store/useStore';
import { formatDistance, formatNumber, getMeasurementResult } from '../utils/measure';

function MeasurePanel({ onCollapse }) {
  const {
    measurements, furniture, removeMeasurement, clearMeasurements, setMeasureMode,
  } = useStore();

  return (
    <div className="properties-panel">
      <div className="panel-header">
        <h5>📏 Measurements</h5>
        <div className="d-flex align-items-center gap-2">
          <Button variant="outline-secondary" size="sm" onClick={() => setMeasureMode(false)}>
            Done
          </Button>
          {onCollapse && (
            <button
              type="button"
              className="panel-collapse-btn"
              onClick={onCollapse}
              title="Hide properties panel"
              aria-label="Hide properties panel"
            >
              »
            </button>
          )}
        </div>
      </div>

      <Card className="mb-3">
        <Card.Body className="small">
          <div className="mb-2">
            <strong>Ruler:</strong> drag on empty floor. Endpoints snap to furniture
            corners/centers and room corners. Hold <kbd>Shift</kbd> to lock to 45°.
          </div>
          <div>
            <strong>Furniture gap:</strong> click one item, then another. The gap between
            their nearest edges updates live when items are moved or rotated.
          </div>
        </Card.Body>
      </Card>

      {measurements.length === 0 ? (
        <div className="text-muted text-center mt-4">
          <p className="mb-1">No measurements yet</p>
          <small>Drag on the floor plan or pick two items</small>
        </div>
      ) : (
        <>
          <div className="small text-muted mb-2">
            {measurements.length} measurement{measurements.length === 1 ? '' : 's'} in the project
          </div>

          <ListGroup className="mb-3">
            {measurements.map((measurement) => {
              const result = getMeasurementResult(measurement, furniture);
              if (!result) return null;

              const isRuler = measurement.type === 'ruler';
              const dx = isRuler ? measurement.x2 - measurement.x1 : 0;
              const dy = isRuler ? measurement.y2 - measurement.y1 : 0;

              return (
                <ListGroup.Item
                  key={measurement.id}
                  className="d-flex justify-content-between align-items-start gap-2 px-2 py-2"
                >
                  <div style={{ minWidth: 0 }}>
                    <div className="d-flex align-items-center flex-wrap gap-2 mb-1">
                      {isRuler ? (
                        <Badge bg="primary">Ruler</Badge>
                      ) : (
                        <Badge bg={result.overlap ? 'danger' : 'warning'} text={result.overlap ? undefined : 'dark'}>
                          Furniture
                        </Badge>
                      )}
                      <strong className={result.overlap ? 'text-danger' : ''}>
                        {result.overlap ? 'Overlap' : formatDistance(result.distance)}
                      </strong>
                    </div>

                    {isRuler ? (
                      <>
                        <div className="small text-muted">
                          ({formatNumber(measurement.x1)}, {formatNumber(measurement.y1)}) →{' '}
                          ({formatNumber(measurement.x2)}, {formatNumber(measurement.y2)})
                        </div>
                        <div className="small text-muted">
                          Δx {formatDistance(Math.abs(dx))} · Δy {formatDistance(Math.abs(dy))}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="small text-muted text-break">
                          {result.itemA.name} ↔ {result.itemB.name}
                        </div>
                        <div className={`small ${result.overlap ? 'text-danger' : 'text-muted'}`}>
                          {result.overlap
                            ? 'Footprints intersect — move the items apart'
                            : 'Clear gap between nearest edges'}
                        </div>
                      </>
                    )}
                  </div>

                  <Button
                    variant="outline-danger"
                    size="sm"
                    onClick={() => removeMeasurement(measurement.id)}
                    title="Remove measurement"
                    aria-label="Remove measurement"
                  >
                    ×
                  </Button>
                </ListGroup.Item>
              );
            })}
          </ListGroup>

          <Button
            variant="outline-danger"
            size="sm"
            className="w-100"
            onClick={clearMeasurements}
          >
            🗑️ Clear All Measurements
          </Button>
        </>
      )}
    </div>
  );
}

export default MeasurePanel;
