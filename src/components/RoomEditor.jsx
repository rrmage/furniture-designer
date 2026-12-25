import { useMemo, useState } from 'react';
import { Alert, Badge, Button, Col, Form, InputGroup, Modal, Row } from 'react-bootstrap';
import { useStore } from '../store/useStore';
import { ROOM_PRESETS } from '../utils/catalog';
import {
  ROOM_DIRECTIONS,
  ROOM_LIMITS,
  findRoomPreset,
  getActiveRoom,
  getRoomChangeImpact,
  getRoomsBounds,
  getTotalFloorArea,
} from '../utils/rooms';

const parseDimension = (raw, min, max) => {
  if (raw == null || String(raw).trim() === '') {
    return { value: null, error: 'Required' };
  }
  const num = Number(raw);
  if (!Number.isFinite(num)) {
    return { value: null, error: 'Enter a number' };
  }
  const rounded = Math.round(num);
  if (rounded < min || rounded > max) {
    return { value: null, error: `Must be ${min}–${max} cm` };
  }
  return { value: rounded, error: null };
};

const DIMENSION_FIELDS = [
  {
    key: 'width',
    label: 'Width',
    hint: 'X axis on the floor plan',
    min: ROOM_LIMITS.minSide,
    max: ROOM_LIMITS.maxSide,
  },
  {
    key: 'depth',
    label: 'Depth',
    hint: 'Y axis on the floor plan',
    min: ROOM_LIMITS.minSide,
    max: ROOM_LIMITS.maxSide,
  },
  {
    key: 'height',
    label: 'Ceiling height',
    hint: 'Vertical height in 3D',
    min: ROOM_LIMITS.minHeight,
    max: ROOM_LIMITS.maxHeight,
  },
];

const draftFromRoom = (room) => ({
  name: room?.name || '',
  width: String(room?.width ?? ROOM_LIMITS.defaultWidth),
  depth: String(room?.depth ?? ROOM_LIMITS.defaultDepth),
  height: String(room?.height ?? ROOM_LIMITS.defaultHeight),
});

function RoomEditor({ show, onHide }) {
  const {
    rooms, activeRoomId, furniture,
    setRoomDimensions, addRoom, removeRoom, setActiveRoom,
    snapToGrid, setSnapToGrid, gridSize, setGridSize,
  } = useStore();

  const initialRoom = getActiveRoom(rooms, activeRoomId) || rooms[0];
  const [targetRoomId, setTargetRoomId] = useState(initialRoom?.id ?? null);
  const [draft, setDraft] = useState(() => draftFromRoom(initialRoom));
  const [addDirection, setAddDirection] = useState('right');
  const [addPreset, setAddPreset] = useState('same');

  const targetRoom = rooms.find(room => room.id === targetRoomId) || initialRoom;

  const parsed = useMemo(() => {
    const width = parseDimension(draft.width, ROOM_LIMITS.minSide, ROOM_LIMITS.maxSide);
    const depth = parseDimension(draft.depth, ROOM_LIMITS.minSide, ROOM_LIMITS.maxSide);
    const height = parseDimension(draft.height, ROOM_LIMITS.minHeight, ROOM_LIMITS.maxHeight);
    const errors = { width: width.error, depth: depth.error, height: height.error };
    const valid = !width.error && !depth.error && !height.error;
    return {
      errors,
      valid,
      values: valid ? { width: width.value, depth: depth.value, height: height.value } : null,
    };
  }, [draft]);

  const matchedPreset = parsed.valid
    ? findRoomPreset(parsed.values.width, parsed.values.depth, parsed.values.height)
    : null;
  const previewName = draft.name.trim() || matchedPreset?.name || 'Custom Room';

  const impact = useMemo(() => {
    if (!parsed.valid || !targetRoom) return null;
    return getRoomChangeImpact(
      furniture,
      rooms,
      targetRoom.id,
      parsed.values.width,
      parsed.values.depth
    );
  }, [furniture, rooms, targetRoom, parsed]);

  const bounds = useMemo(() => getRoomsBounds(rooms), [rooms]);
  const totalArea = useMemo(() => getTotalFloorArea(rooms), [rooms]);

  const selectRoomForEdit = (room) => {
    setTargetRoomId(room.id);
    setDraft(draftFromRoom(room));
    setActiveRoom(room.id);
  };

  const selectPreset = (preset) => {
    setDraft(prev => ({
      ...prev,
      width: String(preset.width),
      depth: String(preset.height),
      height: String(preset.height3D),
      name: !prev.name.trim() || ROOM_PRESETS.some(p => p.name === prev.name.trim())
        ? preset.name
        : prev.name,
    }));
  };

  const updateField = (key, value) => {
    setDraft(prev => ({ ...prev, [key]: value }));
  };

  const resetToCurrent = () => {
    if (targetRoom) setDraft(draftFromRoom(targetRoom));
  };

  const handleApply = () => {
    if (!parsed.valid || !targetRoom) return;
    setRoomDimensions(
      parsed.values.width,
      parsed.values.depth,
      parsed.values.height,
      previewName,
      targetRoom.id
    );
    onHide();
  };

  const handleRemove = (room) => {
    if (rooms.length <= 1) return;
    removeRoom(room.id);
    const remaining = rooms.filter(item => item.id !== room.id);
    const next = remaining.find(item => item.id === activeRoomId) || remaining[0];
    if (next) {
      setTargetRoomId(next.id);
      setDraft(draftFromRoom(next));
    }
  };

  const handleAddRoom = () => {
    const preset = ROOM_PRESETS.find(p => p.name === addPreset);
    const active = getActiveRoom(rooms, activeRoomId) || rooms[0];
    const options = preset
      ? { width: preset.width, depth: preset.height, height: preset.height3D, name: preset.name }
      : active
        ? { width: active.width, depth: active.depth, height: active.height, name: active.name }
        : {};
    addRoom(addDirection, options);
    onHide();
  };

  const area = parsed.valid
    ? (parsed.values.width * parsed.values.depth) / 10000
    : null;
  const volume = parsed.valid
    ? (parsed.values.width * parsed.values.depth * parsed.values.height) / 1000000
    : null;

  let impactMessage = '';
  let impactVariant = 'info';
  if (impact && (impact.moved > 0 || impact.shiftedRooms > 0)) {
    const parts = [];
    if (impact.moved > 0) {
      if (impact.tooLarge > 0) {
        impactVariant = 'warning';
        const tooLargeText = impact.tooLarge === 1
          ? '1 item is larger than the new room and will not fit completely.'
          : `${impact.tooLarge} items are larger than the new room and will not fit completely.`;
        const others = impact.moved - impact.tooLarge;
        const othersText = others > 0
          ? ` ${others} more ${others === 1 ? 'item' : 'items'} will be moved inside the new bounds.`
          : '';
        parts.push(`${tooLargeText}${othersText}`);
      } else {
        parts.push(impact.moved === 1
          ? '1 item is outside the new floor bounds and will be moved inside.'
          : `${impact.moved} items are outside the new floor bounds and will be moved inside.`);
      }
    }
    if (impact.shiftedRooms > 0) {
      parts.push(impact.shiftedRooms === 1
        ? '1 neighbouring room will be shifted to make room.'
        : `${impact.shiftedRooms} neighbouring rooms will be shifted to make room.`);
    }
    impactMessage = parts.join(' ');
  }

  return (
    <Modal show={show} onHide={onHide} centered size="lg" className="room-modal">
      <Modal.Header closeButton>
        <Modal.Title>🏠 Rooms &amp; Layout</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {/* Layout summary */}
        <div className="room-stats mb-4">
          <div className="room-stat">
            <span className="room-stat-label">Rooms</span>
            <span className="room-stat-value">{rooms.length}</span>
          </div>
          <div className="room-stat">
            <span className="room-stat-label">Total floor area</span>
            <span className="room-stat-value">{totalArea.toFixed(2)} m²</span>
          </div>
          <div className="room-stat">
            <span className="room-stat-label">Layout size</span>
            <span className="room-stat-value">{bounds.width} × {bounds.depth} cm</span>
          </div>
        </div>

        {/* Room list */}
        <div className="d-flex flex-wrap justify-content-between align-items-baseline gap-2 mb-2">
          <h6 className="mb-0">Rooms</h6>
          <span className="small text-muted">Pick a room to edit it on the floor plan</span>
        </div>
        <div className="room-list mb-4">
          {rooms.map((room) => {
            const isTarget = room.id === targetRoom?.id;
            const isActive = room.id === activeRoomId;
            return (
              <div
                key={room.id}
                className={`room-list-card${isTarget ? ' active' : ''}`}
                data-room-card={room.id}
              >
                <button
                  type="button"
                  className="room-list-main"
                  onClick={() => selectRoomForEdit(room)}
                  aria-pressed={isTarget}
                >
                  <span className="d-flex align-items-center gap-2 flex-wrap">
                    <span className="fw-semibold">{room.name}</span>
                    {isActive && <Badge bg="primary">Active</Badge>}
                    {isTarget && !isActive && <Badge bg="secondary">Editing</Badge>}
                  </span>
                  <span className="small text-muted">
                    {room.width} × {room.depth} × {room.height} cm · {((room.width * room.depth) / 10000).toFixed(2)} m²
                  </span>
                  <span className="small text-muted">
                    Position: x {room.x}, y {room.y}
                  </span>
                </button>
                <Button
                  variant="outline-danger"
                  size="sm"
                  className="room-list-remove"
                  disabled={rooms.length <= 1}
                  onClick={() => handleRemove(room)}
                  title={rooms.length <= 1
                    ? 'At least one room is required'
                    : 'Remove this room and the furniture inside it'}
                  aria-label={`Remove room ${room.name}`}
                >
                  🗑️
                </Button>
              </div>
            );
          })}
        </div>

        {/* Edit the selected room */}
        {targetRoom && (
          <>
            <div className="d-flex flex-wrap justify-content-between align-items-baseline gap-2 mb-2">
              <h6 className="mb-0">Edit: {targetRoom.name}</h6>
              <span className="small text-muted">Pick a preset, then adjust the dimensions if needed</span>
            </div>

            <Form.Group className="mb-3">
              <Form.Label className="fw-semibold small mb-1">Room name</Form.Label>
              <Form.Control
                type="text"
                value={draft.name}
                maxLength={40}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder={matchedPreset?.name || 'Custom Room'}
                aria-label="Room name"
              />
            </Form.Group>

            <div className="room-preset-grid mb-4">
              {ROOM_PRESETS.map((preset) => {
                const active = matchedPreset?.name === preset.name;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    className={`room-preset-card${active ? ' active' : ''}`}
                    onClick={() => selectPreset(preset)}
                    aria-pressed={active}
                  >
                    <span className="d-flex justify-content-between align-items-center w-100 gap-2">
                      <span className="fw-semibold">{preset.name}</span>
                      {active && <span className="badge bg-primary">Selected</span>}
                    </span>
                    <span className="small text-muted">
                      {preset.width} × {preset.height} × {preset.height3D} cm
                    </span>
                    <span className="small text-muted">
                      {((preset.width * preset.height) / 10000).toFixed(2)} m² floor
                    </span>
                  </button>
                );
              })}
            </div>

            <h6 className="mb-2">Dimensions</h6>
            <Row className="g-3">
              {DIMENSION_FIELDS.map((field) => (
                <Col key={field.key} md={4}>
                  <Form.Group>
                    <Form.Label className="fw-semibold small mb-1">
                      {field.label} (cm)
                    </Form.Label>
                    <InputGroup hasValidation>
                      <Form.Control
                        type="number"
                        min={field.min}
                        max={field.max}
                        step={1}
                        value={draft[field.key]}
                        onChange={(e) => updateField(field.key, e.target.value)}
                        isInvalid={!!parsed.errors[field.key]}
                        aria-label={`${field.label} in centimetres`}
                      />
                      <InputGroup.Text>cm</InputGroup.Text>
                      <Form.Control.Feedback type="invalid">
                        {parsed.errors[field.key]}
                      </Form.Control.Feedback>
                    </InputGroup>
                    <Form.Text className="text-muted d-block">
                      {field.hint} · {field.min}–{field.max} cm
                    </Form.Text>
                  </Form.Group>
                </Col>
              ))}
            </Row>

            <div className="room-stats mt-3">
              <div className="room-stat">
                <span className="room-stat-label">Room name</span>
                <span className="room-stat-value">{previewName}</span>
              </div>
              <div className="room-stat">
                <span className="room-stat-label">Floor area</span>
                <span className="room-stat-value">{area !== null ? `${area.toFixed(2)} m²` : '—'}</span>
              </div>
              <div className="room-stat">
                <span className="room-stat-label">Volume</span>
                <span className="room-stat-value">{volume !== null ? `${volume.toFixed(1)} m³` : '—'}</span>
              </div>
            </div>

            {impactMessage && (
              <Alert variant={impactVariant} className="mt-3 mb-0 py-2 small">
                {impactMessage}
              </Alert>
            )}
          </>
        )}

        {/* Add a new room next to the current layout */}
        <hr className="my-4" />
        <div className="d-flex flex-wrap justify-content-between align-items-baseline gap-2 mb-2">
          <h6 className="mb-0">Add a room</h6>
          <span className="small text-muted">The new room is attached to the edge of the layout</span>
        </div>
        <Row className="g-3 align-items-end">
          <Col md={5}>
            <Form.Group>
              <Form.Label className="fw-semibold small mb-1">Size</Form.Label>
              <Form.Select
                value={addPreset}
                onChange={(e) => setAddPreset(e.target.value)}
                aria-label="New room size"
              >
                <option value="same">
                  Same as active room
                  {initialRoom ? ` (${initialRoom.width} × ${initialRoom.depth} × ${initialRoom.height})` : ''}
                </option>
                {ROOM_PRESETS.map((preset) => (
                  <option key={preset.name} value={preset.name}>
                    {preset.name} ({preset.width} × {preset.height} × {preset.height3D} cm)
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={4}>
            <Form.Group>
              <Form.Label className="fw-semibold small mb-1">Attach to</Form.Label>
              <div className="room-direction-group" role="group" aria-label="Attach new room to">
                {ROOM_DIRECTIONS.map((direction) => (
                  <Button
                    key={direction.key}
                    type="button"
                    size="sm"
                    variant={addDirection === direction.key ? 'primary' : 'outline-secondary'}
                    onClick={() => setAddDirection(direction.key)}
                    aria-pressed={addDirection === direction.key}
                    title={`Add room to the ${direction.label.toLowerCase()}`}
                  >
                    {direction.icon} {direction.label}
                  </Button>
                ))}
              </div>
            </Form.Group>
          </Col>
          <Col md={3} className="d-grid">
            <Button variant="success" onClick={handleAddRoom}>
              ➕ Add room
            </Button>
          </Col>
        </Row>

        <hr className="my-4" />
        <div className="d-flex flex-wrap justify-content-between align-items-baseline gap-2 mb-2">
          <h6 className="mb-0">Grid &amp; Alignment Settings</h6>
          <span className="small text-muted">Applies to dragging and dropping furniture in 2D and 3D</span>
        </div>
        <Row className="g-3 align-items-center">
          <Col md={6}>
            <Form.Check
              type="switch"
              id="room-modal-snap-to-grid"
              label="Enable snap to grid"
              checked={snapToGrid}
              onChange={(e) => setSnapToGrid(e.target.checked)}
            />
          </Col>
          <Col md={6}>
            <Form.Group controlId="room-modal-grid-size" className="d-flex align-items-center gap-2">
              <Form.Label className="small fw-semibold mb-0 text-nowrap">Grid spacing</Form.Label>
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
            </Form.Group>
          </Col>
        </Row>
      </Modal.Body>

      <Modal.Footer className="justify-content-between flex-wrap gap-2">
        <span className="small text-muted">
          {targetRoom
            ? `Current: ${targetRoom.name} · ${targetRoom.width} × ${targetRoom.depth} × ${targetRoom.height} cm`
            : ''}
        </span>
        <span className="d-flex gap-2">
          <Button variant="outline-secondary" size="sm" onClick={resetToCurrent}>
            Reset
          </Button>
          <Button variant="secondary" size="sm" onClick={onHide}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleApply} disabled={!parsed.valid || !targetRoom}>
            Apply
          </Button>
        </span>
      </Modal.Footer>
    </Modal>
  );
}

export default RoomEditor;
