import { Form, Button, Card, InputGroup } from 'react-bootstrap';
import { useStore } from '../store/useStore';
import { TEXTURES, MATERIAL_CATEGORIES } from '../utils/primitives';
import { normalizeRotation } from '../utils/rotation';
import { getRoomsBounds } from '../utils/rooms';
import MeasurePanel from './MeasurePanel';
import FurnitureIcon from './FurnitureIcon';

function PropertiesPanel({ onCollapse }) {
  const {
    selectedId, selectedIds, rooms,
    updateFurniture, updateFurniturePrice, removeFurniture, getSelectedFurniture,
    moveFurniture, rotateFurniture, groupSelected, ungroupSelected, editMode,
    measureMode, snapToGrid, setSnapToGrid, gridSize, setGridSize,
  } = useStore();
  const selectedItem = getSelectedFurniture();
  const bounds = getRoomsBounds(rooms);

  const header = (
    <div className="panel-header">
      <h5>⚙️ Properties</h5>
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
  );

  if (measureMode) {
    return <MeasurePanel onCollapse={onCollapse} />;
  }

  if (!selectedItem) {
    return (
      <div className="properties-panel">
        {header}
        <Card className="mb-3">
          <Card.Header className="fw-bold">⊞ Grid &amp; Alignment Settings</Card.Header>
          <Card.Body>
            <Form.Check
              type="switch"
              id="settings-snap-to-grid"
              label="Snap to grid"
              checked={snapToGrid}
              onChange={(e) => setSnapToGrid(e.target.checked)}
              className="mb-3"
            />
            <Form.Group controlId="settings-grid-size">
              <Form.Label className="small fw-semibold mb-1">Grid spacing (cm)</Form.Label>
              <Form.Select
                size="sm"
                value={gridSize}
                onChange={(e) => setGridSize(Number(e.target.value))}
              >
                <option value={5}>5 cm (Fine)</option>
                <option value={10}>10 cm (Default)</option>
                <option value={20}>20 cm</option>
                <option value={25}>25 cm</option>
                <option value={50}>50 cm (Coarse)</option>
              </Form.Select>
              <Form.Text className="text-muted d-block mt-2">
                Aligns dragged and dropped items to {gridSize} cm increments in both 2D and 3D views.
              </Form.Text>
            </Form.Group>
          </Card.Body>
        </Card>
        <div className="text-muted text-center mt-4 small">
          <p>Select a furniture item to edit its properties</p>
        </div>
      </div>
    );
  }

  const rotation = normalizeRotation(selectedItem.rotation);
  const isGrouped = selectedItem.groupId != null;

  const handlePositionChange = (axis, value) => {
    const num = Number(value);
    if (!Number.isFinite(num)) return;
    if (axis === 'x') {
      moveFurniture(selectedId, num, selectedItem.y);
    } else {
      moveFurniture(selectedId, selectedItem.x, num);
    }
  };

  const handleDimensionChange = (key, value) => {
    const num = parseInt(value, 10);
    if (!Number.isFinite(num)) return;
    const max = key === 'height' ? 500 : Math.max(bounds.width, bounds.depth);
    updateFurniture(selectedId, { [key]: Math.max(1, Math.min(num, max)) });
  };

  const handleRotationChange = (axis, value) => {
    const num = parseInt(value, 10);
    updateFurniture(selectedId, {
      rotation: {
        ...rotation,
        [axis]: Number.isFinite(num) ? num : 0,
      },
    });
  };

  const handlePriceChange = (price) => {
    updateFurniturePrice(selectedId, price);
  };

  const handleMaterialSelect = (texture) => {
    updateFurniture(selectedId, {
      material: texture.name,
      color: texture.color,
      roughness: texture.roughness,
      metalness: texture.metalness,
      transparent: texture.transparent || false,
      opacity: texture.opacity || 1,
    });
  };

  const handleCustomColor = (color) => {
    updateFurniture(selectedId, { color, material: undefined });
  };

  const rotateButtons = (axis) => (
    <>
      <Button variant="outline-secondary" onClick={() => rotateFurniture(selectedId, axis, 90)}>+90°</Button>
      <Button variant="outline-secondary" onClick={() => rotateFurniture(selectedId, axis, -90)}>-90°</Button>
    </>
  );

  return (
    <div className="properties-panel">
      {header}

      <Card className="mb-3">
        <Card.Header className="fw-bold d-flex justify-content-between align-items-center">
          <span className="d-flex align-items-center gap-2">
            <FurnitureIcon type={selectedItem.type} color={selectedItem.color} size={28} />
            <span>{selectedItem.name}</span>
          </span>
          {isGrouped && <span className="badge bg-info text-dark">Group</span>}
        </Card.Header>
        <Card.Body>
          <Form.Group className="mb-3">
            <Form.Label>Position X (cm)</Form.Label>
            <Form.Control
              type="number"
              step={snapToGrid ? gridSize : 1}
              value={selectedItem.x}
              onChange={(e) => handlePositionChange('x', e.target.value)}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Position Y (cm)</Form.Label>
            <Form.Control
              type="number"
              step={snapToGrid ? gridSize : 1}
              value={selectedItem.y}
              onChange={(e) => handlePositionChange('y', e.target.value)}
            />
          </Form.Group>

          <Button
            variant="outline-primary"
            size="sm"
            className="w-100"
            onClick={() => moveFurniture(
              selectedId,
              Math.round(selectedItem.x / gridSize) * gridSize,
              Math.round(selectedItem.y / gridSize) * gridSize
            )}
          >
            ⊞ Snap to {gridSize} cm Grid
          </Button>
        </Card.Body>
      </Card>

      <Card className="mb-3">
        <Card.Header className="fw-bold">🔄 Rotation (degrees)</Card.Header>
        <Card.Body>
          <Form.Group className="mb-2">
            <Form.Label>Rotate X (tilt)</Form.Label>
            <InputGroup>
              <Form.Control
                type="number"
                value={rotation.x}
                onChange={(e) => handleRotationChange('x', e.target.value)}
              />
              {rotateButtons('x')}
            </InputGroup>
          </Form.Group>

          <Form.Group className="mb-2">
            <Form.Label>Rotate Y (yaw)</Form.Label>
            <InputGroup>
              <Form.Control
                type="number"
                value={rotation.y}
                onChange={(e) => handleRotationChange('y', e.target.value)}
              />
              {rotateButtons('y')}
            </InputGroup>
          </Form.Group>

          <Form.Group className="mb-2">
            <Form.Label>Rotate Z (roll)</Form.Label>
            <InputGroup>
              <Form.Control
                type="number"
                value={rotation.z}
                onChange={(e) => handleRotationChange('z', e.target.value)}
              />
              {rotateButtons('z')}
            </InputGroup>
          </Form.Group>
        </Card.Body>
      </Card>

      <Card className="mb-3">
        <Card.Header className="fw-bold">📏 Dimensions</Card.Header>
        <Card.Body>
          <Form.Group className="mb-2">
            <Form.Label>Width (cm)</Form.Label>
            <Form.Control
              type="number"
              min="1"
              value={selectedItem.width}
              onChange={(e) => handleDimensionChange('width', e.target.value)}
            />
          </Form.Group>

          <Form.Group className="mb-2">
            <Form.Label>Depth (cm)</Form.Label>
            <Form.Control
              type="number"
              min="1"
              value={selectedItem.depth}
              onChange={(e) => handleDimensionChange('depth', e.target.value)}
            />
          </Form.Group>

          <Form.Group className="mb-2">
            <Form.Label>Height (cm)</Form.Label>
            <Form.Control
              type="number"
              min="1"
              value={selectedItem.height}
              onChange={(e) => handleDimensionChange('height', e.target.value)}
            />
          </Form.Group>
        </Card.Body>
      </Card>

      <Card className="mb-3">
        <Card.Header className="fw-bold">🎨 Material / Texture</Card.Header>
        <Card.Body>
          <Form.Text className="text-muted mb-2 d-block">
            {selectedItem.material
              ? `Current: ${selectedItem.material}`
              : 'Select a material texture for the object'}
          </Form.Text>

          {MATERIAL_CATEGORIES.map((category) => {
            const categoryTextures = TEXTURES.filter(t => t.type === category.type);
            return (
              <div key={category.type} className="mb-3">
                <div className="d-flex align-items-center mb-2">
                  <span className="me-2">{category.icon}</span>
                  <strong className="small">{category.name}</strong>
                </div>
                <div className="d-flex flex-wrap gap-2">
                  {categoryTextures.map((texture) => {
                    const isActive = selectedItem.material
                      ? selectedItem.material === texture.name
                      : selectedItem.color === texture.color && !selectedItem.material;
                    return (
                      <div
                        key={texture.name}
                        className={`material-swatch ${isActive ? 'selected' : ''}`}
                        style={{
                          backgroundColor: texture.color,
                          opacity: texture.transparent ? 0.5 : 1,
                        }}
                        title={`${texture.name}\nRoughness: ${texture.roughness}\nMetalness: ${texture.metalness}`}
                        onClick={() => handleMaterialSelect(texture)}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}

          <Form.Group className="mt-3">
            <Form.Label className="small mb-1">Custom color</Form.Label>
            <div className="d-flex align-items-center gap-2">
              <Form.Control
                type="color"
                value={/^#[0-9a-f]{6}$/i.test(selectedItem.color || '') ? selectedItem.color : '#8b4513'}
                onChange={(e) => handleCustomColor(e.target.value)}
                style={{ width: '56px', height: '36px', padding: '2px' }}
              />
              <span className="small text-muted">{selectedItem.color}</span>
            </div>
          </Form.Group>
        </Card.Body>
      </Card>

      <Card>
        <Card.Header className="fw-bold">💰 Price</Card.Header>
        <Card.Body>
          <Form.Group>
            <InputGroup>
              <InputGroup.Text>$</InputGroup.Text>
              <Form.Control
                type="number"
                min="0"
                step="1"
                value={selectedItem.price ?? 0}
                onChange={(e) => handlePriceChange(e.target.value)}
                className="h5 text-primary mb-0"
              />
            </InputGroup>
          </Form.Group>
        </Card.Body>
      </Card>

      <Button
        variant="danger"
        className="w-100 mt-3"
        onClick={() => removeFurniture(selectedId)}
      >
        🗑️ Remove Item
      </Button>

      {editMode && (
        <Card className="mb-3 mt-3">
          <Card.Header className="fw-bold">🔗 Grouping</Card.Header>
          <Card.Body>
            {selectedIds.length > 1 && (
              <div className="small text-muted mb-2">
                {selectedIds.length} items selected
              </div>
            )}
            {isGrouped ? (
              <Button
                variant="outline-secondary"
                className="w-100"
                onClick={() => ungroupSelected(selectedId)}
              >
                ✂️ Ungroup
              </Button>
            ) : (
              <Button
                variant="outline-primary"
                className="w-100"
                onClick={groupSelected}
                disabled={selectedIds.length < 2}
              >
                🔗 Group Selected ({selectedIds.length})
              </Button>
            )}
            <Form.Text className="text-muted mt-2 d-block">
              {isGrouped
                ? 'Dragging any member moves the whole group'
                : 'Shift/Ctrl+click items to select several, then group them'}
            </Form.Text>
          </Card.Body>
        </Card>
      )}
    </div>
  );
}

export default PropertiesPanel;
