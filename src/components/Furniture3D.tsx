import { type ReactElement, useEffect, useMemo, useRef, useState } from 'react';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { Edges, Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../store/useStore';
import type { ArchitecturalOpening, FurnitureItem } from '../types/domain';
import { loadCustomModelTemplate, type ParsedModelTemplate } from '../utils/customModels';
import { rotationToRadians } from '../utils/rotation';
import {
  getCustomTexture,
  getItemMaterialName,
  getMaterialBumpMap,
  getMaterialBumpScale,
  getMaterialMap,
  getSurfaceTexturePair,
} from '../utils/textures';
import {
  computeWallCutPieces,
  isPartitionItem,
  resolveOpeningTransform,
} from '../utils/architecture';
import { FLOOR_TEXTURES, WALL_TEXTURES } from '../utils/primitives';
import { resolveRoomSurface } from '../utils/palettes';
import { createArchSpandrelsGeometry, createCutBoxGeometry } from '../utils/wallGeometry';

interface SolidPartitionMeshProps {
  item: FurnitureItem;
  isRealistic: boolean;
  isColliding: boolean;
  hovered: boolean;
  isSelected: boolean;
  mainMaterial: ReactElement;
  onPointerDown: (e: ThreeEvent<PointerEvent>) => void;
}

function SolidPartitionMesh({
  item,
  isRealistic,
  isColliding,
  hovered,
  isSelected,
  mainMaterial,
  onPointerDown,
}: SolidPartitionMeshProps) {
  const {
    rooms,
    activeRoomId,
    openings,
    lightingMode,
    roomPaletteId,
    customWallColor,
    customFloorColor,
    floorTextureId,
    wallTextureId,
    floorTextureRepeat,
    wallTextureRepeat,
    customTextures,
  } = useStore();

  const builtInFloorIds = useMemo(() => new Set(FLOOR_TEXTURES.map((t) => t.id)), []);
  const builtInWallIds = useMemo(() => new Set(WALL_TEXTURES.map((t) => t.id)), []);

  const cx = item.x + item.width / 2;
  const cy = item.y + item.depth / 2;
  const hostRoom = useMemo(() => {
    const inside = rooms.find(
      (r) => cx >= r.x && cx <= r.x + r.width && cy >= r.y && cy <= r.y + r.depth
    );
    return inside || rooms.find((r) => r.id === activeRoomId) || rooms[0];
  }, [rooms, activeRoomId, cx, cy]);

  const matchWall = item.matchRoomWall !== false;
  const surface = useMemo(
    () => resolveRoomSurface(
      hostRoom,
      {
        roomPaletteId,
        customWallColor,
        customFloorColor,
        floorTextureId,
        wallTextureId,
        floorTextureRepeat,
        wallTextureRepeat,
      },
      lightingMode,
      customTextures,
      builtInFloorIds,
      builtInWallIds
    ),
    [
      hostRoom,
      roomPaletteId,
      customWallColor,
      customFloorColor,
      floorTextureId,
      wallTextureId,
      floorTextureRepeat,
      wallTextureRepeat,
      lightingMode,
      customTextures,
      builtInFloorIds,
      builtInWallIds,
    ]
  );

  const localOpenings = useMemo(() => {
    const list: Array<{
      opening: ArchitecturalOpening;
      localStart: number;
      localEnd: number;
      sillHeight: number;
      topHeight: number;
      archTop: boolean;
    }> = [];
    for (const op of openings) {
      if (op.hostType !== 'partition' || op.partitionId !== item.id) continue;
      const tr = resolveOpeningTransform(op, rooms, [item]);
      if (!tr) continue;
      const localStart = Math.max(0, tr.offset - tr.width / 2);
      const localEnd = Math.min(item.width, tr.offset + tr.width / 2);
      list.push({
        opening: op,
        localStart,
        localEnd,
        sillHeight: tr.sillHeight,
        topHeight: tr.sillHeight + tr.height,
        archTop: Boolean(op.archTop),
      });
    }
    return list;
  }, [openings, rooms, item]);

  const pieces = useMemo(
    () => computeWallCutPieces(item.width, item.height, localOpenings),
    [item.width, item.height, localOpenings]
  );

  const boxGeometries = useMemo(
    () => pieces.map((p) => ({
      piece: p,
      geom: createCutBoxGeometry(p, item.width, item.height, item.depth),
    })),
    [pieces, item.width, item.height, item.depth]
  );

  const spandrels = useMemo(() => {
    const list: Array<{ key: string; pos: [number, number, number]; geom: THREE.ExtrudeGeometry }> = [];
    for (const lo of localOpenings) {
      const w = lo.localEnd - lo.localStart;
      const archR = w / 2;
      if (!lo.archTop || lo.topHeight > item.height || lo.topHeight - lo.sillHeight <= archR + 8) continue;
      const archBaseY = lo.topHeight - archR;
      const geom = createArchSpandrelsGeometry(
        w,
        archR,
        item.depth,
        item.width,
        item.height,
        lo.localStart,
        archBaseY
      );
      list.push({
        key: `spandrel-${lo.opening.id}`,
        pos: [lo.localStart + w / 2 - item.width / 2, archBaseY, 0],
        geom,
      });
    }
    return list;
  }, [localOpenings, item.width, item.height, item.depth]);

  useEffect(() => () => {
    boxGeometries.forEach((b) => b.geom.dispose());
  }, [boxGeometries]);

  useEffect(() => () => {
    spandrels.forEach((s) => s.geom.dispose());
  }, [spandrels]);

  // Material when matching room walls vs custom color/texture override
  const customWallEntry = matchWall && surface.wallTextureId?.startsWith('custom:')
    ? customTextures.find((t) => `custom:${t.id}` === surface.wallTextureId) || null
    : null;
  const customWallMap = customWallEntry
    ? getCustomTexture(customWallEntry.dataUrl, surface.wallTextureRepeat, surface.wallTextureRepeat)
    : null;
  const wallRepeatY = Math.max(1, Math.round(surface.wallTextureRepeat * 0.6 * 2) / 2);
  const wallSurface = matchWall && !customWallMap
    ? getSurfaceTexturePair(surface.wallTextureId, 'wall', surface.wallTextureRepeat, wallRepeatY)
    : null;

  const partMaterial = matchWall ? (
    <meshStandardMaterial
      key={`part-wall-${surface.wallTextureId}-${surface.wallColor}-${isRealistic ? 'r' : 's'}`}
      color={isColliding ? '#e0455a' : hovered ? '#ffcc00' : (customWallMap ? '#ffffff' : surface.wallColor)}
      map={(customWallMap || wallSurface?.map) || undefined}
      bumpMap={!customWallMap && isRealistic ? (wallSurface?.bumpMap || undefined) : undefined}
      bumpScale={!customWallMap && isRealistic ? (wallSurface?.bumpScale || 0) : 0}
      emissive={isColliding ? '#7a1220' : '#000000'}
      emissiveIntensity={isColliding ? 0.6 : 0}
      roughness={customWallMap ? 0.78 : (isRealistic ? (wallSurface?.roughness ?? 0.88) : 0.94)}
      metalness={0}
      transparent={isSelected}
      opacity={isSelected ? 0.9 : 1}
    />
  ) : mainMaterial;

  const capTopPieces = useMemo(
    () => (item.type === 'half-wall'
      ? pieces.filter((p) => Math.abs(p.y1 - item.height) < 0.5)
      : []),
    [item.type, item.height, pieces]
  );

  return (
    <group>
      {boxGeometries.map(({ piece, geom }, idx) => (
        <group key={`p-${idx}`} position={[piece.cx, piece.cy, 0]}>
          <mesh geometry={geom} onPointerDown={onPointerDown} castShadow receiveShadow>
            {partMaterial}
          </mesh>
          {!isRealistic && (
            <Edges geometry={geom} />
          )}
        </group>
      ))}

      {spandrels.map((s) => (
        <mesh
          key={s.key}
          geometry={s.geom}
          position={s.pos}
          onPointerDown={onPointerDown}
          castShadow
          receiveShadow
        >
          {partMaterial}
        </mesh>
      ))}

      {capTopPieces.map((p, i) => (
        <mesh
          key={`cap-${i}`}
          position={[p.cx, item.height + 1.5, 0]}
          onPointerDown={onPointerDown}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[p.w + 2, 3, item.depth + 3]} />
          <meshStandardMaterial color={surface.baseboardColor || '#e2ddd3'} roughness={0.62} />
        </mesh>
      ))}
    </group>
  );
}

interface CustomModelMeshProps {
  item: FurnitureItem;
  isRealistic: boolean;
  isColliding: boolean;
  hovered: boolean;
  isSelected: boolean;
  baseColor: string;
  patternMap: THREE.Texture | null;
  bumpMap: THREE.CanvasTexture | null;
  bumpScale: number;
  onPointerDown: (e: ThreeEvent<PointerEvent>) => void;
}

function CustomModelMesh({
  item,
  isRealistic,
  isColliding,
  hovered,
  isSelected,
  baseColor,
  patternMap,
  bumpMap,
  bumpScale,
  onPointerDown,
}: CustomModelMeshProps) {
  const customModels = useStore((s) => s.customModels);
  const modelEntry = useMemo(
    () => customModels.find((m) => m.id === item.customModelId) || null,
    [customModels, item.customModelId]
  );

  const [template, setTemplate] = useState<ParsedModelTemplate | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!modelEntry) {
      setTemplate(null);
      setLoadFailed(true);
      return undefined;
    }
    setLoadFailed(false);
    loadCustomModelTemplate(modelEntry)
      .then((res) => {
        if (!cancelled) setTemplate(res);
      })
      .catch(() => {
        if (!cancelled) {
          setTemplate(null);
          setLoadFailed(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [modelEntry]);

  const clonedScene = useMemo(() => {
    if (!template?.scene) return null;
    const copy = template.scene.clone(true);
    copy.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.userData.__origMaterial = mesh.material;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    return copy;
  }, [template]);

  const useOriginal = item.useOriginalMaterial !== false;

  useEffect(() => {
    if (!clonedScene) return undefined;
    const createdMaterials: THREE.Material[] = [];
    const needsOverride = !useOriginal || hovered || isColliding || isSelected;

    if (!needsOverride) {
      clonedScene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh && mesh.userData.__origMaterial) {
          mesh.material = mesh.userData.__origMaterial as THREE.Material | THREE.Material[];
        }
      });
      return undefined;
    }

    if (useOriginal && !hovered && !isColliding && isSelected) {
      clonedScene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.userData.__origMaterial) return;
        const orig = mesh.userData.__origMaterial as THREE.Material | THREE.Material[];
        const cloneMat = (m: THREE.Material): THREE.Material => {
          const c = m.clone();
          c.transparent = true;
          c.opacity = Math.min(m.opacity ?? 1, 0.92);
          createdMaterials.push(c);
          return c;
        };
        mesh.material = Array.isArray(orig) ? orig.map(cloneMat) : cloneMat(orig);
      });
      return () => {
        createdMaterials.forEach((m) => m.dispose?.());
      };
    }

    const overrideMat = new THREE.MeshStandardMaterial({
      color: baseColor || '#cbd5e1',
      map: (!useOriginal && patternMap) ? patternMap : null,
      bumpMap: (!useOriginal && bumpMap) ? bumpMap : null,
      bumpScale: (!useOriginal && bumpMap) ? bumpScale : 0,
      emissive: new THREE.Color(isColliding ? '#7a1220' : hovered ? '#4d3a00' : '#000000'),
      emissiveIntensity: isColliding ? 0.6 : hovered ? 0.25 : 0,
      roughness: isRealistic ? (item.roughness !== undefined ? item.roughness : 0.48) : 0.86,
      metalness: isRealistic ? (item.metalness !== undefined ? item.metalness : 0.05) : 0.04,
      transparent: Boolean(item.transparent || isSelected),
      opacity: isSelected ? 0.9 : (item.opacity || 1),
    });
    createdMaterials.push(overrideMat);

    clonedScene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.material = overrideMat;
      }
    });

    return () => {
      createdMaterials.forEach((m) => m.dispose?.());
    };
  }, [
    clonedScene,
    useOriginal,
    hovered,
    isColliding,
    isSelected,
    baseColor,
    patternMap,
    bumpMap,
    bumpScale,
    isRealistic,
    item.roughness,
    item.metalness,
    item.transparent,
    item.opacity,
  ]);

  if (!clonedScene || !template) {
    return (
      <group position={[0, item.height / 2, 0]}>
        <mesh onPointerDown={onPointerDown} castShadow receiveShadow>
          <boxGeometry args={[item.width, item.height, item.depth]} />
          <meshStandardMaterial
            color={loadFailed ? '#94a3b8' : '#cbd5e1'}
            roughness={0.8}
            transparent
            opacity={0.72}
          />
        </mesh>
        <Edges>
          <boxGeometry args={[item.width, item.height, item.depth]} />
        </Edges>
      </group>
    );
  }

  const { rawSize, rawMin } = template;
  const sx = item.width / Math.max(0.001, rawSize.x);
  const sy = item.height / Math.max(0.001, rawSize.y);
  const sz = item.depth / Math.max(0.001, rawSize.z);
  const cx = rawMin.x + rawSize.x / 2;
  const cz = rawMin.z + rawSize.z / 2;

  return (
    <group
      position={[-cx * sx, -rawMin.y * sy, -cz * sz]}
      scale={[sx, sy, sz]}
      onPointerDown={onPointerDown}
    >
      <primitive object={clonedScene} />
    </group>
  );
}

interface Furniture3DProps {
  item: FurnitureItem;
  isSelected: boolean;
  isColliding?: boolean;
  onClick: () => void;
}

function Furniture3D({ item, isSelected, isColliding = false, onClick }: Furniture3DProps) {
  const groupRef = useRef<THREE.Group | null>(null);
  const [hovered, setHovered] = useState(false);
  const { renderMode, editMode, toggleSelectFurniture, lightingMode, customTextures, showDimensions, walkthroughMode } = useStore();
  const { gl } = useThree();

  useFrame((state) => {
    if (!groupRef.current) return;
    // Subtle wobble while selected, reset when deselected
    groupRef.current.rotation.y = isSelected
      ? Math.sin(state.clock.elapsedTime * 2) * 0.05
      : 0;
  });

  const rotationRad = rotationToRadians(item.rotation);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (editMode && (e.shiftKey || e.ctrlKey || e.metaKey)) {
      toggleSelectFurniture(item.id);
    } else {
      onClick();
    }
  };

  // Add pointerDown handler for drag controller
  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (window.__onFurniturePointerDown) {
      window.__onFurniturePointerDown(e);
    }
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(true);
    if (editMode) {
      gl.domElement.style.cursor = 'grab';
    }
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(false);
    if (editMode) {
      gl.domElement.style.cursor = 'default';
    }
  };

  const isRealistic = renderMode === 'realistic';
  const customTexEntry = item.customTextureId
    ? customTextures.find((t) => t.id === item.customTextureId) || null
    : null;
  const repeat = item.textureRepeat || 2;
  const customMap = customTexEntry ? getCustomTexture(customTexEntry.dataUrl, repeat, repeat) : null;
  const materialName = customTexEntry ? null : getItemMaterialName(item);
  const patternMap = customMap || (isRealistic ? getMaterialMap(materialName) : null);
  const bumpMap = customMap ? null : (isRealistic ? getMaterialBumpMap(materialName) : null);
  const bumpScale = customMap ? 0 : (isRealistic && materialName ? getMaterialBumpScale(materialName) : 0);
  const baseColor = isColliding
    ? '#e0455a'
    : hovered
      ? '#ffcc00'
      : customMap
        ? '#ffffff'
        : item.color;

  const mainMaterial = (
    <meshStandardMaterial
      key={`mat-${customTexEntry?.id || materialName || 'solid'}-${isRealistic ? 'r' : 's'}`}
      color={baseColor}
      map={patternMap || undefined}
      bumpMap={bumpMap || undefined}
      bumpScale={bumpScale}
      emissive={isColliding ? '#7a1220' : '#000000'}
      emissiveIntensity={isColliding ? 0.6 : 0}
      roughness={isRealistic ? (item.roughness !== undefined ? item.roughness : 0.45) : 0.88}
      metalness={isRealistic ? (item.metalness !== undefined ? item.metalness : 0) : 0.04}
      envMapIntensity={isRealistic ? ((item.metalness || 0) > 0.4 || item.transparent ? 1.35 : 1.0) : 0}
      transparent={Boolean(item.transparent)}
      opacity={isSelected ? 0.9 : (item.opacity || 1)}
    />
  );

  // Small helper for the newer models: a box with pointer handlers,
  // an optional custom material and optional schematic edges.
  const renderBox = (
    key: string,
    position: [number, number, number],
    size: [number, number, number],
    material: ReactElement = mainMaterial,
    edges = false
  ) => (
    <group key={key} position={position}>
      <mesh onPointerDown={handlePointerDown} castShadow receiveShadow>
        <boxGeometry args={size} />
        {material}
      </mesh>
      {edges && (
        <Edges>
          <boxGeometry args={size} />
        </Edges>
      )}
    </group>
  );

  const renderPouf = (realistic: boolean) => {
    const radius = Math.min(item.width, item.depth) / 2;
    const cushionH = item.height * 0.35;
    const baseH = item.height - cushionH;
    const segments = realistic ? 32 : 16;
    return (
      <group>
        <mesh position={[0, baseH / 2, 0]} onPointerDown={handlePointerDown} castShadow receiveShadow>
          <cylinderGeometry args={[radius, radius, baseH, segments]} />
          {mainMaterial}
        </mesh>
        {!realistic && (
          <Edges position={[0, baseH / 2, 0]}>
            <cylinderGeometry args={[radius, radius, baseH, segments]} />
          </Edges>
        )}
        <mesh position={[0, baseH + cushionH / 2, 0]} onPointerDown={handlePointerDown} castShadow receiveShadow>
          <cylinderGeometry args={[radius * 0.94, radius, cushionH, segments]} />
          {mainMaterial}
        </mesh>
        {!realistic && (
          <Edges position={[0, baseH + cushionH / 2, 0]}>
            <cylinderGeometry args={[radius * 0.94, radius, cushionH, segments]} />
          </Edges>
        )}
      </group>
    );
  };

  const renderRoundTable = (realistic: boolean) => {
    const radius = Math.min(item.width, item.depth) / 2;
    const topT = realistic ? 6 : 5;
    const baseH = realistic ? 6 : 4;
    const pedestalH = Math.max(4, item.height - topT - baseH);
    const segments = realistic ? 48 : 24;
    const darkMetal = (
      <meshStandardMaterial color="#3a3330" roughness={0.4} metalness={0.6} />
    );
    return (
      <group>
        <mesh position={[0, item.height - topT / 2, 0]} onPointerDown={handlePointerDown} castShadow receiveShadow>
          <cylinderGeometry args={[radius, radius, topT, segments]} />
          {mainMaterial}
        </mesh>
        {!realistic && (
          <Edges position={[0, item.height - topT / 2, 0]}>
            <cylinderGeometry args={[radius, radius, topT, segments]} />
          </Edges>
        )}
        <mesh position={[0, baseH + pedestalH / 2, 0]} onPointerDown={handlePointerDown} castShadow>
          <cylinderGeometry args={[radius * 0.12, radius * 0.17, pedestalH, 16]} />
          {darkMetal}
        </mesh>
        <mesh position={[0, baseH / 2, 0]} onPointerDown={handlePointerDown} castShadow receiveShadow>
          <cylinderGeometry args={[radius * 0.42, radius * 0.5, baseH, realistic ? 32 : 16]} />
          {darkMetal}
        </mesh>
        {!realistic && (
          <Edges position={[0, baseH / 2, 0]}>
            <cylinderGeometry args={[radius * 0.42, radius * 0.5, baseH, 16]} />
          </Edges>
        )}
      </group>
    );
  };

  const renderSofaCorner = (realistic: boolean) => {
    const seatH = item.height * 0.4;
    const backH = item.height - seatH;
    const armW = realistic ? 12 : 10;
    const backT = realistic ? 12 : 10;
    const armH = Math.max(18, item.height * 0.32);
    const mainDepth = item.depth * 0.55;
    const chaiseDepth = item.depth - mainDepth;
    const chaiseW = item.width * 0.38;
    const mainZ = -item.depth / 2 + mainDepth / 2;
    const chaiseZ = item.depth / 2 - chaiseDepth / 2;
    const chaiseX = -item.width / 2 + chaiseW / 2;
    const edges = !realistic;
    return (
      <group>
        {renderBox('main-seat', [0, seatH / 2, mainZ], [item.width, seatH, mainDepth], mainMaterial, edges)}
        {renderBox('chaise-seat', [chaiseX, seatH / 2, chaiseZ], [chaiseW, seatH, chaiseDepth], mainMaterial, edges)}
        {renderBox('back', [0, seatH + backH / 2, -item.depth / 2 + backT / 2], [item.width, backH, backT], mainMaterial, edges)}
        {renderBox('arm-right', [item.width / 2 - armW / 2, seatH + armH / 2, mainZ], [armW, armH, mainDepth], mainMaterial, edges)}
        {renderBox('arm-left', [-item.width / 2 + armW / 2, seatH + armH / 2, mainZ], [armW, armH, mainDepth], mainMaterial, edges)}
      </group>
    );
  };

  const handleColor = (
    <meshStandardMaterial color="#b9b3aa" metalness={0.85} roughness={0.25} />
  );

  const renderDresser = (realistic: boolean) => {
    const drawers = 3;
    const gap = 4;
    const frontT = realistic ? 2.5 : 2;
    const drawerH = Math.max(4, (item.height - gap * (drawers + 1)) / drawers);
    const edges = !realistic;
    return (
      <group>
        {renderBox('dresser-body', [0, item.height / 2, 0], [item.width, item.height, item.depth], mainMaterial, edges)}
        {Array.from({ length: drawers }).map((_, i) => {
          const y = gap + drawerH / 2 + i * (drawerH + gap);
          return (
            <group key={i}>
              {renderBox(
                `drawer-${i}`,
                [0, y, item.depth / 2 + frontT / 2],
                [item.width - 8, drawerH, frontT],
                mainMaterial,
                edges
              )}
              {realistic ? (
                <mesh
                  position={[0, y, item.depth / 2 + frontT + 1.6]}
                  rotation={[0, 0, Math.PI / 2]}
                  onPointerDown={handlePointerDown}
                  castShadow
                >
                  <cylinderGeometry args={[1.1, 1.1, Math.min(24, item.width * 0.22), 10]} />
                  {handleColor}
                </mesh>
              ) : (
                <mesh position={[0, y, item.depth / 2 + frontT + 0.8]} onPointerDown={handlePointerDown}>
                  <boxGeometry args={[Math.min(24, item.width * 0.25), 2, 1.5]} />
                  {handleColor}
                </mesh>
              )}
            </group>
          );
        })}
      </group>
    );
  };

  const renderSideboard = (realistic: boolean) => {
    const legH = Math.max(8, item.height * 0.18);
    const legW = realistic ? 5 : 4;
    const bodyH = item.height - legH;
    const bodyY = legH + bodyH / 2;
    const doorT = realistic ? 2.5 : 2;
    const doors = 3;
    const doorW = (item.width - 8) / doors;
    const edges = !realistic;
    return (
      <group>
        {renderBox('sideboard-body', [0, bodyY, 0], [item.width, bodyH, item.depth], mainMaterial, edges)}
        {([-1, 1] as const).flatMap((sx) => ([-1, 1] as const).map((sz) => [sx, sz] as const)).map(([sx, sz], i) => (
          <group key={i}>
            {renderBox(
              `leg-${i}`,
              [sx * (item.width / 2 - legW / 2), legH / 2, sz * (item.depth / 2 - legW / 2)],
              [legW, legH, legW],
              mainMaterial,
              edges
            )}
          </group>
        ))}
        {Array.from({ length: doors }).map((_, i) => {
          const x = -item.width / 2 + 4 + doorW * (i + 0.5);
          return (
            <group key={i}>
              {renderBox(
                `door-${i}`,
                [x, bodyY, item.depth / 2 + doorT / 2],
                [doorW - 2, bodyH - 6, doorT],
                mainMaterial,
                edges
              )}
              {realistic ? (
                <mesh
                  position={[x + (i % 2 === 0 ? doorW * 0.32 : -doorW * 0.32), bodyY, item.depth / 2 + doorT + 1.4]}
                  rotation={[Math.PI / 2, 0, 0]}
                  onPointerDown={handlePointerDown}
                  castShadow
                >
                  <cylinderGeometry args={[1.2, 1.2, 3, 10]} />
                  {handleColor}
                </mesh>
              ) : (
                <mesh
                  position={[x + (i % 2 === 0 ? doorW * 0.32 : -doorW * 0.32), bodyY, item.depth / 2 + doorT + 0.8]}
                  onPointerDown={handlePointerDown}
                >
                  <boxGeometry args={[3, 6, 1.5]} />
                  {handleColor}
                </mesh>
              )}
            </group>
          );
        })}
      </group>
    );
  };

  const renderBunkBed = (realistic: boolean) => {
    const postW = realistic ? 6 : 5;
    const frameT = realistic ? 6 : 5;
    const mattressH = realistic ? 18 : 16;
    const lowerTop = item.height * 0.22;
    const upperTop = item.height * 0.7;
    const lowerMattressY = lowerTop;
    const upperMattressY = upperTop;
    const lowerFrameY = lowerMattressY - mattressH / 2 - frameT / 2;
    const upperFrameY = upperMattressY - mattressH / 2 - frameT / 2;
    const edges = !realistic;
    const frameMat = mainMaterial;
    const mattressMat = (
      <meshStandardMaterial color="#ece7dd" roughness={0.95} metalness={0} />
    );
    const pillowMat = (
      <meshStandardMaterial color="#ffffff" roughness={0.9} metalness={0} />
    );
    const ladderX = item.width / 2 - 14;
    const ladderZ = item.depth / 2 + 2;
    const ladderTop = upperMattressY + mattressH / 2 + 4;
    const rungCount = Math.max(2, Math.floor((lowerTop - 12) / 16));
    return (
      <group>
        {/* Corner posts */}
        {([
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ] as const).map(([sx, sz], i) => (
          <group key={i}>
            {renderBox(
              `post-${i}`,
              [sx * (item.width / 2 - postW / 2), item.height / 2, sz * (item.depth / 2 - postW / 2)],
              [postW, item.height, postW],
              frameMat,
              edges
            )}
          </group>
        ))}
        {/* Frames */}
        {renderBox('lower-frame', [0, lowerFrameY, 0], [item.width, frameT, item.depth], frameMat, edges)}
        {renderBox('upper-frame', [0, upperFrameY, 0], [item.width, frameT, item.depth], frameMat, edges)}
        {/* Mattresses */}
        {renderBox('lower-mattress', [0, lowerMattressY, 0], [item.width - 6, mattressH, item.depth - 6], mattressMat, edges)}
        {renderBox('upper-mattress', [0, upperMattressY, 0], [item.width - 6, mattressH, item.depth - 6], mattressMat, edges)}
        {/* Pillows */}
        {renderBox('lower-pillow', [0, lowerMattressY + mattressH / 2 + 2.5, -item.depth / 2 + 22], [item.width * 0.55, 5, 24], pillowMat, edges)}
        {renderBox('upper-pillow', [0, upperMattressY + mattressH / 2 + 2.5, -item.depth / 2 + 22], [item.width * 0.55, 5, 24], pillowMat, edges)}
        {/* Safety rail on the upper bunk (front) */}
        {renderBox('rail', [0, upperMattressY + mattressH / 2 + 12, item.depth / 2 - postW / 2], [item.width - postW * 2, 3, 3], frameMat, edges)}
        {/* Ladder */}
        {renderBox('ladder-left', [ladderX - 7, ladderTop / 2, ladderZ], [3, ladderTop, 3], frameMat, edges)}
        {renderBox('ladder-right', [ladderX + 7, ladderTop / 2, ladderZ], [3, ladderTop, 3], frameMat, edges)}
        {Array.from({ length: rungCount }).map((_, i) => {
          const y = 10 + i * ((ladderTop - 20) / Math.max(1, rungCount - 1));
          return renderBox(`rung-${i}`, [ladderX, y, ladderZ], [17, 2.5, 2.5], frameMat, edges);
        })}
      </group>
    );
  };

  const renderRug = (realistic: boolean) => {
    const thickness = Math.max(1, item.height || 2);
    const edges = !realistic;
    return (
      <group>
        {renderBox('rug', [0, thickness / 2 + 0.2, 0], [item.width, thickness, item.depth], mainMaterial, edges)}
      </group>
    );
  };

  const renderFloorLamp = (realistic: boolean) => {
    const width = Math.min(item.width, item.depth);
    const baseRadius = width * 0.32;
    const baseH = realistic ? 5 : 4;
    const poleRadius = Math.max(1.2, width * 0.03);
    const shadeH = item.height * 0.22;
    const shadeTopR = width * 0.26;
    const shadeBottomR = width * 0.48;
    const shadeY = item.height - shadeH / 2;
    const poleTop = item.height - shadeH;
    const poleH = Math.max(4, poleTop - baseH);
    const isEvening = lightingMode === 'evening';
    const shadeMaterial = (
      <meshStandardMaterial
        color="#f4e6c8"
        emissive="#ffd58a"
        emissiveIntensity={isEvening ? (realistic ? 1.55 : 1.15) : (realistic ? 0.65 : 0)}
        roughness={0.85}
        metalness={0}
      />
    );
    const segments = realistic ? 32 : 16;
    return (
      <group>
        {isEvening && (
          <pointLight
            position={[0, shadeY - shadeH * 0.15, 0]}
            color="#ffd18a"
            intensity={realistic ? 0.95 : 0.65}
            distance={320}
            decay={0}
          />
        )}
        <mesh position={[0, baseH / 2, 0]} onPointerDown={handlePointerDown} castShadow receiveShadow>
          <cylinderGeometry args={[baseRadius, baseRadius * 1.1, baseH, segments]} />
          {mainMaterial}
        </mesh>
        {!realistic && (
          <Edges position={[0, baseH / 2, 0]}>
            <cylinderGeometry args={[baseRadius, baseRadius * 1.1, baseH, segments]} />
          </Edges>
        )}
        <mesh position={[0, baseH + poleH / 2, 0]} onPointerDown={handlePointerDown} castShadow>
          <cylinderGeometry args={[poleRadius, poleRadius, poleH, 12]} />
          {mainMaterial}
        </mesh>
        <mesh position={[0, shadeY, 0]} onPointerDown={handlePointerDown} castShadow={!isEvening}>
          <cylinderGeometry args={[shadeTopR, shadeBottomR, shadeH, segments]} />
          {shadeMaterial}
        </mesh>
        {!realistic && (
          <Edges position={[0, shadeY, 0]}>
            <cylinderGeometry args={[shadeTopR, shadeBottomR, shadeH, segments]} />
          </Edges>
        )}
      </group>
    );
  };

  const renderPlant = (realistic: boolean) => {
    const width = Math.min(item.width, item.depth);
    const potH = item.height * 0.32;
    const rimH = Math.max(2, potH * 0.1);
    const topR = width * 0.5;
    const bottomR = width * 0.38;
    const stemH = Math.max(4, item.height * 0.45);
    const leafR = width * 0.24;
    const foliageY = potH + stemH;
    const segments = realistic ? 24 : 12;
    const stemMat = (
      <meshStandardMaterial color="#5b4332" roughness={0.9} metalness={0} />
    );
    const soilMat = (
      <meshStandardMaterial color="#3d2f24" roughness={1} metalness={0} />
    );
    const leafMats = ['#3f7d4a', '#4b8f56', '#356b40', '#4f9a5b'];
    const leafMat = (i: number) => (
      <meshStandardMaterial color={leafMats[i % leafMats.length]} roughness={0.85} metalness={0} />
    );
    const leaves: Array<{ pos: [number, number, number]; r: number; key: string }> = [
      { pos: [0, 0, 0], r: leafR * 1.2, key: 'top' },
      { pos: [leafR * 0.95, -leafR * 0.35, 0], r: leafR, key: 'r' },
      { pos: [-leafR * 0.95, -leafR * 0.25, leafR * 0.2], r: leafR, key: 'l' },
      { pos: [0, -leafR * 0.45, leafR * 0.85], r: leafR * 0.9, key: 'f' },
      { pos: [0, -leafR * 0.3, -leafR * 0.85], r: leafR * 0.9, key: 'b' },
      { pos: [leafR * 0.35, leafR * 0.55, leafR * 0.35], r: leafR * 0.8, key: 'tr' },
    ];
    return (
      <group>
        {/* Pot */}
        <mesh position={[0, potH / 2, 0]} onPointerDown={handlePointerDown} castShadow receiveShadow>
          <cylinderGeometry args={[topR, bottomR, potH, segments]} />
          {mainMaterial}
        </mesh>
        {!realistic && (
          <Edges position={[0, potH / 2, 0]}>
            <cylinderGeometry args={[topR, bottomR, potH, segments]} />
          </Edges>
        )}
        <mesh position={[0, potH - rimH / 2, 0]} onPointerDown={handlePointerDown} castShadow>
          <cylinderGeometry args={[topR + 1.2, topR + 1.2, rimH, segments]} />
          {mainMaterial}
        </mesh>
        {/* Soil */}
        <mesh position={[0, potH + 0.4, 0]} onPointerDown={handlePointerDown}>
          <cylinderGeometry args={[topR - 0.8, topR - 0.8, 1.4, segments]} />
          {soilMat}
        </mesh>
        {/* Stem */}
        <mesh position={[0, potH + stemH / 2 - 1, 0]} onPointerDown={handlePointerDown} castShadow>
          <cylinderGeometry args={[1.1, 1.8, stemH, 8]} />
          {stemMat}
        </mesh>
        {/* Foliage */}
        {leaves.map((leaf, i) => (
          <mesh
            key={leaf.key}
            position={[leaf.pos[0], foliageY + leaf.pos[1], leaf.pos[2]]}
            onPointerDown={handlePointerDown}
            castShadow
            receiveShadow
          >
            <sphereGeometry args={[leaf.r, realistic ? 20 : 12, realistic ? 16 : 10]} />
            {leafMat(i)}
          </mesh>
        ))}
      </group>
    );
  };

  const renderGlassPartition = (realistic: boolean) => {
    const frameT = 3.5;
    const cols = Math.max(2, Math.round(item.width / 55));
    const innerH = Math.max(20, item.height - frameT * 2);
    const frameColor = isColliding ? '#e0455a' : hovered ? '#ffcc00' : (item.color || '#2b3036');
    const frameMat = (
      <meshStandardMaterial
        color={frameColor}
        roughness={realistic ? 0.35 : 0.78}
        metalness={realistic ? 0.6 : 0.15}
      />
    );
    const glassMat = (
      <meshStandardMaterial
        color="#d4e8f5"
        roughness={0.08}
        metalness={0.14}
        transparent
        opacity={realistic ? 0.28 : 0.38}
        depthWrite={false}
      />
    );
    const edges = !realistic;
    return (
      <group>
        {renderBox('gp-bot', [0, frameT / 2, 0], [item.width, frameT, item.depth], frameMat, edges)}
        {renderBox('gp-top', [0, item.height - frameT / 2, 0], [item.width, frameT, item.depth], frameMat, edges)}
        {renderBox('gp-left', [-item.width / 2 + frameT / 2, item.height / 2, 0], [frameT, item.height, item.depth], frameMat, edges)}
        {renderBox('gp-right', [item.width / 2 - frameT / 2, item.height / 2, 0], [frameT, item.height, item.depth], frameMat, edges)}
        {renderBox('gp-transom', [0, item.height * 0.42, 0], [item.width - frameT * 2, 2.5, item.depth * 0.78], frameMat, edges)}
        {Array.from({ length: cols - 1 }).map((_, idx) => {
          const mx = -item.width / 2 + ((idx + 1) * item.width) / cols;
          return renderBox(`gp-mull-${idx}`, [mx, item.height / 2, 0], [2.4, innerH, item.depth * 0.78], frameMat, edges);
        })}
        <mesh position={[0, item.height / 2, 0]} onPointerDown={handlePointerDown}>
          <boxGeometry args={[Math.max(8, item.width - frameT * 2), innerH, 1.4]} />
          {glassMat}
        </mesh>
      </group>
    );
  };

  const renderSlatPartition = (realistic: boolean) => {
    const railH = 4;
    const count = Math.max(4, Math.floor(item.width / 12));
    const slatW = Math.min(5, Math.max(2.6, (item.width / count) * 0.42));
    const slatD = Math.max(4, item.depth * 0.78);
    const slatH = Math.max(10, item.height - railH * 2);
    const edges = !realistic;
    return (
      <group>
        {renderBox('slat-bot', [0, railH / 2, 0], [item.width, railH, item.depth], mainMaterial, edges)}
        {renderBox('slat-top', [0, item.height - railH / 2, 0], [item.width, railH, item.depth], mainMaterial, edges)}
        {Array.from({ length: count }).map((_, idx) => {
          const sx = -item.width / 2 + ((idx + 0.5) * item.width) / count;
          return renderBox(`slat-${idx}`, [sx, item.height / 2, 0], [slatW, slatH, slatD], mainMaterial, edges);
        })}
      </group>
    );
  };

  const renderPartition = (realistic: boolean) => {
    if (item.type === 'glass-partition') return renderGlassPartition(realistic);
    if (item.type === 'slat-partition') return renderSlatPartition(realistic);
    return (
      <SolidPartitionMesh
        item={item}
        isRealistic={realistic}
        isColliding={isColliding}
        hovered={hovered}
        isSelected={isSelected}
        mainMaterial={mainMaterial}
        onPointerDown={handlePointerDown}
      />
    );
  };

  // Render primitive shapes. The parent group sits on the floor (y = 0),
  // so every shape is lifted by half of its height.
  const renderPrimitive = () => {
    const showEdges = !isRealistic;
    switch (item.type) {
      case 'cube':
      case 'plane':
        return (
          <group position={[0, item.height / 2, 0]}>
            <mesh onPointerDown={handlePointerDown} castShadow receiveShadow>
              <boxGeometry args={[item.width, item.height, item.depth]} />
              {mainMaterial}
            </mesh>
            {showEdges && (
              <Edges>
                <boxGeometry args={[item.width, item.height, item.depth]} />
              </Edges>
            )}
          </group>
        );

      case 'cylinder':
        return (
          <group position={[0, item.height / 2, 0]}>
            <mesh onPointerDown={handlePointerDown} castShadow receiveShadow>
              <cylinderGeometry args={[item.width / 2, item.width / 2, item.height, isRealistic ? 40 : 18]} />
              {mainMaterial}
            </mesh>
            {showEdges && (
              <Edges>
                <cylinderGeometry args={[item.width / 2, item.width / 2, item.height, 18]} />
              </Edges>
            )}
          </group>
        );

      case 'sphere': {
        const radius = Math.min(item.width, item.depth, item.height) / 2;
        return (
          <group position={[0, radius, 0]}>
            <mesh onPointerDown={handlePointerDown} castShadow receiveShadow>
              <sphereGeometry args={[radius, isRealistic ? 40 : 16, isRealistic ? 32 : 12]} />
              {mainMaterial}
            </mesh>
            {showEdges && (
              <Edges threshold={20}>
                <sphereGeometry args={[radius, 16, 12]} />
              </Edges>
            )}
          </group>
        );
      }

      case 'cone':
        return (
          <group position={[0, item.height / 2, 0]}>
            <mesh onPointerDown={handlePointerDown} castShadow receiveShadow>
              <coneGeometry args={[item.width / 2, item.height, isRealistic ? 36 : 16]} />
              {mainMaterial}
            </mesh>
            {showEdges && (
              <Edges>
                <coneGeometry args={[item.width / 2, item.height, 16]} />
              </Edges>
            )}
          </group>
        );

      case 'torus': {
        const tubeRadius = Math.min(item.width, item.depth) / 6;
        const torusRadius = Math.min(item.width, item.depth) / 2 - tubeRadius;
        return (
          <group position={[0, tubeRadius, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh onPointerDown={handlePointerDown} castShadow receiveShadow>
              <torusGeometry args={[torusRadius, tubeRadius, isRealistic ? 24 : 12, isRealistic ? 48 : 24]} />
              {mainMaterial}
            </mesh>
            {showEdges && (
              <Edges threshold={25}>
                <torusGeometry args={[torusRadius, tubeRadius, 12, 24]} />
              </Edges>
            )}
          </group>
        );
      }

      default:
        return (
          <group position={[0, item.height / 2, 0]}>
            <mesh onPointerDown={handlePointerDown} castShadow receiveShadow>
              <boxGeometry args={[item.width, item.height, item.depth]} />
              {mainMaterial}
            </mesh>
            {showEdges && (
              <Edges>
                <boxGeometry args={[item.width, item.height, item.depth]} />
              </Edges>
            )}
          </group>
        );
    }
  };

  const renderSchematic = () => {
    switch (item.type) {
      case 'table':
      case 'coffee-table':
      case 'desk':
      case 'console-table':
      case 'side-table': {
        const tableLegWidth = 5;
        const tableLegHeight = item.type === 'coffee-table' ? 40 : item.height - 5;
        const tableTopThickness = 5;
        return (
          <group>
            <mesh onPointerDown={handlePointerDown} position={[0, item.height - tableTopThickness / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[item.width, tableTopThickness, item.depth]} />
              {mainMaterial}
            </mesh>
            <Edges position={[0, item.height - tableTopThickness / 2, 0]}>
              <boxGeometry args={[item.width, tableTopThickness, item.depth]} />
            </Edges>
            {([
              [-1, -1],
              [1, -1],
              [-1, 1],
              [1, 1],
            ] as const).map(([sx, sz], i) => (
              <group
                key={i}
                position={[
                  sx * (item.width / 2 - tableLegWidth / 2),
                  tableLegHeight / 2,
                  sz * (item.depth / 2 - tableLegWidth / 2),
                ]}
              >
                <mesh onPointerDown={handlePointerDown} castShadow>
                  <boxGeometry args={[tableLegWidth, tableLegHeight, tableLegWidth]} />
                  {mainMaterial}
                </mesh>
                <Edges>
                  <boxGeometry args={[tableLegWidth, tableLegHeight, tableLegWidth]} />
                </Edges>
              </group>
            ))}
          </group>
        );
      }

      case 'nightstand': {
        return (
          <group>
            <mesh onPointerDown={handlePointerDown} position={[0, item.height / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[item.width, item.height, item.depth]} />
              {mainMaterial}
            </mesh>
            <Edges position={[0, item.height / 2, 0]}>
              <boxGeometry args={[item.width, item.height, item.depth]} />
            </Edges>
            <mesh onPointerDown={handlePointerDown} position={[0, item.height * 0.7, item.depth / 2 + 0.5]}>
              <boxGeometry args={[item.width - 4, 2, 1]} />
              <meshStandardMaterial color="#333" />
            </mesh>
          </group>
        );
      }

      case 'chair':
      case 'stool':
      case 'bench': {
        const chairLegHeight = item.height * 0.6;
        const chairBackHeight = item.height - item.height * 0.6;
        return (
          <group>
            <mesh onPointerDown={handlePointerDown} position={[0, chairLegHeight + 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[item.width, 4, item.depth]} />
              {mainMaterial}
            </mesh>
            <Edges position={[0, chairLegHeight + 2, 0]}>
              <boxGeometry args={[item.width, 4, item.depth]} />
            </Edges>
            {item.type === 'chair' && (
              <>
                <mesh onPointerDown={handlePointerDown} position={[0, chairLegHeight + 2 + chairBackHeight / 2, -item.depth / 2 + 2]} castShadow receiveShadow>
                  <boxGeometry args={[item.width, chairBackHeight, 4]} />
                  {mainMaterial}
                </mesh>
                <Edges position={[0, chairLegHeight + 2 + chairBackHeight / 2, -item.depth / 2 + 2]}>
                  <boxGeometry args={[item.width, chairBackHeight, 4]} />
                </Edges>
              </>
            )}
            {([
              [-1, -1],
              [1, -1],
              [-1, 1],
              [1, 1],
            ] as const).map(([sx, sz], i) => (
              <group
                key={i}
                position={[
                  sx * (item.width / 2 - 3),
                  chairLegHeight / 2,
                  sz * (item.depth / 2 - 3),
                ]}
              >
                <mesh onPointerDown={handlePointerDown} castShadow>
                  <boxGeometry args={[4, chairLegHeight, 4]} />
                  {mainMaterial}
                </mesh>
                <Edges>
                  <boxGeometry args={[4, chairLegHeight, 4]} />
                </Edges>
              </group>
            ))}
          </group>
        );
      }

      case 'sofa':
      case 'armchair': {
        const seatHeight = item.height * 0.4;
        const backHeight = item.height - seatHeight;
        const armrestWidth = 10;
        return (
          <group>
            <mesh onPointerDown={handlePointerDown} position={[0, seatHeight / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[item.width, seatHeight, item.depth]} />
              {mainMaterial}
            </mesh>
            <Edges position={[0, seatHeight / 2, 0]}>
              <boxGeometry args={[item.width, seatHeight, item.depth]} />
            </Edges>
            <mesh onPointerDown={handlePointerDown} position={[0, seatHeight + backHeight / 2, -item.depth / 2 + 5]} castShadow receiveShadow>
              <boxGeometry args={[item.width, backHeight, 10]} />
              {mainMaterial}
            </mesh>
            <Edges position={[0, seatHeight + backHeight / 2, -item.depth / 2 + 5]}>
              <boxGeometry args={[item.width, backHeight, 10]} />
            </Edges>
            {item.type === 'sofa' && (
              <>
                {([-1, 1] as const).map((sx, i) => (
                  <group key={i} position={[sx * (item.width / 2 - armrestWidth / 2), seatHeight + 10, 0]}>
                    <mesh onPointerDown={handlePointerDown} castShadow receiveShadow>
                      <boxGeometry args={[armrestWidth, 20, item.depth]} />
                      {mainMaterial}
                    </mesh>
                    <Edges>
                      <boxGeometry args={[armrestWidth, 20, item.depth]} />
                    </Edges>
                  </group>
                ))}
              </>
            )}
            {item.type === 'armchair' && (
              <>
                {([-1, 1] as const).map((sx, i) => (
                  <group key={i} position={[sx * (item.width / 2 - 5), seatHeight + 8, 0]}>
                    <mesh onPointerDown={handlePointerDown} castShadow receiveShadow>
                      <boxGeometry args={[8, 16, item.depth]} />
                      {mainMaterial}
                    </mesh>
                    <Edges>
                      <boxGeometry args={[8, 16, item.depth]} />
                    </Edges>
                  </group>
                ))}
              </>
            )}
          </group>
        );
      }

      case 'bed-single':
      case 'bed-double':
      case 'bed-king': {
        const mattressHeight = 20;
        const frameHeight = 10;
        const headboardHeight = item.height * 0.3;
        return (
          <group>
            <mesh onPointerDown={handlePointerDown} position={[0, frameHeight / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[item.width, frameHeight, item.depth]} />
              <meshStandardMaterial color="#5D4E37" />
            </mesh>
            <Edges position={[0, frameHeight / 2, 0]}>
              <boxGeometry args={[item.width, frameHeight, item.depth]} />
            </Edges>
            <mesh onPointerDown={handlePointerDown} position={[0, frameHeight + mattressHeight / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[item.width - 4, mattressHeight, item.depth - 4]} />
              {mainMaterial}
            </mesh>
            <Edges position={[0, frameHeight + mattressHeight / 2, 0]}>
              <boxGeometry args={[item.width - 4, mattressHeight, item.depth - 4]} />
            </Edges>
            <mesh onPointerDown={handlePointerDown} position={[0, frameHeight + mattressHeight + headboardHeight / 2, -item.depth / 2 + 5]} castShadow receiveShadow>
              <boxGeometry args={[item.width, headboardHeight, 5]} />
              <meshStandardMaterial color="#5D4E37" />
            </mesh>
            <Edges position={[0, frameHeight + mattressHeight + headboardHeight / 2, -item.depth / 2 + 5]}>
              <boxGeometry args={[item.width, headboardHeight, 5]} />
            </Edges>
            <mesh onPointerDown={handlePointerDown} position={[0, frameHeight + mattressHeight + 8, -item.depth / 4]} castShadow>
              <boxGeometry args={[item.width * 0.6, 6, 15]} />
              <meshStandardMaterial color="#fff" />
            </mesh>
          </group>
        );
      }

      case 'bookshelf': {
        const shelfCount = Math.floor(item.height / 35);
        return (
          <group>
            <mesh onPointerDown={handlePointerDown} position={[0, item.height / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[item.width, item.height, item.depth]} />
              {mainMaterial}
            </mesh>
            <Edges position={[0, item.height / 2, 0]}>
              <boxGeometry args={[item.width, item.height, item.depth]} />
            </Edges>
            {Array.from({ length: Math.max(0, shelfCount - 1) }).map((_, i) => (
              <mesh
                key={i}
                position={[0, (i + 1) * (item.height / shelfCount), 0]}
                onPointerDown={handlePointerDown}
                castShadow
              >
                <boxGeometry args={[item.width, 2, item.depth]} />
                <meshStandardMaterial color="#333" />
              </mesh>
            ))}
          </group>
        );
      }

      case 'wardrobe': {
        return (
          <group>
            <mesh onPointerDown={handlePointerDown} position={[0, item.height / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[item.width, item.height, item.depth]} />
              {mainMaterial}
            </mesh>
            <Edges position={[0, item.height / 2, 0]}>
              <boxGeometry args={[item.width, item.height, item.depth]} />
            </Edges>
            <mesh onPointerDown={handlePointerDown} position={[0, item.height / 2, item.depth / 2 + 0.5]}>
              <boxGeometry args={[2, item.height * 0.9, 1]} />
              <meshStandardMaterial color="#333" />
            </mesh>
            <mesh onPointerDown={handlePointerDown} position={[-10, item.height / 2, item.depth / 2 + 1]}>
              <boxGeometry args={[3, 15, 2]} />
              <meshStandardMaterial color="#c0c0c0" metalness={0.8} roughness={0.2} />
            </mesh>
            <mesh onPointerDown={handlePointerDown} position={[10, item.height / 2, item.depth / 2 + 1]}>
              <boxGeometry args={[3, 15, 2]} />
              <meshStandardMaterial color="#c0c0c0" metalness={0.8} roughness={0.2} />
            </mesh>
          </group>
        );
      }

      case 'cabinet':
      case 'tv-stand': {
        return (
          <group>
            <mesh onPointerDown={handlePointerDown} position={[0, item.height / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[item.width, item.height, item.depth]} />
              {mainMaterial}
            </mesh>
            <Edges position={[0, item.height / 2, 0]}>
              <boxGeometry args={[item.width, item.height, item.depth]} />
            </Edges>
            <mesh onPointerDown={handlePointerDown} position={[0, item.height * 0.5, item.depth / 2 + 0.5]}>
              <boxGeometry args={[item.width, 2, 1]} />
              <meshStandardMaterial color="#333" />
            </mesh>
          </group>
        );
      }

      case 'pouf':
        return renderPouf(false);
      case 'round-table':
        return renderRoundTable(false);
      case 'sofa-corner':
        return renderSofaCorner(false);
      case 'dresser':
        return renderDresser(false);
      case 'sideboard':
        return renderSideboard(false);
      case 'bunk-bed':
        return renderBunkBed(false);
      case 'rug':
        return renderRug(false);
      case 'floor-lamp':
        return renderFloorLamp(false);
      case 'plant':
        return renderPlant(false);
      case 'partition':
      case 'half-wall':
      case 'glass-partition':
      case 'slat-partition':
        return renderPartition(false);

      default:
        return (
          <mesh onPointerDown={handlePointerDown} position={[0, item.height / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[item.width, item.height, item.depth]} />
            {mainMaterial}
          </mesh>
        );
    }
  };

  const renderRealistic = () => {
    switch (item.type) {
      case 'table':
      case 'coffee-table':
      case 'desk':
      case 'console-table':
      case 'side-table': {
        const tableLegWidth = 6;
        const tableLegHeight = item.type === 'coffee-table' ? 40 : item.height - 8;
        const tableTopThickness = 8;
        return (
          <group>
            <mesh onPointerDown={handlePointerDown} position={[0, item.height - tableTopThickness / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[item.width, tableTopThickness, item.depth]} />
              {mainMaterial}
            </mesh>
            {([
              [-1, -1],
              [1, -1],
              [-1, 1],
              [1, 1],
            ] as const).map(([sx, sz], i) => (
              <mesh
                key={i}
                position={[
                  sx * (item.width / 2 - tableLegWidth / 2),
                  tableLegHeight / 2,
                  sz * (item.depth / 2 - tableLegWidth / 2),
                ]}
                onPointerDown={handlePointerDown}
                castShadow
              >
                <boxGeometry args={[tableLegWidth, tableLegHeight, tableLegWidth]} />
                {mainMaterial}
              </mesh>
            ))}
          </group>
        );
      }

      case 'chair':
      case 'stool':
      case 'bench': {
        const chairLegHeight = item.height * 0.6;
        const chairBackHeight = item.height - item.height * 0.6;
        return (
          <group>
            <mesh onPointerDown={handlePointerDown} position={[0, chairLegHeight + 3, 0]} castShadow receiveShadow>
              <boxGeometry args={[item.width, 6, item.depth]} />
              {mainMaterial}
            </mesh>
            {item.type === 'chair' && (
              <mesh onPointerDown={handlePointerDown} position={[0, chairLegHeight + 3 + chairBackHeight / 2, -item.depth / 2 + 3]} castShadow receiveShadow>
                <boxGeometry args={[item.width, chairBackHeight, 6]} />
                {mainMaterial}
              </mesh>
            )}
            {([
              [-1, -1],
              [1, -1],
              [-1, 1],
              [1, 1],
            ] as const).map(([sx, sz], i) => (
              <mesh
                key={i}
                position={[
                  sx * (item.width / 2 - 4),
                  chairLegHeight / 2,
                  sz * (item.depth / 2 - 4),
                ]}
                onPointerDown={handlePointerDown}
                castShadow
              >
                <cylinderGeometry args={[3, 3, chairLegHeight, 8]} />
                {mainMaterial}
              </mesh>
            ))}
          </group>
        );
      }

      case 'sofa':
      case 'armchair': {
        const seatHeight = item.height * 0.4;
        const backHeight = item.height - seatHeight;
        const armrestWidth = 12;
        return (
          <group>
            <mesh onPointerDown={handlePointerDown} position={[0, seatHeight / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[item.width, seatHeight, item.depth]} />
              {mainMaterial}
            </mesh>
            <mesh onPointerDown={handlePointerDown} position={[0, seatHeight + backHeight / 2, -item.depth / 2 + 6]} castShadow receiveShadow>
              <boxGeometry args={[item.width, backHeight, 12]} />
              {mainMaterial}
            </mesh>
            {item.type === 'sofa' && (
              <>
                {([-1, 1] as const).map((sx, i) => (
                  <mesh key={i} position={[sx * (item.width / 2 - armrestWidth / 2), seatHeight + 12, 0]} onPointerDown={handlePointerDown} castShadow receiveShadow>
                    <boxGeometry args={[armrestWidth, 24, item.depth]} />
                    {mainMaterial}
                  </mesh>
                ))}
              </>
            )}
            {item.type === 'armchair' && (
              <>
                {([-1, 1] as const).map((sx, i) => (
                  <mesh key={i} position={[sx * (item.width / 2 - 6), seatHeight + 10, 0]} onPointerDown={handlePointerDown} castShadow receiveShadow>
                    <boxGeometry args={[10, 20, item.depth]} />
                    {mainMaterial}
                  </mesh>
                ))}
              </>
            )}
          </group>
        );
      }

      case 'bed-single':
      case 'bed-double':
      case 'bed-king': {
        const mattressHeight = 25;
        const frameHeight = 12;
        const headboardHeight = item.height * 0.35;
        return (
          <group>
            <mesh onPointerDown={handlePointerDown} position={[0, frameHeight / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[item.width, frameHeight, item.depth]} />
              <meshStandardMaterial color="#4a3f2f" />
            </mesh>
            <mesh onPointerDown={handlePointerDown} position={[0, frameHeight + mattressHeight / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[item.width - 6, mattressHeight, item.depth - 6]} />
              {mainMaterial}
            </mesh>
            <mesh onPointerDown={handlePointerDown} position={[0, frameHeight + mattressHeight + headboardHeight / 2, -item.depth / 2 + 6]} castShadow receiveShadow>
              <boxGeometry args={[item.width, headboardHeight, 8]} />
              <meshStandardMaterial color="#4a3f2f" />
            </mesh>
            <mesh onPointerDown={handlePointerDown} position={[0, frameHeight + mattressHeight + 10, -item.depth / 4]} castShadow>
              <boxGeometry args={[item.width * 0.6, 8, 18]} />
              <meshStandardMaterial color="#f5f5f5" />
            </mesh>
          </group>
        );
      }

      case 'bookshelf': {
        const shelfCount = Math.floor(item.height / 35);
        return (
          <group>
            <mesh onPointerDown={handlePointerDown} position={[0, item.height / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[item.width, item.height, item.depth]} />
              {mainMaterial}
            </mesh>
            {Array.from({ length: Math.max(0, shelfCount - 1) }).map((_, i) => (
              <mesh key={i} position={[0, (i + 1) * (item.height / shelfCount), 0]} onPointerDown={handlePointerDown} castShadow>
                <boxGeometry args={[item.width - 2, 3, item.depth - 2]} />
                {mainMaterial}
              </mesh>
            ))}
          </group>
        );
      }

      case 'wardrobe': {
        return (
          <group>
            <mesh onPointerDown={handlePointerDown} position={[0, item.height / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[item.width, item.height, item.depth]} />
              {mainMaterial}
            </mesh>
            <mesh onPointerDown={handlePointerDown} position={[-item.width / 4, item.height / 2, item.depth / 2 + 0.5]}>
              <boxGeometry args={[item.width / 2 - 2, item.height * 0.95, 2]} />
              <meshStandardMaterial color={item.color} />
            </mesh>
            <mesh onPointerDown={handlePointerDown} position={[item.width / 4, item.height / 2, item.depth / 2 + 0.5]}>
              <boxGeometry args={[item.width / 2 - 2, item.height * 0.95, 2]} />
              <meshStandardMaterial color={item.color} />
            </mesh>
            <mesh onPointerDown={handlePointerDown} position={[-item.width / 4 + 3, item.height / 2, item.depth / 2 + 2.2]}>
              <cylinderGeometry args={[1, 1, 20, 12]} />
              <meshStandardMaterial color="#d4d4d4" metalness={0.85} roughness={0.2} envMapIntensity={1.4} />
            </mesh>
            <mesh onPointerDown={handlePointerDown} position={[item.width / 4 - 3, item.height / 2, item.depth / 2 + 2.2]}>
              <cylinderGeometry args={[1, 1, 20, 12]} />
              <meshStandardMaterial color="#d4d4d4" metalness={0.85} roughness={0.2} envMapIntensity={1.4} />
            </mesh>
          </group>
        );
      }

      case 'cabinet':
      case 'tv-stand': {
        return (
          <group>
            <mesh onPointerDown={handlePointerDown} position={[0, item.height / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[item.width, item.height, item.depth]} />
              {mainMaterial}
            </mesh>
            <mesh onPointerDown={handlePointerDown} position={[0, item.height * 0.5, item.depth / 2 + 1]}>
              <boxGeometry args={[item.width - 4, 4, 2]} />
              <meshStandardMaterial color="#333" />
            </mesh>
          </group>
        );
      }

      case 'pouf':
        return renderPouf(true);
      case 'round-table':
        return renderRoundTable(true);
      case 'sofa-corner':
        return renderSofaCorner(true);
      case 'dresser':
        return renderDresser(true);
      case 'sideboard':
        return renderSideboard(true);
      case 'bunk-bed':
        return renderBunkBed(true);
      case 'rug':
        return renderRug(true);
      case 'floor-lamp':
        return renderFloorLamp(true);
      case 'plant':
        return renderPlant(true);
      case 'partition':
      case 'half-wall':
      case 'glass-partition':
      case 'slat-partition':
        return renderPartition(true);

      case 'nightstand':
      default: {
        return (
          <mesh onPointerDown={handlePointerDown} position={[0, item.height / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[item.width, item.height, item.depth]} />
            {mainMaterial}
          </mesh>
        );
      }
    }
  };

  const isPartition = isPartitionItem(item);
  const isCustomModel = item.type === 'custom-model' || Boolean(item.customModelId);

  return (
    <group
      position={[item.x + item.width / 2, 0, item.y + item.depth / 2]}
      rotation={[rotationRad.x, isPartition ? -rotationRad.y : rotationRad.y, rotationRad.z]}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onPointerDown={handlePointerDown}
      userData={{ isFurniture: true, itemId: item.id }}
    >
      <group ref={groupRef}>
        {isCustomModel ? (
          <CustomModelMesh
            item={item}
            isRealistic={isRealistic}
            isColliding={isColliding}
            hovered={hovered}
            isSelected={isSelected}
            baseColor={baseColor}
            patternMap={patternMap}
            bumpMap={bumpMap}
            bumpScale={bumpScale}
            onPointerDown={handlePointerDown}
          />
        ) : item.isPrimitive ? (
          renderPrimitive()
        ) : (
          renderMode === 'schematic' ? renderSchematic() : renderRealistic()
        )}
      </group>

      {/* Collision warning: red footprint pad + wireframe while overlapping */}
      {isColliding && (
        <>
          <mesh position={[0, 1.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[item.width + 8, item.depth + 8]} />
            <meshBasicMaterial color="#dc3545" transparent opacity={0.28} depthWrite={false} />
          </mesh>
          <mesh position={[0, item.height / 2, 0]}>
            <boxGeometry args={[item.width + 6, item.height + 6, item.depth + 6]} />
            <meshBasicMaterial color="#dc3545" wireframe transparent opacity={0.45} />
          </mesh>
        </>
      )}

      {/* Selection highlight */}
      {isSelected && !isColliding && (
        <mesh position={[0, item.height / 2, 0]} userData={{ excludeFromExport: true }}>
          <boxGeometry args={[item.width + 5, item.height + 5, item.depth + 5]} />
          <meshBasicMaterial color="#0d6efd" wireframe transparent opacity={0.3} />
        </mesh>
      )}

      {/* Real-time W / D / H dimension measurement callouts */}
      {isSelected && showDimensions && !walkthroughMode && (() => {
        const halfW = item.width / 2;
        const halfD = item.depth / 2;
        const h = item.height;
        const offset = Math.max(14, Math.min(26, Math.max(item.width, item.depth) * 0.14));
        const tick = 5;
        const lineColor = lightingMode === 'evening' ? '#7ab3ff' : '#0d6efd';
        const extColor = lightingMode === 'evening' ? '#6b94cc' : '#6c9be6';
        const fmt = (val: number) => `${Math.round(val)} cm`;
        const wZ = halfD + offset;
        const dX = halfW + offset;
        const hX = halfW + offset * 0.72;
        const hZ = -halfD - offset * 0.72;

        return (
          <group name="furniture-dimensions" userData={{ excludeFromExport: true }}>
            {/* Width line (front bottom edge) */}
            <Line points={[[-halfW, 2, wZ], [halfW, 2, wZ]]} color={lineColor} lineWidth={1.6} />
            <Line points={[[-halfW, 2, halfD], [-halfW, 2, wZ + tick]]} color={extColor} lineWidth={1} />
            <Line points={[[halfW, 2, halfD], [halfW, 2, wZ + tick]]} color={extColor} lineWidth={1} />
            <Line points={[[-halfW, 2, wZ - tick], [-halfW, 2, wZ + tick]]} color={lineColor} lineWidth={1.6} />
            <Line points={[[halfW, 2, wZ - tick], [halfW, 2, wZ + tick]]} color={lineColor} lineWidth={1.6} />
            <Html position={[0, 4, wZ]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
              <span className="dim-badge-3d">W {fmt(item.width)}</span>
            </Html>

            {/* Depth line (right bottom edge) */}
            <Line points={[[dX, 2, -halfD], [dX, 2, halfD]]} color={lineColor} lineWidth={1.6} />
            <Line points={[[halfW, 2, -halfD], [dX + tick, 2, -halfD]]} color={extColor} lineWidth={1} />
            <Line points={[[halfW, 2, halfD], [dX + tick, 2, halfD]]} color={extColor} lineWidth={1} />
            <Line points={[[dX - tick, 2, -halfD], [dX + tick, 2, -halfD]]} color={lineColor} lineWidth={1.6} />
            <Line points={[[dX - tick, 2, halfD], [dX + tick, 2, halfD]]} color={lineColor} lineWidth={1.6} />
            <Html position={[dX, 4, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
              <span className="dim-badge-3d">D {fmt(item.depth)}</span>
            </Html>

            {/* Height line (back-right vertical edge) */}
            <Line points={[[hX, 0, hZ], [hX, h, hZ]]} color={lineColor} lineWidth={1.6} />
            <Line points={[[halfW, 0, -halfD], [hX + tick * 0.7, 0, hZ - tick * 0.7]]} color={extColor} lineWidth={1} />
            <Line points={[[halfW, h, -halfD], [hX + tick * 0.7, h, hZ - tick * 0.7]]} color={extColor} lineWidth={1} />
            <Line points={[[hX - tick, 0, hZ], [hX + tick, 0, hZ]]} color={lineColor} lineWidth={1.6} />
            <Line points={[[hX - tick, h, hZ], [hX + tick, h, hZ]]} color={lineColor} lineWidth={1.6} />
            <Html position={[hX, h / 2, hZ]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
              <span className="dim-badge-3d is-height">H {fmt(item.height)}</span>
            </Html>
          </group>
        );
      })()}
    </group>
  );
}

export default Furniture3D;
