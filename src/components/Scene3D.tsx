import {
  type ComponentRef,
  type MutableRefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { Edges, Environment, Grid, Lightformer, OrbitControls, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../store/useStore';
import type {
  ArchitecturalOpening,
  CustomTextureEntry,
  FurnitureItem,
  LightingMode,
  RenderMode,
  Room,
  RoomBounds,
  UnderlayMeta,
} from '../types/domain';
import Furniture3D from './Furniture3D';
import Opening3D from './Opening3D';
import { InstancedBaseboards, InstancedFurnitureLayer } from './InstancedFurnitureLayer';
import { partitionFurnitureForInstancing } from '../utils/instancing';
import { getActiveRoom } from '../utils/rooms';
import { getCustomTexture, getSurfaceTexturePair } from '../utils/textures';
import { exportSceneToGLB, exportSceneToUSDZ } from '../utils/arExport';
import { FLOOR_TEXTURES, WALL_TEXTURES } from '../utils/primitives';
import {
  getColorLuminance,
  mixHexColors,
  type ResolvedPalette,
  type ResolvedRoomSurface,
  resolveRoomSurface,
} from '../utils/palettes';
import {
  buildBaseboardSegments,
  buildRoomWallSegments,
  computeWallCutPieces,
  type WallSegment,
} from '../utils/architecture';
import { createArchSpandrelsGeometry, createCutBoxGeometry } from '../utils/wallGeometry';

interface UnderlayFloorMeshProps {
  underlay: UnderlayMeta | null;
  dataUrl: string | null;
}

function UnderlayFloorMesh({ underlay, dataUrl }: UnderlayFloorMeshProps) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    if (!dataUrl || !underlay?.visible || !underlay?.showIn3D) {
      setTexture((prev) => {
        prev?.dispose?.();
        return null;
      });
      return undefined;
    }

    let cancelled = false;
    let loadedTex: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.load(
      dataUrl,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        loadedTex = tex;
        setTexture((prev) => {
          if (prev && prev !== tex) prev.dispose?.();
          return tex;
        });
      },
      undefined,
      () => {
        if (!cancelled) setTexture(null);
      }
    );

    return () => {
      cancelled = true;
      if (loadedTex) loadedTex.dispose?.();
    };
  }, [dataUrl, underlay?.visible, underlay?.showIn3D]);

  if (!texture || !underlay?.visible || !underlay?.showIn3D) return null;

  const cx = underlay.x + underlay.widthCm / 2;
  const cz = underlay.y + underlay.heightCm / 2;
  const rotRad = THREE.MathUtils.degToRad(underlay.rotationDeg || 0);

  return (
    <group
      name="floorplan-underlay-3d"
      position={[cx, 0.06, cz]}
      rotation={[0, -rotRad, 0]}
      userData={{ excludeFromExport: true }}
    >
      <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <planeGeometry args={[underlay.widthCm, underlay.heightCm]} />
        <meshBasicMaterial
          map={texture}
          transparent
          opacity={Math.min(0.85, (underlay.opacity ?? 0.48) * 0.9)}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
    </group>
  );
}

interface WallCutMeshProps {
  seg: WallSegment;
  surface: ResolvedRoomSurface;
  customTextures: CustomTextureEntry[];
  isRealistic: boolean;
  encloseRoom: boolean;
}

function WallCutMesh({
  seg,
  surface,
  customTextures,
  isRealistic,
  encloseRoom,
}: WallCutMeshProps) {
  const customWallEntry = surface.wallTextureId?.startsWith('custom:')
    ? customTextures.find((t) => `custom:${t.id}` === surface.wallTextureId) || null
    : null;
  const customWallMap = customWallEntry
    ? getCustomTexture(customWallEntry.dataUrl, surface.wallTextureRepeat, surface.wallTextureRepeat)
    : null;
  const wallRepeatY = Math.max(1, Math.round(surface.wallTextureRepeat * 0.6 * 2) / 2);
  const wallSurface = !customWallMap
    ? getSurfaceTexturePair(surface.wallTextureId, 'wall', surface.wallTextureRepeat, wallRepeatY)
    : null;

  const activeWallMap = customWallMap || wallSurface?.map || null;
  const wallBumpMap = customWallMap ? null : (isRealistic ? (wallSurface?.bumpMap || null) : null);
  const hasPatternedWall = Boolean(customWallMap) || surface.wallTextureId !== 'plaster';
  const wallColor = customWallMap ? '#ffffff' : surface.wallColor;
  const wallIsDark = !customWallMap && getColorLuminance(surface.wallColor) < 120;
  const wallEdgeColor = wallIsDark
    ? mixHexColors(surface.wallColor, '#ffffff', 0.35)
    : mixHexColors(surface.wallColor, '#334155', 0.45);
  const wallOpacity = encloseRoom || seg.isShared
    ? 1
    : (hasPatternedWall
      ? (isRealistic ? 0.84 : 0.78)
      : (isRealistic ? 0.56 : 0.42));

  const pieces = useMemo(
    () => computeWallCutPieces(seg.length, seg.height, seg.openings),
    [seg.length, seg.height, seg.openings]
  );

  const boxGeometries = useMemo(
    () => pieces.map((piece) => ({
      piece,
      geom: createCutBoxGeometry(piece, seg.length, seg.height, seg.thickness),
    })),
    [pieces, seg.length, seg.height, seg.thickness]
  );

  const spandrels = useMemo(() => {
    const list: Array<{ key: string; pos: [number, number, number]; geom: THREE.ExtrudeGeometry }> = [];
    for (const lo of seg.openings || []) {
      const w = lo.localEnd - lo.localStart;
      const archR = w / 2;
      if (!lo.archTop || lo.topHeight > seg.height || lo.topHeight - lo.sillHeight <= archR + 8) continue;
      const archBaseY = lo.topHeight - archR;
      const geom = createArchSpandrelsGeometry(
        w,
        archR,
        seg.thickness,
        seg.length,
        seg.height,
        lo.localStart,
        archBaseY
      );
      list.push({
        key: `sp-${lo.opening.id}`,
        pos: [lo.localStart + w / 2 - seg.length / 2, archBaseY, 0],
        geom,
      });
    }
    return list;
  }, [seg.openings, seg.length, seg.height, seg.thickness]);

  useEffect(() => () => {
    boxGeometries.forEach((b) => b.geom.dispose());
  }, [boxGeometries]);

  useEffect(() => () => {
    spandrels.forEach((s) => s.geom.dispose());
  }, [spandrels]);

  const wallMat = (
    <meshStandardMaterial
      key={`wall-mat-${customWallEntry?.id || surface.wallTextureId}-${surface.wallColor}-${isRealistic ? 'r' : 's'}`}
      color={wallColor}
      map={activeWallMap || undefined}
      bumpMap={wallBumpMap || undefined}
      bumpScale={isRealistic ? (wallSurface?.bumpScale || 0) : 0}
      roughness={customWallMap ? 0.78 : (isRealistic ? (wallSurface?.roughness ?? 0.88) : 0.94)}
      metalness={0}
      transparent={!encloseRoom && !seg.isShared}
      opacity={wallOpacity}
      depthWrite={encloseRoom || seg.isShared}
    />
  );

  return (
    <group position={[seg.centerX, 0, seg.centerZ]} rotation={[0, -seg.angleRad, 0]}>
      {boxGeometries.map(({ piece, geom }, idx) => (
        <group key={`w-${idx}`} position={[piece.cx, piece.cy, 0]}>
          <mesh name={`wall-${seg.key}-${idx}`} geometry={geom} receiveShadow castShadow={seg.isShared}>
            {wallMat}
          </mesh>
          {!isRealistic && !encloseRoom && (
            <Edges geometry={geom} color={wallEdgeColor} />
          )}
        </group>
      ))}
      {spandrels.map((sp) => (
        <mesh
          key={sp.key}
          name={`wall-${seg.key}-${sp.key}`}
          geometry={sp.geom}
          position={sp.pos}
          receiveShadow
          castShadow={seg.isShared}
        >
          {wallMat}
        </mesh>
      ))}
    </group>
  );
}

function DragController() {
  const { camera, gl } = useThree();
  const isDragging = useRef(false);
  const dragMode = useRef<'furniture' | 'opening' | null>(null);
  const draggedItem = useRef<FurnitureItem | null>(null);
  const draggedOpeningId = useRef<string | number | null>(null);
  const dragOffset = useRef({ x: 0, z: 0 });
  const raycaster = useRef(new THREE.Raycaster());
  const mouse = useRef(new THREE.Vector2());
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
      updateMousePosition(event.clientX, event.clientY);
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
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
    window.addEventListener('blur', stopDrag);

    return () => {
      dom.removeEventListener('pointermove', handleMove);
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

interface WalkthroughControllerProps {
  bounds: RoomBounds;
  rooms: Room[];
  activeRoomId: string | null;
  eyeHeight: number;
  onHeightChange?: (height: number) => void;
  onExit?: () => void;
}

function WalkthroughController({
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

function XRBridge({ exportRootRef, bounds, onXRStateChange }: XRBridgeProps) {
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

function CameraRig({ bounds, editMode, walkthroughMode }: CameraRigProps) {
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

interface SceneLightingProps {
  bounds: RoomBounds;
  rooms: Room[];
  span: number;
  lightingMode: LightingMode;
  shadowsEnabled: boolean;
  renderMode: RenderMode;
  sunIntensity: number;
  ambientIntensity: number;
  sunAzimuth: number;
  sunElevation: number;
  shadowSoftness: number;
  shadowIntensity: number;
}

function SceneLighting({
  bounds,
  rooms,
  span,
  lightingMode,
  shadowsEnabled,
  renderMode,
  sunIntensity,
  ambientIntensity,
  sunAzimuth,
  sunElevation,
  shadowSoftness,
  shadowIntensity,
}: SceneLightingProps) {
  const { gl, scene } = useThree();
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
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
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.material) {
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((mat) => { mat.needsUpdate = true; });
        } else {
          mesh.material.needsUpdate = true;
        }
      }
    });
  }, [gl, scene, shadowsEnabled, lightingMode, isRealistic, isEvening]);

  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
  }, [gl, sunAzimuth, sunElevation, shadowSoftness, shadowIntensity]);

  const bgColor = isEvening
    ? (isRealistic ? '#182030' : '#172030')
    : (isRealistic ? '#dde5ee' : '#f2f5f8');

  const azRad = THREE.MathUtils.degToRad(sunAzimuth);
  const elRad = THREE.MathUtils.degToRad(sunElevation);
  const orbitRadius = Math.max(span * 1.45, bounds.height * 2.2, 700);
  const horizDist = Math.cos(elRad) * orbitRadius;
  const keyPosition: [number, number, number] = [
    bounds.centerX + Math.sin(azRad) * horizDist,
    Math.sin(elRad) * orbitRadius,
    bounds.centerY + Math.cos(azRad) * horizDist,
  ];

  const goldenFactor = isEvening
    ? 0
    : THREE.MathUtils.clamp((35 - sunElevation) / 20, 0, 1);
  const baseSunColor = isEvening ? '#9ab6eb' : (isRealistic ? '#fff5e4' : '#ffffff');
  const sunColor = goldenFactor > 0
    ? mixHexColors(baseSunColor, '#ffbe78', goldenFactor * 0.72)
    : baseSunColor;

  const contrastOffset = shadowsEnabled ? (shadowIntensity - 1) : 0;
  const effectiveSunIntensity = Math.max(
    0,
    (isEvening ? (isRealistic ? 1.0 : 0.85) : (isRealistic ? 1.65 : 1.25))
      * sunIntensity
      * (1 + contrastOffset * 0.35)
  );
  const effectiveAmbientScale = Math.max(0.15, ambientIntensity * (1 - contrastOffset * 0.32));

  const hemiBase = isEvening
    ? (isRealistic ? 0.42 : 0.55)
    : (isRealistic ? 0.95 : 1.15);
  const ambientBase = isEvening
    ? (shadowsEnabled ? (isRealistic ? 0.14 : 0.24) : 0.34)
    : (shadowsEnabled ? (isRealistic ? 0.22 : 0.38) : 0.46);
  const fillBase = isEvening
    ? (isRealistic ? 0.35 : 0.25)
    : (isRealistic ? 0.38 : 0.28);

  return (
    <>
      <color attach="background" args={[bgColor]} />
      {(isEvening || isRealistic) && (
        <fog attach="fog" args={[bgColor, span * (isEvening ? 3.5 : 5.5), span * 13]} />
      )}
      <primitive object={targetObj} />

      {isRealistic && (
        <Environment
          key={`env-${lightingMode}`}
          resolution={256}
          frames={1}
          environmentIntensity={(isEvening ? 0.5 : 0.75) * THREE.MathUtils.clamp(effectiveAmbientScale, 0.25, 1.8)}
        >
          <Lightformer
            form="rect"
            intensity={isEvening ? 1.1 : 2.2}
            color={isEvening ? '#ffd8a8' : '#fffdf8'}
            scale={[18, 18, 1]}
            position={[0, 10, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={isEvening ? 0.85 : 1.8}
            color={isEvening ? '#8aa8e6' : '#d6e7ff'}
            scale={[16, 8, 1]}
            position={[-10, 4, 8]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={isEvening ? 1.35 : 0.9}
            color={isEvening ? '#ffbe7d' : '#fff0dc'}
            scale={[14, 6, 1]}
            position={[10, 3, -6]}
            target={[0, 0, 0]}
          />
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
        color={isEvening ? '#6c84b8' : '#ffffff'}
        groundColor={isEvening ? '#3f352e' : (isRealistic ? '#a3937e' : '#b8bec7')}
        intensity={hemiBase * effectiveAmbientScale}
      />
      <ambientLight
        color={isEvening ? '#6d82b5' : '#fffdf8'}
        intensity={ambientBase * effectiveAmbientScale}
      />

      <directionalLight
        ref={keyLightRef}
        position={keyPosition}
        color={sunColor}
        intensity={effectiveSunIntensity}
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
        shadow-radius={shadowSoftness}
      />

      <directionalLight
        position={[
          bounds.centerX - Math.sin(azRad) * span * 0.65,
          bounds.height * 1.4,
          bounds.centerY - Math.cos(azRad) * span * 0.65,
        ]}
        color={isEvening ? '#ffbe82' : '#cfe0f5'}
        intensity={fillBase * effectiveAmbientScale}
      />

      {isEvening && rooms.map((room) => (
        <pointLight
          key={`evening-light-${room.id}`}
          position={[room.x + room.width / 2, room.height * 0.88, room.y + room.depth / 2]}
          color="#ffcf91"
          intensity={(isRealistic ? 0.82 : 0.62) * Math.max(0.45, ambientIntensity)}
          distance={Math.max(room.width, room.depth) * 1.5}
          decay={0}
        />
      ))}
    </>
  );
}

interface Scene3DProps {
  bounds: RoomBounds;
  span: number;
  palette: ResolvedPalette;
  collidingIds: Set<string | number>;
  xrActive: boolean;
  onXRStateChange?: (active: boolean, mode: string | null) => void;
}

function Scene3D({
  bounds,
  span,
  palette,
  collidingIds,
  xrActive,
  onXRStateChange,
}: Scene3DProps) {
  const {
    rooms,
    activeRoomId,
    furniture,
    openings,
    selectFurniture,
    clearSelection,
    selectedId,
    selectedIds,
    selectedOpeningId,
    renderMode,
    editMode,
    lightingMode,
    shadowsEnabled,
    sunIntensity,
    ambientIntensity,
    sunAzimuth,
    sunElevation,
    shadowSoftness,
    shadowIntensity,
    snapToGrid,
    gridSize,
    walkthroughMode,
    setWalkthroughMode,
    eyeHeight,
    setEyeHeight,
    roomPaletteId,
    customWallColor,
    customFloorColor,
    floorTextureId,
    wallTextureId,
    floorTextureRepeat,
    wallTextureRepeat,
    customTextures,
    underlay,
    underlayDataUrl,
  } = useStore();

  const exportRootRef = useRef<THREE.Group | null>(null);
  const cleanupContextRef = useRef<(() => void) | null>(null);

  useEffect(() => () => {
    cleanupContextRef.current?.();
  }, []);

  const handleCanvasCreated = useCallback(({ gl }: { gl: THREE.WebGLRenderer }) => {
    const dom = gl.domElement;
    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    const onContextRestored = () => {
      gl.shadowMap.needsUpdate = true;
    };
    dom.addEventListener('webglcontextlost', onContextLost, false);
    dom.addEventListener('webglcontextrestored', onContextRestored, false);
    cleanupContextRef.current = () => {
      dom.removeEventListener('webglcontextlost', onContextLost, false);
      dom.removeEventListener('webglcontextrestored', onContextRestored, false);
    };
  }, []);

  const selectedSet = useMemo(() => {
    const set = new Set<string | number>(selectedIds);
    if (selectedId != null) set.add(selectedId);
    return set;
  }, [selectedIds, selectedId]);

  const { instancedGroups, individualItems } = useMemo(
    () => partitionFurnitureForInstancing(furniture, selectedSet, collidingIds),
    [furniture, selectedSet, collidingIds]
  );

  const isRealistic = renderMode === 'realistic';
  const encloseRoom = walkthroughMode || xrActive;

  const builtInFloorIds = useMemo(() => new Set(FLOOR_TEXTURES.map((t) => t.id)), []);
  const builtInWallIds = useMemo(() => new Set(WALL_TEXTURES.map((t) => t.id)), []);
  const surfaceDefaults = useMemo(
    () => ({
      roomPaletteId,
      customWallColor,
      customFloorColor,
      floorTextureId,
      wallTextureId,
      floorTextureRepeat,
      wallTextureRepeat,
    }),
    [roomPaletteId, customWallColor, customFloorColor, floorTextureId, wallTextureId, floorTextureRepeat, wallTextureRepeat]
  );

  const roomSurfaceById = useMemo(() => {
    const map = new Map<string, ResolvedRoomSurface>();
    for (const room of rooms) {
      map.set(
        room.id,
        resolveRoomSurface(
          room,
          surfaceDefaults,
          lightingMode,
          customTextures,
          builtInFloorIds,
          builtInWallIds
        )
      );
    }
    return map;
  }, [rooms, surfaceDefaults, lightingMode, customTextures, builtInFloorIds, builtInWallIds]);

  const wallSegments = useMemo(
    () => buildRoomWallSegments(rooms, openings, furniture),
    [rooms, openings, furniture]
  );

  // Split baseboards around floor doors & color per room palette
  const baseboardSegments = useMemo(() => {
    if (!isRealistic) return [];
    return buildBaseboardSegments(wallSegments).map((seg) => ({
      ...seg,
      color: roomSurfaceById.get(seg.roomId)?.baseboardColor || palette.baseboardColor,
    }));
  }, [wallSegments, isRealistic, roomSurfaceById, palette.baseboardColor]);

  return (
    <Canvas
      shadows="soft"
      style={{ width: '100%', height: '100%' }}
      gl={{ preserveDrawingBuffer: true, antialias: true }}
      onCreated={handleCanvasCreated}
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
        sunIntensity={sunIntensity}
        ambientIntensity={ambientIntensity}
        sunAzimuth={sunAzimuth}
        sunElevation={sunElevation}
        shadowSoftness={shadowSoftness}
        shadowIntensity={shadowIntensity}
      />

      <XRBridge
        exportRootRef={exportRootRef}
        bounds={bounds}
        onXRStateChange={onXRStateChange}
      />

      {/* Surrounding ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[bounds.centerX, -0.5, bounds.centerY]} receiveShadow>
        <planeGeometry args={[span * 24, span * 24]} />
        <meshStandardMaterial
          color={
            lightingMode === 'evening'
              ? (isRealistic ? '#252c3a' : '#222b3d')
              : (isRealistic ? '#c9c1b4' : '#e4e8ee')
          }
          roughness={isRealistic ? 0.92 : 1}
        />
      </mesh>

      <UnderlayFloorMesh underlay={underlay} dataUrl={underlayDataUrl} />

      {/* Exportable 3D layout (rooms + walls + openings + baseboards + furniture) */}
      <group ref={exportRootRef} name="exportable-room-layout">
        {rooms.map((room) => {
          const cx = room.x + room.width / 2;
          const cz = room.y + room.depth / 2;
          const isActive = room.id === activeRoomId;
          const surface = roomSurfaceById.get(room.id) || {
            floorColor: palette.floorColor,
            ceilingColor: palette.ceilingColor,
            floorTextureId,
            floorTextureRepeat,
          };

          const customFloorEntry = surface.floorTextureId?.startsWith('custom:')
            ? customTextures.find((t) => `custom:${t.id}` === surface.floorTextureId) || null
            : null;
          const customFloorMap = customFloorEntry
            ? getCustomTexture(customFloorEntry.dataUrl, surface.floorTextureRepeat, surface.floorTextureRepeat)
            : null;
          const floorSurface = !customFloorMap
            ? getSurfaceTexturePair(surface.floorTextureId, 'floor', surface.floorTextureRepeat, surface.floorTextureRepeat)
            : null;
          const activeFloorMap = customFloorMap || floorSurface?.map || null;
          const floorBumpMap = customFloorMap ? null : (isRealistic ? (floorSurface?.bumpMap || null) : null);

          const floorIsDark = !customFloorMap && getColorLuminance(surface.floorColor) < 120;
          const schematicFloorColor = isActive && rooms.length > 1
            ? mixHexColors(surface.floorColor, '#ffffff', floorIsDark ? 0.1 : 0.22)
            : mixHexColors(surface.floorColor, '#ffffff', floorIsDark ? 0.04 : 0.3);
          const realisticFloorColor = customFloorMap
            ? '#ffffff'
            : (isActive && rooms.length > 1
              ? mixHexColors(surface.floorColor, '#ffffff', 0.08)
              : surface.floorColor);
          const showGrid = (!isRealistic || snapToGrid) && !encloseRoom;

          return (
            <group key={room.id} name={`room-${room.id}`}>
              <mesh name={`floor-${room.id}`} rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, cz]} receiveShadow>
                <planeGeometry args={[room.width, room.depth]} />
                <meshStandardMaterial
                  key={`floor-mat-${customFloorEntry?.id || surface.floorTextureId}-${surface.floorColor}-${isRealistic ? 'r' : 's'}`}
                  color={customFloorMap ? '#ffffff' : (isRealistic ? realisticFloorColor : schematicFloorColor)}
                  map={activeFloorMap || undefined}
                  bumpMap={floorBumpMap || undefined}
                  bumpScale={isRealistic ? (floorSurface?.bumpScale || 0) : 0}
                  roughness={customFloorMap ? 0.65 : (isRealistic ? (floorSurface?.roughness ?? 0.52) : 0.92)}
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
                    color={surface.ceilingColor || palette.ceilingColor}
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
                      ? (floorIsDark ? '#9ec0f5' : '#6c9be6')
                      : (floorIsDark ? '#adb5bd' : '#94a3b8')}
                    sectionSize={gridSize * 5}
                    sectionThickness={snapToGrid ? 1.25 : 1.05}
                    sectionColor={snapToGrid
                      ? (floorIsDark ? '#c9ddff' : '#3d74cc')
                      : (floorIsDark ? '#dee2e6' : '#64748b')}
                    fadeDistance={span * 8}
                  />
                </group>
              )}
            </group>
          );
        })}

        {/* Exterior & shared interior walls with real door/window/arch cutouts */}
        {wallSegments.map((seg) => {
          const surface = roomSurfaceById.get(seg.room.id);
          if (!surface) return null;
          return (
            <WallCutMesh
              key={seg.key}
              seg={seg}
              surface={surface}
              customTextures={customTextures}
              isRealistic={isRealistic}
              encloseRoom={encloseRoom}
            />
          );
        })}

        {/* Architectural doors, windows & archways */}
        {openings.map((opening) => (
          <Opening3D
            key={opening.id}
            opening={opening}
            isSelected={opening.id === selectedOpeningId}
          />
        ))}

        {/* All room baseboards batched in a single InstancedMesh */}
        {isRealistic && (
          <InstancedBaseboards segments={baseboardSegments} color={palette.baseboardColor} />
        )}

        {/* Repeated identical furniture batched into InstancedMesh draw calls */}
        <InstancedFurnitureLayer groups={instancedGroups} />

        {/* Individual / selected / colliding / complex furniture & partitions */}
        {individualItems.map((item) => (
          <Furniture3D
            key={item.id}
            item={item}
            isSelected={selectedSet.has(item.id)}
            isColliding={collidingIds.has(item.id)}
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
  );
}

export default Scene3D;
