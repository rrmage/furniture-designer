import { Accordion, Card, Button, ListGroup, Form } from 'react-bootstrap';
import { useStore } from '../store/useStore';
import { FURNITURE_CATALOG } from '../utils/catalog';
import { PRIMITIVES } from '../utils/primitives';
import { getActiveRoom } from '../utils/rooms';
import FurnitureIcon from './FurnitureIcon';

function Sidebar({ onCollapse }) {
  const { addFurniture, addFurnitureToActiveRoom, rooms, activeRoomId, editMode } = useStore();
  const activeRoom = getActiveRoom(rooms, activeRoomId) || rooms[0];

  const handleDragStart = (e, item) => {
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('application/json', JSON.stringify(item));
  };

  // Clicking a card (or pressing Enter/Space on it) adds the item to the
  // active room — a fallback for when dragging onto the canvas is awkward.
  const handleAddClick = (item) => {
    addFurnitureToActiveRoom(item);
  };

  const handleItemKeyDown = (e, item) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleAddClick(item);
    }
  };

  return (
    <div className="sidebar">
      <div className="panel-header">
        <h5>🪑 Furniture Catalog</h5>
        {onCollapse && (
          <button
            type="button"
            className="panel-collapse-btn"
            onClick={onCollapse}
            title="Hide furniture catalog"
            aria-label="Hide furniture catalog"
          >
            «
          </button>
        )}
      </div>
      <p className="text-muted small mb-3">
        Drag items to the canvas, or click one to add it to the active room
      </p>

      <Accordion defaultActiveKey="0" flush>
        {FURNITURE_CATALOG.map((category, idx) => (
          <Accordion.Item eventKey={idx.toString()} key={category.category}>
            <Accordion.Header>{category.category}</Accordion.Header>
            <Accordion.Body>
              <ListGroup variant="flush">
                {category.items.map((item) => (
                  <ListGroup.Item
                    key={item.name}
                    className="furniture-item border-0 px-0"
                    draggable
                    role="button"
                    tabIndex={0}
                    aria-label={`Add ${item.name} to the active room, or drag it onto the plan`}
                    title={`Click to add to ${activeRoom?.name || 'the active room'}, or drag to place it`}
                    onClick={() => handleAddClick(item)}
                    onKeyDown={(e) => handleItemKeyDown(e, item)}
                    onDragStart={(e) => handleDragStart(e, item)}
                  >
                    <Card className="mb-2">
                      <Card.Body className="p-2">
                        <div className="d-flex align-items-center">
                          <FurnitureIcon type={item.type} color={item.color} size={44} />
                          <div className="ms-2" style={{ minWidth: 0 }}>
                            <Card.Title className="mb-0 small fw-bold">{item.name}</Card.Title>
                            <Card.Text className="mb-0 small text-muted">
                              {item.width} × {item.depth} × {item.height} cm
                            </Card.Text>
                            <Card.Text className="mb-0 small text-primary fw-bold">
                              ${item.price}
                            </Card.Text>
                          </div>
                        </div>
                      </Card.Body>
                    </Card>
                  </ListGroup.Item>
                ))}
              </ListGroup>
            </Accordion.Body>
          </Accordion.Item>
        ))}
      </Accordion>

      {editMode && (
        <Card className="mt-3">
          <Card.Header className="fw-bold">🔷 Primitives</Card.Header>
          <Card.Body>
            <div className="d-flex flex-wrap gap-2">
              {PRIMITIVES.map((prim) => (
                <Button
                  key={prim.type}
                  variant="outline-secondary"
                  size="sm"
                  className="d-flex flex-column align-items-center p-2"
                  style={{ width: '70px', height: '80px' }}
                  onClick={() => {
                    const room = activeRoom || { x: 0, y: 0, width: 500, depth: 400 };
                    const centerX = room.x + room.width / 2 - prim.width / 2;
                    const centerY = room.y + room.depth / 2 - prim.depth / 2;
                    addFurniture({
                      ...prim,
                      x: centerX,
                      y: centerY,
                      rotation: { x: 0, y: 0, z: 0 },
                      isPrimitive: true,
                    });
                  }}
                >
                  <span style={{ fontSize: '20px' }}>{prim.icon}</span>
                  <span style={{ fontSize: '10px' }}>{prim.name}</span>
                </Button>
              ))}
            </div>
            <Form.Text className="text-muted mt-2 d-block">
              Click to add a primitive to the center of the active room
            </Form.Text>
          </Card.Body>
        </Card>
      )}

      <div className="mt-3 p-3 bg-light rounded">
        <h6 className="small fw-bold mb-2">💡 Tips:</h6>
        <ul className="small text-muted mb-0 ps-3">
          <li>Drag furniture onto the canvas, or click it to add to the active room</li>
          <li>Click to select, Shift/Ctrl+click to multi-select</li>
          <li>Turn on Edit Mode to drag items in 3D</li>
          <li>Open the room bar to add or edit rooms</li>
          <li>Use the properties panel to customize</li>
          <li>Your project is saved automatically in this browser</li>
        </ul>
      </div>
    </div>
  );
}

export default Sidebar;
