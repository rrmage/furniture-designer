import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { OrbitControls, Grid, PerspectiveCamera, Environment, Lightformer, Edges } from '@react-three/drei';
import { useStore } from '../store/useStore';
import Room2D from './Room2D';
import Furniture3D from './Furniture3D';
import { Button } from 'react-bootstrap';
import { useRef, useEffect, useCallback, useMemo, useState } from 'react';
import * as THREE from 'three';
import RoomEditor from './RoomEditor';
import CollisionWarning from './CollisionWarning';
import ARVRModal from './ARVRModal';
import { findDragCollisions } from '../utils/collisions';
import { getActiveRoom, getRoomsBounds } from '../utils/rooms';
import { getFloorTextures, getWallTexture } from '../utils/textures';
import { exportSceneToGLB, exportSceneToUSDZ } from '../utils/arExport';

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
    if (!state.editMode || state.walkthroughMode) return;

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
      const state = useStore.getState();
      let nextX = intersectPoint.x - dragOffset.current.x;
      let nextZ = intersectPoint.z - dragOffset.current.z;
      if (state.snapToGrid && state.gridSize > 0) {
        nextX = Math.round(nextX / state.gridSize) * state.gridSize;
        nextZ = Math.round(nextZ / state.gridSize) * state.gridSize;
      }
      state.moveFurniture(draggedItem.current.id, nextX, nextZ);
    }
  });

  return null;
}

function WalkthroughController({ bounds, rooms, activeRoomId, eyeHeight, onHeightChange, onExit }) {
  const { camera, gl } = useThree();
  const keysRef = useRef({});
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0 });
  const yawRef = useRef(0);
  const pitchRef = useRef(0);
  const onExitRef = useRef(onExit);
  const onHeightChangeRef = useRef(onHeightChange);
  onExitRef.current = onExit;
  onHeightChangeRef.current = onHeightChange;

  // Place camera inside the active room at eye level when entering or teleporting.
  useEffect(() => {
    const room = getActiveRoom(rooms, activeRoomId) || rooms[0];
    if (!room) return;
    const cx = room.x + room.width / 2;
    const cz = room.y + room.depth * 0.72;
    camera.rotation.order = 'YXZ';
    camera.position.set(cx, eyeHeight, cz);
    yawRef.current = 0;
    pitchRef.current = 0;
    camera.rotation.set(0, 0, 0, 'YXZ');
    camera.updateProjectionMatrix();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoomId]);

  useEffect(() => {
    camera.position.y = eyeHeight;
  }, [camera, eyeHeight]);

  useEffect(() => {
    const dom = gl.domElement;
    dom.style.cursor = 'grab';

    const onPointerDown = (e) => {
      if (e.button !== 0) return;
      dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
      dom.style.cursor = 'grabbing';
    };

    const onPointerMove = (e) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      yawRef.current -= dx * 0.0045;
      pitchRef.current = THREE.MathUtils.clamp(
        pitchRef.current - dy * 0.004,
        -THREE.MathUtils.degToRad(78),
        THREE.MathUtils.degToRad(78)
      );
      camera.rotation.set(pitchRef.current, yawRef.current, 0, 'YXZ');
    };

    const onPointerUp = () => {
      dragRef.current.active = false;
      dom.style.cursor = 'grab';
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onExitRef.current?.();
        return;
      }
      keysRef.current[e.code] = true;
    };

    const onKeyUp = (e) => {
      keysRef.current[e.code] = false;
    };

    const onBlur = () => {
      keysRef.current = {};
      dragRef.current.active = false;
      dom.style.cursor = 'grab';
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      dom.style.cursor = 'default';
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [gl, camera]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const keys = keysRef.current;
    const speed = 190 * dt; // ~1.9 m/s natural indoor walking speed

    let forward = 0;
    let strafe = 0;
    if (keys.KeyW || keys.ArrowUp) forward += 1;
    if (keys.KeyS || keys.ArrowDown) forward -= 1;
    if (keys.KeyD || keys.ArrowRight) strafe += 1;
    if (keys.KeyA || keys.ArrowLeft) strafe -= 1;

    if (forward !== 0 || strafe !== 0) {
      const sinY = Math.sin(yawRef.current);
      const cosY = Math.cos(yawRef.current);
      const len = Math.hypot(forward, strafe);
      const nf = forward / len;
      const ns = strafe / len;
      const moveX = (-sinY * nf + cosY * ns) * speed;
      const moveZ = (-cosY * nf - sinY * ns) * speed;
      const pad = 40;
      camera.position.x = THREE.MathUtils.clamp(camera.position.x + moveX, bounds.minX - pad, bounds.maxX + pad);
      camera.position.z = THREE.MathUtils.clamp(camera.position.z + moveZ, bounds.minY - pad, bounds.maxY + pad);
    }

    if (keys.KeyQ) {
      onHeightChangeRef.current?.(Math.max(80, camera.position.y - 80 * dt));
    } else if (keys.KeyE) {
      onHeightChangeRef.current?.(Math.min(220, camera.position.y + 80 * dt));
    }
  });

  return null;
}

function XRBridge({ exportRootRef, bounds, onXRStateChange }) {
  const { gl, scene } = useThree();
  const activeSessionRef = useRef(null);
  const boundsRef = useRef(bounds);
  const onXRStateChangeRef = useRef(onXRStateChange);
  boundsRef.current = bounds;
  onXRStateChangeRef.current = onXRStateChange;

  useEffect(() => {
    window.__exportRoomGLB = () => exportSceneToGLB(exportRootRef.current, boundsRef.current);
    window.__exportRoomUSDZ = () => exportSceneToUSDZ(exportRootRef.current, boundsRef.current);

    window.__startXRSession = async (mode = 'immersive-vr') => {
      if (!navigator.xr) {
        throw new Error('WebXR is not available in this browser.');
      }
      const supported = await navigator.xr.isSessionSupported(mode);
      if (!supported) {
        throw new Error(
          mode === 'immersive-ar'
            ? 'Live WebXR AR is not supported on this device. Try downloading .USDZ or .GLB instead.'
            : 'No WebXR VR headset detected. Try First-Person Walkthrough mode instead.'
        );
      }
      const session = await navigator.xr.requestSession(mode, {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
      });
      activeSessionRef.current = session;

      const root = exportRootRef.current;
      const currentBounds = boundsRef.current;
      const prevScale = root ? root.scale.clone() : null;
      const prevPos = root ? root.position.clone() : null;
      const prevBg = scene.background;
      const prevAlpha = gl.getClearAlpha();

      const restoreScene = () => {
        activeSessionRef.current = null;
        gl.xr.enabled = false;
        if (root && prevScale && prevPos) {
          root.scale.copy(prevScale);
          root.position.copy(prevPos);
        }
        scene.background = prevBg;
        gl.setClearAlpha(prevAlpha);
        onXRStateChangeRef.current?.(false, null);
      };

      gl.xr.enabled = true;
      if (root) {
        root.scale.setScalar(0.01);
        root.position.set(-currentBounds.centerX * 0.01, 0, -currentBounds.centerY * 0.01);
      }
      if (mode === 'immersive-ar') {
        scene.background = null;
        gl.setClearAlpha(0);
      }

      session.addEventListener('end', restoreScene);

      try {
        await gl.xr.setSession(session);
        onXRStateChangeRef.current?.(true, mode);
      } catch (err) {
        session.removeEventListener('end', restoreScene);
        restoreScene();
        await session.end().catch(() => {});
        throw err;
      }
    };

    return () => {
      delete window.__exportRoomGLB;
      delete window.__exportRoomUSDZ;
      delete window.__startXRSession;
      if (activeSessionRef.current) {
        activeSessionRef.current.end().catch(() => {});
        activeSessionRef.current = null;
      }
    };
  }, [gl, scene, exportRootRef]);

  return null;
}

function CameraRig({ bounds, editMode, walkthroughMode }) {
  const { camera, size } = useThree();
  const controlsRef = useRef();
  const { minX, minY, maxX, maxY, width, depth, height } = bounds;

  useEffect(() => {
    if (walkthroughMode) return;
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
  }, [minX, minY, maxX, maxY, width, depth, height, camera, size.width, size.height, walkthroughMode]);

  if (walkthroughMode) return null;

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

function SceneLighting({ bounds, rooms, span, lightingMode, shadowsEnabled, renderMode }) {
  const { gl, scene } = useThree();
  const keyLightRef = useRef();
  const targetObj = useMemo(() => new THREE.Object3D(), []);
  const isEvening = lightingMode === 'evening';
  const isRealistic = renderMode === 'realistic';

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
    gl.toneMapping = isRealistic ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    gl.toneMappingExposure = isRealistic ? (isEvening ? 1.12 : 1.05) : 1.0;
    scene.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((mat) => { mat.needsUpdate = true; });
        } else {
          obj.material.needsUpdate = true;
        }
      }
    });
  }, [gl, scene, shadowsEnabled, lightingMode, isRealistic, isEvening]);

  const bgColor = isEvening
    ? (isRealistic ? '#182030' : '#172030')
    : (isRealistic ? '#dde5ee' : '#f2f5f8');
  const keyPosition = isEvening
    ? [bounds.centerX - span * 0.72, bounds.height * 1.55 + span * 0.22, bounds.maxY + span * 0.55]
    : [bounds.centerX + span * 0.65, bounds.height * 2.4 + span * 0.35, bounds.maxY + span * 0.65];

  return (
    <>
      <color attach="background" args={[bgColor]} />
      {(isEvening || isRealistic) && (
        <fog attach="fog" args={[bgColor, span * (isEvening ? 3.5 : 5.5), span * 13]} />
      )}
      <primitive object={targetObj} />

      {/* Procedural studio softbox environment reflections in Realistic mode */}
      {isRealistic && (
        <Environment
          key={`env-${lightingMode}`}
          resolution={256}
          frames={1}
          environmentIntensity={isEvening ? 0.5 : 0.75}
        >
          {/* Overhead ceiling softbox */}
          <Lightformer
            form="rect"
            intensity={isEvening ? 1.1 : 2.2}
            color={isEvening ? '#ffd8a8' : '#fffdf8'}
            scale={[18, 18, 1]}
            position={[0, 10, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          {/* Cool window side light */}
          <Lightformer
            form="rect"
            intensity={isEvening ? 0.85 : 1.8}
            color={isEvening ? '#8aa8e6' : '#d6e7ff'}
            scale={[16, 8, 1]}
            position={[-10, 4, 8]}
            target={[0, 0, 0]}
          />
          {/* Warm opposite rim fill */}
          <Lightformer
            form="rect"
            intensity={isEvening ? 1.35 : 0.9}
            color={isEvening ? '#ffbe7d' : '#fff0dc'}
            scale={[14, 6, 1]}
            position={[10, 3, -6]}
            target={[0, 0, 0]}
          />
          {/* Ground bounce */}
          <Lightformer
            form="rect"
            intensity={isEvening ? 0.35 : 0.75}
            color={isEvening ? '#4a3d33' : '#c9b8a1'}
            scale={[30, 30, 1]}
            position={[0, -6, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          />
        </Environment>
      )}

      <hemisphereLight
        args={
          isEvening
            ? ['#6c84b8', '#3f352e', isRealistic ? 0.42 : 0.55]
            : ['#ffffff', isRealistic ? '#a3937e' : '#b8bec7', isRealistic ? 0.95 : 1.15]
        }
      />
      <ambientLight
        color={isEvening ? '#6d82b5' : '#fffdf8'}
        intensity={
          isEvening
            ? (shadowsEnabled ? (isRealistic ? 0.14 : 0.24) : 0.34)
            : (shadowsEnabled ? (isRealistic ? 0.22 : 0.38) : 0.46)
        }
      />

      <directionalLight
        ref={keyLightRef}
        position={keyPosition}
        color={isEvening ? '#9ab6eb' : (isRealistic ? '#fff5e4' : '#ffffff')}
        intensity={isEvening ? (isRealistic ? 1.0 : 0.85) : (isRealistic ? 1.65 : 1.25)}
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
        shadow-radius={isRealistic ? 3.5 : 2}
      />

      {/* Soft opposite fill light so shadowed faces retain detail */}
      <directionalLight
        position={[
          bounds.centerX + (isEvening ? span * 0.55 : -span * 0.55),
          bounds.height * 1.4,
          bounds.minY - span * 0.45,
        ]}
        color={isEvening ? '#ffbe82' : '#cfe0f5'}
        intensity={isEvening ? (isRealistic ? 0.35 : 0.25) : (isRealistic ? 0.38 : 0.28)}
      />

      {/* Warm interior ceiling lights in each room during evening mode */}
      {isEvening && rooms.map((room) => (
        <pointLight
          key={`evening-light-${room.id}`}
          position={[room.x + room.width / 2, room.height * 0.88, room.y + room.depth / 2]}
          color="#ffcf91"
          intensity={isRealistic ? 0.82 : 0.62}
          distance={Math.max(room.width, room.depth) * 1.5}
          decay={0}
        />
      ))}
    </>
  );
}

function Editor() {
  const {
    viewMode, setViewMode, rooms, activeRoomId, setActiveRoom, furniture,
    selectFurniture, clearSelection, selectedId, selectedIds,
    getTotalPrice, renderMode, setRenderMode, editMode, setEditMode, addFurniture,
    measureMode, setMeasureMode, draggingIds,
    lightingMode, setLightingMode, shadowsEnabled, setShadowsEnabled,
    snapToGrid, setSnapToGrid, gridSize,
    walkthroughMode, setWalkthroughMode, eyeHeight, setEyeHeight,
  } = useStore();
  const totalPrice = getTotalPrice();
  const canvasRef = useRef(null);
  const exportRootRef = useRef(null);
  const [showRoomEditor, setShowRoomEditor] = useState(false);
  const [showARVR, setShowARVR] = useState(false);
  const [arvrBusy, setArvrBusy] = useState('');
  const [arvrError, setArvrError] = useState('');
  const [xrActive, setXrActive] = useState(false);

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

      let targetX = pos.x - draggedItem.width / 2;
      let targetY = pos.y - draggedItem.depth / 2;
      if (snapToGrid && gridSize > 0) {
        targetX = Math.round(targetX / gridSize) * gridSize;
        targetY = Math.round(targetY / gridSize) * gridSize;
      }

      addFurniture({
        ...draggedItem,
        x: targetX,
        y: targetY,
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
            variant={renderMode === 'schematic' ? 'primary' : 'outline-secondary'}
            size="sm"
            onClick={() => setRenderMode('schematic')}
            aria-pressed={renderMode === 'schematic'}
            title="Clean architectural CAD view with flat colors and crisp edge outlines"
          >
            📐 Schematic
          </Button>
          <Button
            variant={renderMode === 'realistic' ? 'primary' : 'outline-secondary'}
            size="sm"
            onClick={() => setRenderMode('realistic')}
            aria-pressed={renderMode === 'realistic'}
            title="PBR materials, hardwood floors, procedural bump maps, and studio reflections"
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
          <Button
            variant={snapToGrid ? 'primary' : 'outline-secondary'}
            size="sm"
            onClick={() => setSnapToGrid(!snapToGrid)}
            aria-pressed={snapToGrid}
            title={snapToGrid
              ? `Snap to grid enabled (${gridSize} cm). Click to disable.`
              : `Enable snap to grid (${gridSize} cm)`}
          >
            {snapToGrid ? `⊞ Snap ${gridSize}cm` : '⊞ Snap'}
          </Button>
          <Button
            variant={walkthroughMode || xrActive ? 'success' : 'outline-secondary'}
            size="sm"
            onClick={() => {
              if (viewMode === '2d') setViewMode('3d');
              setArvrError('');
              setShowARVR(true);
            }}
            title="Walk through your room in first-person, launch WebXR VR/AR, or export 1:1 USDZ/GLB models"
          >
            🥽 AR / VR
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
              renderMode={renderMode}
            />

            <XRBridge
              exportRootRef={exportRootRef}
              bounds={bounds}
              onXRStateChange={setXrActive}
            />

            {/* Surrounding ground (fills the space around the rooms) */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[bounds.centerX, -0.5, bounds.centerY]} receiveShadow>
              <planeGeometry args={[span * 24, span * 24]} />
              <meshStandardMaterial
                color={
                  lightingMode === 'evening'
                    ? (renderMode === 'realistic' ? '#252c3a' : '#222b3d')
                    : (renderMode === 'realistic' ? '#c9c1b4' : '#e4e8ee')
                }
                roughness={renderMode === 'realistic' ? 0.92 : 1}
              />
            </mesh>

            {/* Exportable 3D layout (rooms + furniture) */}
            <group ref={exportRootRef} name="exportable-room-layout">
              {(() => {
                const isRealistic = renderMode === 'realistic';
                const floorTextures = isRealistic ? getFloorTextures(lightingMode) : null;
                const wallTexture = isRealistic ? getWallTexture() : null;
                const wallEdgeColor = lightingMode === 'evening' ? '#8ea0bc' : '#6f7c91';
                const baseboardColor = lightingMode === 'evening' ? '#6a5b4d' : '#dcd6cb';
                const encloseRoom = walkthroughMode || xrActive;

                return rooms.map((room) => {
                  const cx = room.x + room.width / 2;
                  const cz = room.y + room.depth / 2;
                  const isActive = room.id === activeRoomId;
                  const wallColor = lightingMode === 'evening' ? '#cfc6ba' : '#eee9e1';
                  const floorColor = lightingMode === 'evening'
                    ? (isActive && rooms.length > 1 ? '#dbd0bf' : '#cfc3b1')
                    : (isActive && rooms.length > 1 ? '#f5f0e6' : '#efe9df');
                  const showGrid = (!isRealistic || snapToGrid) && !encloseRoom;

                  const renderWall = (key, pos, size) => (
                    <group key={key} position={pos}>
                      <mesh name={`wall-${key}`} receiveShadow>
                        <boxGeometry args={size} />
                        <meshStandardMaterial
                          color={isRealistic ? wallColor : (lightingMode === 'evening' ? '#8f9db3' : '#dfe5ed')}
                          map={wallTexture || undefined}
                          roughness={isRealistic ? 0.88 : 1}
                          metalness={0}
                          transparent={!encloseRoom}
                          opacity={encloseRoom ? 1 : (isRealistic ? 0.42 : 0.28)}
                          depthWrite={encloseRoom}
                        />
                      </mesh>
                      {!isRealistic && !encloseRoom && (
                        <Edges color={wallEdgeColor}>
                          <boxGeometry args={size} />
                        </Edges>
                      )}
                      {isRealistic && (
                        <mesh name={`baseboard-${key}`} position={[0, -size[1] / 2 + 5, 0]} receiveShadow>
                          <boxGeometry args={[size[0] + 0.6, 10, size[2] + 0.6]} />
                          <meshStandardMaterial color={baseboardColor} roughness={0.62} />
                        </mesh>
                      )}
                    </group>
                  );

                  return (
                    <group key={room.id} name={`room-${room.id}`}>
                      <mesh name={`floor-${room.id}`} rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, cz]} receiveShadow>
                        <planeGeometry args={[room.width, room.depth]} />
                        <meshStandardMaterial
                          color={isRealistic ? (isActive && rooms.length > 1 ? '#fffaf0' : '#f2ece2') : floorColor}
                          map={floorTextures?.map || undefined}
                          bumpMap={floorTextures?.bumpMap || undefined}
                          bumpScale={isRealistic ? 0.9 : 0}
                          roughness={isRealistic ? 0.52 : 0.95}
                          metalness={isRealistic ? 0.04 : 0}
                          envMapIntensity={isRealistic ? 0.75 : 0}
                        />
                      </mesh>

                      {encloseRoom && (
                        <mesh
                          name="room-ceiling"
                          rotation={[Math.PI / 2, 0, 0]}
                          position={[cx, room.height, cz]}
                          userData={{ excludeFromExport: true }}
                        >
                          <planeGeometry args={[room.width, room.depth]} />
                          <meshStandardMaterial
                            color={lightingMode === 'evening' ? '#ded8ce' : '#f7f5f0'}
                            roughness={0.94}
                          />
                        </mesh>
                      )}

                      {showGrid && (
                        <group name="room-grid" userData={{ excludeFromExport: true }}>
                          <Grid
                            position={[cx, 0.12, cz]}
                            args={[room.width, room.depth]}
                            cellSize={gridSize}
                            cellThickness={snapToGrid ? 0.75 : (isRealistic ? 0.35 : 0.6)}
                            cellColor={snapToGrid
                              ? (lightingMode === 'evening' ? '#95aad0' : '#7ba6e8')
                              : (lightingMode === 'evening' ? '#70809c' : '#bdc7d4')}
                            sectionSize={gridSize * 5}
                            sectionThickness={snapToGrid ? 1.25 : 1.05}
                            sectionColor={snapToGrid
                              ? (lightingMode === 'evening' ? '#b8c8e6' : '#4a7fd1')
                              : (lightingMode === 'evening' ? '#96a8c7' : '#8594a8')}
                            fadeDistance={span * 8}
                          />
                        </group>
                      )}

                      {!isSideShared(rooms, room, 'left') && renderWall('left', [room.x, room.height / 2, cz], [10, room.height, room.depth])}
                      {!isSideShared(rooms, room, 'right') && renderWall('right', [room.x + room.width, room.height / 2, cz], [10, room.height, room.depth])}
                      {!isSideShared(rooms, room, 'top') && renderWall('top', [cx, room.height / 2, room.y], [room.width, room.height, 10])}
                      {!isSideShared(rooms, room, 'bottom') && renderWall('bottom', [cx, room.height / 2, room.y + room.depth], [room.width, room.height, 10])}
                    </group>
                  );
                });
              })()}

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
            </group>

            <CameraRig bounds={bounds} editMode={editMode} walkthroughMode={walkthroughMode} />

            {walkthroughMode && (
              <WalkthroughController
                bounds={bounds}
                rooms={rooms}
                activeRoomId={activeRoomId}
                eyeHeight={eyeHeight}
                onHeightChange={setEyeHeight}
                onExit={() => setWalkthroughMode(false)}
              />
            )}

            <DragController />
          </Canvas>
        )}

        {walkthroughMode && viewMode === '3d' && (
          <>
            <div className="walkthrough-hint">
              🚶 First-Person Walkthrough · Drag to look · <strong>WASD / Arrows</strong> move · <strong>Q / E</strong> height · <strong>Esc</strong> exit
            </div>
            <div className="walkthrough-crosshair" aria-hidden="true" />
            <div className="walkthrough-hud" role="toolbar" aria-label="Walkthrough controls">
              <Button
                variant={eyeHeight <= 135 ? 'light' : 'outline-light'}
                size="sm"
                onClick={() => setEyeHeight(120)}
              >
                Seated
              </Button>
              <Button
                variant={eyeHeight > 135 ? 'light' : 'outline-light'}
                size="sm"
                onClick={() => setEyeHeight(165)}
              >
                Standing ({Math.round(eyeHeight)} cm)
              </Button>
              <span className="walkthrough-divider" aria-hidden="true" />
              <Button
                variant={lightingMode === 'evening' ? 'warning' : 'outline-light'}
                size="sm"
                onClick={() => setLightingMode(lightingMode === 'day' ? 'evening' : 'day')}
              >
                {lightingMode === 'day' ? '☀️ Day' : '🌙 Evening'}
              </Button>
              {rooms.length > 1 && (
                <>
                  <span className="walkthrough-divider" aria-hidden="true" />
                  {rooms.map((room) => (
                    <Button
                      key={`jump-${room.id}`}
                      variant={room.id === activeRoomId ? 'primary' : 'outline-light'}
                      size="sm"
                      onClick={() => setActiveRoom(room.id)}
                    >
                      {room.name}
                    </Button>
                  ))}
                </>
              )}
              <span className="walkthrough-divider" aria-hidden="true" />
              <Button variant="danger" size="sm" onClick={() => setWalkthroughMode(false)}>
                Exit
              </Button>
            </div>
          </>
        )}

        <CollisionWarning collisions={collisions} />
      </div>

      {showRoomEditor && (
        <RoomEditor show={showRoomEditor} onHide={() => setShowRoomEditor(false)} />
      )}

      <ARVRModal
        show={showARVR}
        onHide={() => setShowARVR(false)}
        busyAction={arvrBusy}
        error={arvrError}
        onEnterWalkthrough={() => {
          setShowARVR(false);
          setWalkthroughMode(true);
        }}
        onEnterXR={async (mode) => {
          setArvrError('');
          setArvrBusy(mode === 'immersive-ar' ? 'ar' : 'vr');
          try {
            if (typeof window.__startXRSession !== 'function') {
              throw new Error('3D view is still loading. Please try again in a moment.');
            }
            await window.__startXRSession(mode);
            setShowARVR(false);
          } catch (err) {
            setArvrError(err.message || 'Could not start XR session.');
          } finally {
            setArvrBusy('');
          }
        }}
        onExportGLB={async () => {
          setArvrError('');
          setArvrBusy('glb');
          try {
            if (typeof window.__exportRoomGLB !== 'function') {
              throw new Error('3D view is still loading. Please try again in a moment.');
            }
            await window.__exportRoomGLB();
          } catch (err) {
            setArvrError(err.message || 'Could not export .GLB model.');
          } finally {
            setArvrBusy('');
          }
        }}
        onExportUSDZ={async () => {
          setArvrError('');
          setArvrBusy('usdz');
          try {
            if (typeof window.__exportRoomUSDZ !== 'function') {
              throw new Error('3D view is still loading. Please try again in a moment.');
            }
            await window.__exportRoomUSDZ();
          } catch (err) {
            setArvrError(err.message || 'Could not export .USDZ model.');
          } finally {
            setArvrBusy('');
          }
        }}
      />
    </div>
  );
}

export default Editor;
