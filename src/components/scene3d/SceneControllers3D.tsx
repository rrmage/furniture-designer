import { type ComponentRef, type MutableRefObject, useCallback, useEffect, useRef } from 'react';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../../store/useStore';
import type { ArchitecturalOpening, FurnitureItem, Room, RoomBounds } from '../../types/domain';
import { getActiveRoom } from '../../utils/rooms';
import { exportSceneToGLB, exportSceneToUSDZ } from '../../utils/arExport';
import { computeSmartSnap } from '../../utils/snapping';

export function DragController() {
  const { camera, gl } = useThree();
  const isDragging = useRef(false);
  const dragMode = useRef<'furniture' | 'opening' | null>(null);
  const draggedItem = useRef<FurnitureItem | null>(null);
  const draggedOpeningId = useRef<string | number | null>(null);
  const dragOffset = useRef({ x: 0, z: 0 });
  const raycaster = useRef(new THREE.Raycaster());
  const mouse = useRef(new THREE.Vector2());
  const altHeldRef = useRef(false);
  const floorPlane = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));

  const updateMousePosition = useCallback((clientX: number, clientY: number) => {
    const rect = gl.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    mouse.current.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    mouse.current.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }, [gl]);

  const getFloorPoint = useCallback((clientX: number, clientY: number): THREE.Vector3 | null => {
    updateMousePosition(clientX, clientY);
    raycaster.current.setFromCamera(mouse.current, camera);
    const point = new THREE.Vector3();
    return raycaster.current.ray.intersectPlane(floorPlane.current, point) ? point : null;
  }, [camera, updateMousePosition]);

  const getFurnitureFromObject = useCallback(
    (object: THREE.Object3D | null, instanceId?: number): FurnitureItem | null => {
      const furniture = useStore.getState().furniture;
      let current: THREE.Object3D | null = object;
      while (current) {
        const itemIds = current.userData?.itemIds as Array<string | number> | undefined;
        if (Array.isArray(itemIds) && instanceId !== undefined) {
          const id = itemIds[instanceId];
          if (id !== undefined) return furniture.find((f) => f.id === id) || null;
        }
        const itemId = current.userData?.itemId as string | number | undefined;
        if (itemId !== undefined) {
          return furniture.find((f) => f.id === itemId) || null;
        }
        current = current.parent;
      }
      return null;
    },
    []
  );

  const getOpeningFromObject = useCallback((object: THREE.Object3D | null): ArchitecturalOpening | null => {
    const openings = useStore.getState().openings;
    let current: THREE.Object3D | null = object;
    while (current) {
      const openingId = current.userData?.openingId as string | number | undefined;
      if (openingId !== undefined) {
        return openings.find((o) => o.id === openingId) || null;
      }
      current = current.parent;
    }
    return null;
  }, []);

  const handlePointerDown = useCallback((rawEvent: unknown) => {
    const e = rawEvent as ThreeEvent<PointerEvent> & { instanceId?: number };
    const state = useStore.getState();
    if (!state.editMode || state.walkthroughMode) return;

    const item = getFurnitureFromObject(e.object, e.instanceId);
    if (!item) return;

    const multiSelect = e.shiftKey || e.ctrlKey || e.metaKey;
    if (!multiSelect) {
      state.selectFurniture(item.id);
    }

    isDragging.current = true;
    dragMode.current = 'furniture';
    draggedItem.current = item;
    draggedOpeningId.current = null;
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

  const handleOpeningPointerDown = useCallback((rawEvent: unknown) => {
    const e = rawEvent as ThreeEvent<PointerEvent>;
    const state = useStore.getState();
    if (!state.editMode || state.walkthroughMode) return;

    const opening = getOpeningFromObject(e.object);
    if (!opening) return;

    state.selectOpening(opening.id);
    isDragging.current = true;
    dragMode.current = 'opening';
    draggedOpeningId.current = opening.id;
    draggedItem.current = null;
    state.beginOpeningMove(opening.id);
    gl.domElement.style.cursor = 'grabbing';
  }, [getOpeningFromObject, gl]);

  useEffect(() => {
    window.__onFurniturePointerDown = handlePointerDown;
    window.__onOpeningPointerDown = handleOpeningPointerDown;
    return () => {
      delete window.__onFurniturePointerDown;
      delete window.__onOpeningPointerDown;
    };
  }, [handlePointerDown, handleOpeningPointerDown]);

  useEffect(() => {
    window.__screenToFloor = (clientX: number, clientY: number) => {
      const point = getFloorPoint(clientX, clientY);
      return point ? { x: point.x, y: point.z } : null;
    };
    return () => {
      delete window.__screenToFloor;
    };
  }, [getFloorPoint]);

  useEffect(() => {
    const dom = gl.domElement;

    const handleMove = (event: PointerEvent) => {
      if (!isDragging.current) return;
      altHeldRef.current = event.altKey;
      updateMousePosition(event.clientX, event.clientY);
    };

    const handleKeyChange = (event: KeyboardEvent) => {
      altHeldRef.current = event.altKey;
    };

    const stopDrag = () => {
      if (!isDragging.current) return;
      const mode = dragMode.current;
      isDragging.current = false;
      dragMode.current = null;
      draggedItem.current = null;
      draggedOpeningId.current = null;
      dom.style.cursor = 'default';
      if (mode === 'opening') {
        useStore.getState().endOpeningMove();
      } else {
        useStore.getState().endMove();
      }
    };

    dom.addEventListener('pointermove', handleMove);
    window.addEventListener('keydown', handleKeyChange);
    window.addEventListener('keyup', handleKeyChange);
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
    window.addEventListener('blur', stopDrag);

    return () => {
      dom.removeEventListener('pointermove', handleMove);
      window.removeEventListener('keydown', handleKeyChange);
      window.removeEventListener('keyup', handleKeyChange);
      window.removeEventListener('pointerup', stopDrag);
      window.removeEventListener('pointercancel', stopDrag);
      window.removeEventListener('blur', stopDrag);
      if (isDragging.current) {
        const mode = dragMode.current;
        isDragging.current = false;
        dragMode.current = null;
        draggedItem.current = null;
        draggedOpeningId.current = null;
        dom.style.cursor = 'default';
        if (mode === 'opening') {
          useStore.getState().endOpeningMove();
        } else {
          useStore.getState().endMove();
        }
      }
    };
  }, [gl, updateMousePosition]);

  useFrame(() => {
    if (!isDragging.current) return;

    raycaster.current.setFromCamera(mouse.current, camera);
    const intersectPoint = new THREE.Vector3();
    if (!raycaster.current.ray.intersectPlane(floorPlane.current, intersectPoint)) return;

    const state = useStore.getState();
    if (dragMode.current === 'opening' && draggedOpeningId.current != null) {
      state.moveOpening(draggedOpeningId.current, {
        x: intersectPoint.x,
        y: intersectPoint.z,
      });
      return;
    }

    if (dragMode.current === 'furniture' && draggedItem.current) {
      const rawX = intersectPoint.x - dragOffset.current.x;
      const rawZ = intersectPoint.z - dragOffset.current.z;
      const currentItem = state.furniture.find((f) => f.id === draggedItem.current?.id) || draggedItem.current;
      if (state.smartSnap || state.snapToGrid) {
        const result = computeSmartSnap({
          item: currentItem,
          rawX,
          rawY: rawZ,
          rooms: state.rooms,
          furniture: state.furniture,
          excludeIds: state.draggingIds,
          gridSize: state.gridSize,
          snapToGrid: state.snapToGrid,
          smartSnap: state.smartSnap,
          bypassSnap: altHeldRef.current,
        });
        state.setActiveSnapGuides(result.guides);
        state.moveFurniture(draggedItem.current.id, result.x, result.y);
      } else {
        if (state.activeSnapGuides.length > 0) state.setActiveSnapGuides([]);
        state.moveFurniture(draggedItem.current.id, rawX, rawZ);
      }
    }
  });

  return null;
}

interface WalkthroughControllerProps {
  bounds: RoomBounds;
  rooms: Room[];
  activeRoomId: string | null;
  eyeHeight: number;
  onHeightChange?: (height: number) => void;
  onExit?: () => void;
}

export function WalkthroughController({
  bounds,
  rooms,
  activeRoomId,
  eyeHeight,
  onHeightChange,
  onExit,
}: WalkthroughControllerProps) {
  const { camera, gl } = useThree();
  const keysRef = useRef<Record<string, boolean>>({});
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0 });
  const yawRef = useRef(0);
  const pitchRef = useRef(0);
  const onExitRef = useRef(onExit);
  const onHeightChangeRef = useRef(onHeightChange);
  onExitRef.current = onExit;
  onHeightChangeRef.current = onHeightChange;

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

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
      dom.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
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

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onExitRef.current?.();
        return;
      }
      keysRef.current[e.code] = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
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
    const speed = 190 * dt;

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

interface XRBridgeProps {
  exportRootRef: MutableRefObject<THREE.Group | null>;
  bounds: RoomBounds;
  onXRStateChange?: (active: boolean, mode: string | null) => void;
}

export function XRBridge({ exportRootRef, bounds, onXRStateChange }: XRBridgeProps) {
  const { gl, scene } = useThree();
  const activeSessionRef = useRef<XRSession | null>(null);
  const boundsRef = useRef(bounds);
  const onXRStateChangeRef = useRef(onXRStateChange);
  boundsRef.current = bounds;
  onXRStateChangeRef.current = onXRStateChange;

  useEffect(() => {
    window.__exportRoomGLB = () => exportSceneToGLB(exportRootRef.current, boundsRef.current);
    window.__exportRoomUSDZ = () => exportSceneToUSDZ(exportRootRef.current, boundsRef.current);

    window.__startXRSession = async (mode: 'immersive-vr' | 'immersive-ar' = 'immersive-vr') => {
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

interface CameraRigProps {
  bounds: RoomBounds;
  editMode: boolean;
  walkthroughMode: boolean;
}

export function CameraRig({ bounds, editMode, walkthroughMode }: CameraRigProps) {
  const { camera, size } = useThree();
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
  const { minX, minY, maxX, maxY, width, depth, height } = bounds;

  useEffect(() => {
    if (walkthroughMode) return;
    const cx = (minX + maxX) / 2;
    const cz = (minY + maxY) / 2;
    const cy = height / 2;

    const perspCam = camera as THREE.PerspectiveCamera;
    const pitch = THREE.MathUtils.degToRad(36);
    const sinP = Math.sin(pitch);
    const cosP = Math.cos(pitch);
    const vFov = THREE.MathUtils.degToRad(perspCam.fov || 50);
    const aspect = perspCam.aspect || 1;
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
