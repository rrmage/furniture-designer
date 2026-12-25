import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { OrbitControls, Grid, PerspectiveCamera } from '@react-three/drei';
import { useStore } from '../store/useStore';
import Room2D from './Room2D';
import Furniture3D from './Furniture3D';
import { Button } from 'react-bootstrap';
import { useRef, useEffect, useCallback, useMemo, useState } from 'react';
import * as THREE from 'three';
import RoomEditor from './RoomEditor';
import CollisionWarning from './CollisionWarning';
import { findDragCollisions } from '../utils/collisions';
import { getActiveRoom, getRoomsBounds } from '../utils/rooms';

// True when the given side of a room is completely shared with other rooms,
// so no wall should be drawn there (rooms open into each other).
function isSideShared(rooms, room, side) {
  const horizontal = side === 'left' || side === 'right';
  const edge = side === 'left'
    ? room.x
    : side === 'right'
      ? room.x + room.width
      : side === 'top'
        ? room.y
        : room.y + room.depth;
  const start = horizontal ? room.y : room.x;
  const end = horizontal ? room.y + room.depth : room.x + room.width;

  const intervals = [];
  for (const other of rooms) {
    if (other.id === room.id) continue;
    let adjacent = false;
    let oStart = 0;
    let oEnd = 0;
    if (side === 'left') {
      adjacent = Math.abs(other.x + other.width - edge) < 0.5;
      oStart = other.y;
      oEnd = other.y + other.depth;
    } else if (side === 'right') {
      adjacent = Math.abs(other.x - edge) < 0.5;
      oStart = other.y;
      oEnd = other.y + other.depth;
    } else if (side === 'top') {
      adjacent = Math.abs(other.y + other.depth - edge) < 0.5;
      oStart = other.x;
      oEnd = other.x + other.width;
    } else {
      adjacent = Math.abs(other.y - edge) < 0.5;
      oStart = other.x;
      oEnd = other.x + other.width;
    }
    if (!adjacent) continue;
    const from = Math.max(start, oStart);
    const to = Math.min(end, oEnd);
    if (to - from > 0.5) intervals.push([from, to]);
  }
  if (intervals.length === 0) return false;

  intervals.sort((a, b) => a[0] - b[0]);
  let covered = start;
  for (const [from, to] of intervals) {
    if (from > covered + 0.5) return false;
    covered = Math.max(covered, to);
    if (covered >= end - 0.5) return true;
  }
  return covered >= end - 0.5;
}

function DragController() {
  const { camera, gl } = useThree();
  const isDragging = useRef(false);
  const draggedItem = useRef(null);
  const dragOffset = useRef({ x: 0, z: 0 });
  const raycaster = useRef(new THREE.Raycaster());
  const mouse = useRef(new THREE.Vector2());
  const floorPlane = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));

  const updateMousePosition = useCallback((clientX, clientY) => {
    const rect = gl.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    mouse.current.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    mouse.current.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }, [gl]);

  const getFloorPoint = useCallback((clientX, clientY) => {
    updateMousePosition(clientX, clientY);
    raycaster.current.setFromCamera(mouse.current, camera);
    const point = new THREE.Vector3();
    return raycaster.current.ray.intersectPlane(floorPlane.current, point) ? point : null;
  }, [camera, updateMousePosition]);

  const getFurnitureFromObject = useCallback((object) => {
    let current = object;
    while (current) {
      if (current.userData?.itemId) {
        return useStore.getState().furniture.find(f => f.id === current.userData.itemId) || null;
      }
      current = current.parent;
    }
    return null;
  }, []);

  const handlePointerDown = useCallback((e) => {
    const state = useStore.getState();
    if (!state.editMode) return;

    const item = getFurnitureFromObject(e.object);
    if (!item) return;

    const multiSelect = e.shiftKey || e.ctrlKey || e.metaKey;
    if (!multiSelect) {
      state.selectFurniture(item.id);
    }

    isDragging.current = true;
    draggedItem.current = item;
    // All live moves until pointerup become one history entry.
    state.beginMove(item.id);

    const point = getFloorPoint(e.clientX, e.clientY);
    if (point) {
      dragOffset.current = {
        x: point.x - item.x,
        z: point.z - item.y,
      };
    }

    gl.domElement.style.cursor = 'grabbing';
  }, [getFurnitureFromObject, getFloorPoint, gl]);

  // Expose the pointer down handler for Furniture3D meshes
  useEffect(() => {
    window.__onFurniturePointerDown = handlePointerDown;
    return () => {
      delete window.__onFurniturePointerDown;
    };
  }, [handlePointerDown]);

  // Expose a screen -> floor point helper for drag & drop placement
  useEffect(() => {
    window.__screenToFloor = (clientX, clientY) => {
      const point = getFloorPoint(clientX, clientY);
      return point ? { x: point.x, y: point.z } : null;
    };
    return () => {
      delete window.__screenToFloor;
    };
  }, [getFloorPoint]);

  // Track pointer moves and releases on the whole window so dragging
  // continues even when the cursor leaves the furniture or the canvas.
  useEffect(() => {
    const dom = gl.domElement;

    const handleMove = (event) => {
      if (!isDragging.current) return;
      updateMousePosition(event.clientX, event.clientY);
    };

    const stopDrag = () => {
      if (!isDragging.current) return;
      isDragging.current = false;
      draggedItem.current = null;
      dom.style.cursor = 'default';
      useStore.getState().endMove();
    };

    dom.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
    window.addEventListener('blur', stopDrag);

    return () => {
      dom.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', stopDrag);
      window.removeEventListener('pointercancel', stopDrag);
      window.removeEventListener('blur', stopDrag);
      if (isDragging.current) {
        isDragging.current = false;
        draggedItem.current = null;
        dom.style.cursor = 'default';
        useStore.getState().endMove();
      }
    };
  }, [gl, updateMousePosition]);

  useFrame(() => {
    if (!isDragging.current || !draggedItem.current) return;

    raycaster.current.setFromCamera(mouse.current, camera);
    const intersectPoint = new THREE.Vector3();

    if (raycaster.current.ray.intersectPlane(floorPlane.current, intersectPoint)) {
      useStore.getState().moveFurniture(
        draggedItem.current.id,
        intersectPoint.x - dragOffset.current.x,
        intersectPoint.z - dragOffset.current.z
      );
    }
  });

  return null;
}

function CameraRig({ bounds, editMode }) {
  const { camera, size } = useThree();
  const controlsRef = useRef();
  const { minX, minY, maxX, maxY, width, depth, height } = bounds;

  useEffect(() => {
    const cx = (minX + maxX) / 2;
    const cz = (minY + maxY) / 2;
    const cy = height / 2;

    // Frame the whole layout (every room) from a raised front angle so the
    // interior stays visible through the translucent walls. The distance is
    // the smallest one that keeps all 8 corners of the layout's bounding box
    // inside the viewport.
    const pitch = THREE.MathUtils.degToRad(36);
    const sinP = Math.sin(pitch);
    const cosP = Math.cos(pitch);
    const vFov = THREE.MathUtils.degToRad(camera.fov || 50);
    const aspect = camera.aspect || 1;
    const tanV = Math.tan(vFov / 2);
    const tanH = tanV * aspect;
    const margin = 1.06;
    let distance = 0;
    for (const x of [minX, maxX]) {
      for (const y of [0, height]) {
        for (const z of [minY, maxY]) {
          const dx = x - cx;
          const dy = y - cy;
          const dz = z - cz;
          const up = dy * cosP - dz * sinP;
          const need = Math.max(Math.abs(up) / tanV, Math.abs(dx) / tanH) * margin;
          distance = Math.max(distance, dy * sinP + dz * cosP + need);
        }
      }
    }
    distance = Math.max(distance, 120);

    camera.position.set(
      cx,
      cy + distance * sinP,
      cz + distance * cosP
    );
    camera.lookAt(cx, cy, cz);
    camera.updateProjectionMatrix();

    if (controlsRef.current) {
      controlsRef.current.target.set(cx, cy, cz);
      controlsRef.current.update();
    }
  }, [minX, minY, maxX, maxY, width, depth, height, camera, size.width, size.height]);

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={!editMode}
      enableRotate={!editMode}
      enableZoom={!editMode}
      minDistance={80}
      maxDistance={Math.max(3000, Math.max(width, depth) * 6)}
      minPolarAngle={0.15}
      maxPolarAngle={Math.PI / 2 - 0.02}
    />
  );
}

function SceneLighting({ bounds, rooms, span, lightingMode, shadowsEnabled }) {
  const { gl, scene } = useThree();
  const keyLightRef = useRef();
  const targetObj = useMemo(() => new THREE.Object3D(), []);
  const isEvening = lightingMode === 'evening';

  const shadowHalf = Math.max(bounds.width, bounds.depth) * 0.85 + 120;
  const shadowFar = Math.max(4000, span * 8);

  useEffect(() => {
    targetObj.position.set(bounds.centerX, 0, bounds.centerY);
    targetObj.updateMatrixWorld();
    if (keyLightRef.current) {
      keyLightRef.current.target = targetObj;
      keyLightRef.current.shadow?.camera?.updateProjectionMatrix();
    }
  }, [targetObj, bounds.centerX, bounds.centerY, shadowHalf, shadowFar]);

  useEffect(() => {
    gl.shadowMap.enabled = shadowsEnabled;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.shadowMap.needsUpdate = true;
    scene.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((mat) => { mat.needsUpdate = true; });
        } else {
          obj.material.needsUpdate = true;
        }
      }
    });
  }, [gl, scene, shadowsEnabled, lightingMode]);

  const bgColor = isEvening ? '#1c2333' : '#e6ebf0';
  const keyPosition = isEvening
    ? [bounds.centerX - span * 0.72, bounds.height * 1.55 + span * 0.22, bounds.maxY + span * 0.55]
    : [bounds.centerX + span * 0.65, bounds.height * 2.4 + span * 0.35, bounds.maxY + span * 0.65];

  return (
    <>
      <color attach="background" args={[bgColor]} />
      {isEvening && (
        <fog attach="fog" args={[bgColor, span * 3.5, span * 12]} />
      )}
      <primitive object={targetObj} />

      <hemisphereLight
        args={isEvening ? ['#6c84b8', '#3f352e', 0.45] : ['#ffffff', '#9a8f80', 1.05]}
      />
      <ambientLight
        color={isEvening ? '#6d82b5' : '#fffdf8'}
        intensity={isEvening ? (shadowsEnabled ? 0.18 : 0.32) : (shadowsEnabled ? 0.28 : 0.42)}
      />

      <directionalLight
        ref={keyLightRef}
        position={keyPosition}
        color={isEvening ? '#9ab6eb' : '#fff7e8'}
        intensity={isEvening ? 0.95 : 1.55}
        castShadow={shadowsEnabled}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={10}
        shadow-camera-far={shadowFar}
        shadow-camera-left={-shadowHalf}
        shadow-camera-right={shadowHalf}
        shadow-camera-top={shadowHalf}
        shadow-camera-bottom={-shadowHalf}
        shadow-bias={-0.0004}
        shadow-normalBias={1.2}
        shadow-radius={3}
      />

      {/* Soft opposite fill light so shadowed faces retain detail */}
      <directionalLight
        position={[
          bounds.centerX + (isEvening ? span * 0.55 : -span * 0.55),
          bounds.height * 1.4,
          bounds.minY - span * 0.45,
        ]}
        color={isEvening ? '#ffbe82' : '#cfe0f5'}
        intensity={isEvening ? 0.28 : 0.32}
      />

      {/* Warm interior ceiling lights in each room during evening mode */}
      {isEvening && rooms.map((room) => (
        <pointLight
          key={`evening-light-${room.id}`}
          position={[room.x + room.width / 2, room.height * 0.88, room.y + room.depth / 2]}
          color="#ffcf91"
          intensity={0.72}
          distance={Math.max(room.width, room.depth) * 1.45}
          decay={0}
        />
      ))}
    </>
  );
}

function Editor() {
  const {
    viewMode, rooms, activeRoomId, furniture,
    selectFurniture, clearSelection, selectedId, selectedIds,
    getTotalPrice, renderMode, setRenderMode, editMode, setEditMode, addFurniture,
    measureMode, setMeasureMode, draggingIds,
    lightingMode, setLightingMode, shadowsEnabled, setShadowsEnabled,
  } = useStore();
  const totalPrice = getTotalPrice();
  const canvasRef = useRef(null);
  const [showRoomEditor, setShowRoomEditor] = useState(false);

  const bounds = useMemo(() => getRoomsBounds(rooms), [rooms]);
  const activeRoom = getActiveRoom(rooms, activeRoomId) || rooms[0];

  // Live overlap warnings for the item(s) being dragged (2D and 3D).
  const collisions = useMemo(
    () => findDragCollisions(furniture, draggingIds),
    [furniture, draggingIds]
  );

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDrop = (e) => {
    e.preventDefault();

    const data = e.dataTransfer.getData('application/json');
    if (!data) return;

    try {
      const draggedItem = JSON.parse(data);

      // Project the drop point onto the 3D floor. If the cursor is above the
      // horizon (no floor under it), place the item in the active room centre.
      let pos = null;
      if (viewMode === '3d') {
        if (typeof window.__screenToFloor === 'function') {
          pos = window.__screenToFloor(e.clientX, e.clientY);
        }
        if (!pos && activeRoom) {
          pos = { x: activeRoom.x + activeRoom.width / 2, y: activeRoom.y + activeRoom.depth / 2 };
        }
      }
      if (!pos && canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        pos = {
          x: bounds.minX + ((e.clientX - rect.left) / rect.width) * bounds.width,
          y: bounds.minY + ((e.clientY - rect.top) / rect.height) * bounds.depth,
        };
      }
      if (!pos) return;

      addFurniture({
        ...draggedItem,
        x: pos.x - draggedItem.width / 2,
        y: pos.y - draggedItem.depth / 2,
        rotation: { x: 0, y: 0, z: 0 },
      });
    } catch (err) {
      console.error('❌ Failed to parse dropped item:', err);
    }
  };

  const span = Math.max(bounds.width, bounds.depth, bounds.height);

  return (
    <div className="editor-area">
      <div className="toolbar">
        <button
          type="button"
          className="room-summary"
          onClick={() => setShowRoomEditor(true)}
          title="Edit rooms, dimensions and presets"
          aria-label="Edit rooms, dimensions and presets"
        >
          <span>
            🏠 {activeRoom?.name || 'Room'}: {activeRoom?.width} × {activeRoom?.depth} × {activeRoom?.height} cm
            {rooms.length > 1 && (
              <span className="room-summary-extra">
                {' '}· {rooms.length} rooms · layout {bounds.width} × {bounds.depth} cm
              </span>
            )}
          </span>
          <span className="room-summary-edit" aria-hidden="true">✏️</span>
        </button>
        <span className="text-muted small text-nowrap ms-auto">
          Items: {furniture.length}
        </span>
        <span className="text-muted small fw-bold text-primary text-nowrap ms-3">
          💰 Total: ${totalPrice.toFixed(2)}
        </span>
        <div className="ms-3 d-flex gap-1 flex-wrap">
          <Button
            variant={renderMode === 'schematic' ? 'outline-primary' : 'outline-secondary'}
            size="sm"
            onClick={() => setRenderMode('schematic')}
          >
            📐 Schematic
          </Button>
          <Button
            variant={renderMode === 'realistic' ? 'outline-primary' : 'outline-secondary'}
            size="sm"
            onClick={() => setRenderMode('realistic')}
          >
            ✨ Realistic
          </Button>
          <Button
            variant={editMode ? 'warning' : 'outline-secondary'}
            size="sm"
            onClick={() => setEditMode(!editMode)}
            title={editMode ? 'Drag items to move them' : 'Enable to drag and group items'}
          >
            ✏️ {editMode ? 'Edit Mode' : 'View Mode'}
          </Button>
          <Button
            variant={measureMode ? 'info' : 'outline-secondary'}
            size="sm"
            onClick={() => setMeasureMode(!measureMode)}
            title="Ruler and furniture distance tools (opens the 2D floor plan)"
          >
            📏 Measure
          </Button>
          <Button
            variant={lightingMode === 'evening' ? 'dark' : 'outline-secondary'}
            size="sm"
            onClick={() => setLightingMode(lightingMode === 'day' ? 'evening' : 'day')}
            aria-pressed={lightingMode === 'evening'}
            title={lightingMode === 'day' ? 'Switch to evening ambient lighting' : 'Switch to daylight ambient lighting'}
          >
            {lightingMode === 'day' ? '☀️ Day' : '🌙 Evening'}
          </Button>
          <Button
            variant={shadowsEnabled ? 'secondary' : 'outline-secondary'}
            size="sm"
            onClick={() => setShadowsEnabled(!shadowsEnabled)}
            aria-pressed={shadowsEnabled}
            title={shadowsEnabled ? 'Turn shadows off' : 'Turn shadows on'}
          >
            {shadowsEnabled ? 'Shadows On' : 'Shadows Off'}
          </Button>
        </div>
      </div>

      <div
        className="canvas-container"
        id="canvas-container"
        ref={canvasRef}
        role="region"
        aria-label="Floor plan canvas"
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {viewMode === '2d' ? (
          <Room2D />
        ) : (
          <Canvas
            shadows="soft"
            style={{ width: '100%', height: '100%' }}
            gl={{ preserveDrawingBuffer: true, antialias: true }}
            onPointerMissed={() => clearSelection()}
          >
            <PerspectiveCamera makeDefault fov={50} near={10} far={30000} position={[250, 320, 720]} />

            <SceneLighting
              bounds={bounds}
              rooms={rooms}
              span={span}
              lightingMode={lightingMode}
              shadowsEnabled={shadowsEnabled}
            />

            {/* Surrounding ground (fills the space around the rooms) */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[bounds.centerX, -0.5, bounds.centerY]} receiveShadow>
              <planeGeometry args={[span * 24, span * 24]} />
              <meshStandardMaterial color={lightingMode === 'evening' ? '#2c3342' : '#cfc8ba'} />
            </mesh>

            {/* Floors, grids and exterior walls of every room */}
            {rooms.map((room) => {
              const cx = room.x + room.width / 2;
              const cz = room.y + room.depth / 2;
              const isActive = room.id === activeRoomId;
              const wallColor = lightingMode === 'evening' ? '#c9c1b6' : '#e8e4dc';
              const floorColor = lightingMode === 'evening'
                ? (isActive && rooms.length > 1 ? '#dbd0bf' : '#cfc3b1')
                : (isActive && rooms.length > 1 ? '#f5f0e6' : '#efe9df');
              return (
                <group key={room.id} name={`room-${room.id}`}>
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, cz]} receiveShadow>
                    <planeGeometry args={[room.width, room.depth]} />
                    <meshStandardMaterial color={floorColor} />
                  </mesh>

                  <Grid
                    position={[cx, 0.1, cz]}
                    args={[room.width, room.depth]}
                    cellSize={10}
                    cellThickness={0.5}
                    cellColor={lightingMode === 'evening' ? '#857d72' : '#c9c1b3'}
                    sectionSize={50}
                    sectionThickness={1}
                    sectionColor={lightingMode === 'evening' ? '#aba193' : '#9e9485'}
                    fadeDistance={span * 8}
                  />

                  {!isSideShared(rooms, room, 'left') && (
                    <mesh position={[room.x, room.height / 2, cz]} receiveShadow>
                      <boxGeometry args={[10, room.height, room.depth]} />
                      <meshStandardMaterial color={wallColor} transparent opacity={0.35} depthWrite={false} />
                    </mesh>
                  )}
                  {!isSideShared(rooms, room, 'right') && (
                    <mesh position={[room.x + room.width, room.height / 2, cz]} receiveShadow>
                      <boxGeometry args={[10, room.height, room.depth]} />
                      <meshStandardMaterial color={wallColor} transparent opacity={0.35} depthWrite={false} />
                    </mesh>
                  )}
                  {!isSideShared(rooms, room, 'top') && (
                    <mesh position={[cx, room.height / 2, room.y]} receiveShadow>
                      <boxGeometry args={[room.width, room.height, 10]} />
                      <meshStandardMaterial color={wallColor} transparent opacity={0.35} depthWrite={false} />
                    </mesh>
                  )}
                  {!isSideShared(rooms, room, 'bottom') && (
                    <mesh position={[cx, room.height / 2, room.y + room.depth]} receiveShadow>
                      <boxGeometry args={[room.width, room.height, 10]} />
                      <meshStandardMaterial color={wallColor} transparent opacity={0.35} depthWrite={false} />
                    </mesh>
                  )}
                </group>
              );
            })}

            <CameraRig bounds={bounds} editMode={editMode} />

            <DragController />

            {/* Furniture */}
            {furniture.map((item) => (
              <Furniture3D
                key={item.id}
                item={item}
                isSelected={selectedIds.includes(item.id) || item.id === selectedId}
                isColliding={collisions.collidingIds.has(item.id)}
                onClick={() => selectFurniture(item.id)}
              />
            ))}
          </Canvas>
        )}

        <CollisionWarning collisions={collisions} />
      </div>

      {showRoomEditor && (
        <RoomEditor show={showRoomEditor} onHide={() => setShowRoomEditor(false)} />
      )}
    </div>
  );
}

export default Editor;
