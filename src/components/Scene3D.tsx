import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store/useStore';
import type { RoomBounds } from '../types/domain';
import Furniture3D from './Furniture3D';
import Opening3D from './Opening3D';
import { InstancedBaseboards, InstancedFurnitureLayer } from './InstancedFurnitureLayer';
import { partitionFurnitureForInstancing } from '../utils/instancing';
import { subscribeCustomTextureLoad } from '../utils/textures';
import { FLOOR_TEXTURES, WALL_TEXTURES } from '../utils/primitives';
import { type ResolvedPalette, type ResolvedRoomSurface, resolveRoomSurface } from '../utils/palettes';
import { buildBaseboardSegments, buildRoomWallSegments } from '../utils/architecture';
import { analyzeErgonomics } from '../utils/ergonomics';
import { ErgonomicsOverlay3D, SnapGuides3D, UnderlayFloorMesh } from './scene3d/SceneOverlays3D';
import { RoomFloorMesh, WallCutMesh } from './scene3d/RoomShell3D';
import { SceneLighting } from './scene3d/SceneLighting3D';
import { CameraRig, DragController, WalkthroughController, XRBridge } from './scene3d/SceneControllers3D';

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
    showErgonomics,
    activeSnapGuides,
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
  } = useStore(
    useShallow((s) => ({
      rooms: s.rooms,
      activeRoomId: s.activeRoomId,
      furniture: s.furniture,
      openings: s.openings,
      selectFurniture: s.selectFurniture,
      clearSelection: s.clearSelection,
      selectedId: s.selectedId,
      selectedIds: s.selectedIds,
      selectedOpeningId: s.selectedOpeningId,
      renderMode: s.renderMode,
      editMode: s.editMode,
      lightingMode: s.lightingMode,
      shadowsEnabled: s.shadowsEnabled,
      sunIntensity: s.sunIntensity,
      ambientIntensity: s.ambientIntensity,
      sunAzimuth: s.sunAzimuth,
      sunElevation: s.sunElevation,
      shadowSoftness: s.shadowSoftness,
      shadowIntensity: s.shadowIntensity,
      snapToGrid: s.snapToGrid,
      gridSize: s.gridSize,
      showErgonomics: s.showErgonomics,
      activeSnapGuides: s.activeSnapGuides,
      walkthroughMode: s.walkthroughMode,
      setWalkthroughMode: s.setWalkthroughMode,
      eyeHeight: s.eyeHeight,
      setEyeHeight: s.setEyeHeight,
      roomPaletteId: s.roomPaletteId,
      customWallColor: s.customWallColor,
      customFloorColor: s.customFloorColor,
      floorTextureId: s.floorTextureId,
      wallTextureId: s.wallTextureId,
      floorTextureRepeat: s.floorTextureRepeat,
      wallTextureRepeat: s.wallTextureRepeat,
      customTextures: s.customTextures,
      underlay: s.underlay,
      underlayDataUrl: s.underlayDataUrl,
    }))
  );

  const exportRootRef = useRef<THREE.Group | null>(null);
  const cleanupContextRef = useRef<(() => void) | null>(null);
  const [, setFloorTexTick] = useState(0);

  useEffect(() => {
    const unsubs = customTextures.map((tex) =>
      subscribeCustomTextureLoad(tex.dataUrl, () => setFloorTexTick((v) => v + 1))
    );
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [customTextures]);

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

  const baseboardSegments = useMemo(() => {
    if (!isRealistic) return [];
    return buildBaseboardSegments(wallSegments).map((seg) => ({
      ...seg,
      color: roomSurfaceById.get(seg.roomId)?.baseboardColor || palette.baseboardColor,
    }));
  }, [wallSegments, isRealistic, roomSurfaceById, palette.baseboardColor]);

  const ergonomicsReport = useMemo(
    () => (showErgonomics ? analyzeErgonomics(rooms, furniture, openings) : null),
    [showErgonomics, rooms, furniture, openings]
  );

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

      <group ref={exportRootRef} name="exportable-room-layout">
        {rooms.map((room) => (
          <RoomFloorMesh
            key={room.id}
            room={room}
            roomCount={rooms.length}
            isActive={room.id === activeRoomId}
            surface={roomSurfaceById.get(room.id)}
            palette={palette}
            floorTextureId={floorTextureId}
            floorTextureRepeat={floorTextureRepeat}
            customTextures={customTextures}
            isRealistic={isRealistic}
            encloseRoom={encloseRoom}
            snapToGrid={snapToGrid}
            gridSize={gridSize}
            span={span}
          />
        ))}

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

        {openings.map((opening) => (
          <Opening3D
            key={opening.id}
            opening={opening}
            isSelected={opening.id === selectedOpeningId}
          />
        ))}

        {isRealistic && (
          <InstancedBaseboards segments={baseboardSegments} color={palette.baseboardColor} />
        )}

        <InstancedFurnitureLayer groups={instancedGroups} />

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

      {ergonomicsReport && !walkthroughMode && (
        <ErgonomicsOverlay3D report={ergonomicsReport} />
      )}

      {activeSnapGuides.length > 0 && !walkthroughMode && (
        <SnapGuides3D guides={activeSnapGuides} />
      )}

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
