import { type ReactElement, useEffect, useMemo, useState } from 'react';
import { type ThreeEvent } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import * as THREE from 'three';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../store/useStore';
import type { ArchitecturalOpening, FurnitureItem } from '../../types/domain';
import { getCustomTexturePBR, getSurfaceTexturePair, subscribeCustomTextureLoad } from '../../utils/textures';
import { computeWallCutPieces, resolveOpeningTransform } from '../../utils/architecture';
import { FLOOR_TEXTURES, WALL_TEXTURES } from '../../utils/primitives';
import { resolveRoomSurface } from '../../utils/palettes';
import { createArchSpandrelsGeometry, createCutBoxGeometry } from '../../utils/wallGeometry';

export interface PartitionRenderProps {
  item: FurnitureItem;
  isRealistic: boolean;
  isColliding: boolean;
  hovered: boolean;
  isSelected: boolean;
  mainMaterial: ReactElement;
  onPointerDown: (e: ThreeEvent<PointerEvent>) => void;
}

function renderPartBox(
  key: string,
  position: [number, number, number],
  size: [number, number, number],
  material: ReactElement,
  edges: boolean,
  onPointerDown: (e: ThreeEvent<PointerEvent>) => void
) {
  return (
    <group key={key} position={position}>
      <mesh onPointerDown={onPointerDown} castShadow receiveShadow>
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
}

export function SolidPartitionMesh({
  item,
  isRealistic,
  isColliding,
  hovered,
  isSelected,
  mainMaterial,
  onPointerDown,
}: PartitionRenderProps) {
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
  } = useStore(
    useShallow((s) => ({
      rooms: s.rooms,
      activeRoomId: s.activeRoomId,
      openings: s.openings,
      lightingMode: s.lightingMode,
      roomPaletteId: s.roomPaletteId,
      customWallColor: s.customWallColor,
      customFloorColor: s.customFloorColor,
      floorTextureId: s.floorTextureId,
      wallTextureId: s.wallTextureId,
      floorTextureRepeat: s.floorTextureRepeat,
      wallTextureRepeat: s.wallTextureRepeat,
      customTextures: s.customTextures,
    }))
  );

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

  const [, setWallTick] = useState(0);
  const customWallEntry = matchWall && surface.wallTextureId?.startsWith('custom:')
    ? customTextures.find((t) => `custom:${t.id}` === surface.wallTextureId) || null
    : null;
  useEffect(() => {
    if (!customWallEntry) return undefined;
    return subscribeCustomTextureLoad(customWallEntry.dataUrl, () => setWallTick((v) => v + 1));
  }, [customWallEntry]);

  const wallWrap = surface.wallTextureWrap ?? customWallEntry?.wrapMode ?? 'repeat';
  const wallRot = surface.wallTextureRotation ?? 0;
  const wallRepeatY = Math.max(0.5, Math.round(surface.wallTextureRepeat * 0.6 * 2) / 2);
  const customWallPbr = customWallEntry
    ? getCustomTexturePBR(customWallEntry.dataUrl, surface.wallTextureRepeat, wallRepeatY, wallRot, wallWrap)
    : null;
  const wallSurface = matchWall && !customWallPbr
    ? getSurfaceTexturePair(surface.wallTextureId, 'wall', surface.wallTextureRepeat, wallRepeatY, wallRot, wallWrap)
    : null;
  const wallNormal = isRealistic ? (customWallPbr?.normalMap || wallSurface?.normalMap || null) : null;
  const wallRoughMap = isRealistic ? (customWallPbr?.roughnessMap || wallSurface?.roughnessMap || null) : null;
  const wallBumpStrength = surface.wallBumpScale
    ?? (customWallEntry ? (customWallEntry.defaultBumpScale ?? 0.65) : (wallSurface?.bumpScale ?? 0));
  const wallRoughness = surface.wallRoughness
    ?? (customWallEntry ? (customWallEntry.defaultRoughness ?? 0.78) : (wallSurface?.roughness ?? 0.88));
  const wallMetalness = surface.wallMetalness
    ?? (customWallEntry ? (customWallEntry.defaultMetalness ?? 0) : (wallSurface?.metalness ?? 0));

  const partMaterial = matchWall ? (
    <meshPhysicalMaterial
      key={`part-wall-${surface.wallTextureId}-${surface.wallColor}-${wallWrap}-${wallRot}-${wallNormal ? 'n' : 'p'}-${isRealistic ? 'r' : 's'}`}
      color={isColliding ? '#e0455a' : hovered ? '#ffcc00' : (customWallPbr ? '#ffffff' : surface.wallColor)}
      map={(customWallPbr?.map || wallSurface?.map) || undefined}
      normalMap={wallNormal || undefined}
      normalScale={new THREE.Vector2(wallBumpStrength * 0.7, wallBumpStrength * 0.7)}
      roughnessMap={wallRoughMap || undefined}
      emissive={isColliding ? '#7a1220' : '#000000'}
      emissiveIntensity={isColliding ? 0.6 : 0}
      roughness={isRealistic ? wallRoughness : 0.94}
      metalness={isRealistic ? wallMetalness : 0}
      clearcoat={isRealistic && !customWallPbr ? (wallSurface?.clearcoat ?? 0) : 0}
      clearcoatRoughness={0.2}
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

export function PartitionFurnitureMesh(props: PartitionRenderProps) {
  const { item, isRealistic, isColliding, hovered, mainMaterial, onPointerDown } = props;

  if (item.type === 'glass-partition') {
    const frameT = 3.5;
    const cols = Math.max(2, Math.round(item.width / 55));
    const innerH = Math.max(20, item.height - frameT * 2);
    const frameColor = isColliding ? '#e0455a' : hovered ? '#ffcc00' : (item.color || '#2b3036');
    const frameMat = (
      <meshStandardMaterial
        color={frameColor}
        roughness={isRealistic ? 0.35 : 0.78}
        metalness={isRealistic ? 0.6 : 0.15}
      />
    );
    const glassMat = (
      <meshStandardMaterial
        color="#d4e8f5"
        roughness={0.08}
        metalness={0.14}
        transparent
        opacity={isRealistic ? 0.28 : 0.38}
        depthWrite={false}
      />
    );
    const edges = !isRealistic;
    return (
      <group>
        {renderPartBox('gp-bot', [0, frameT / 2, 0], [item.width, frameT, item.depth], frameMat, edges, onPointerDown)}
        {renderPartBox('gp-top', [0, item.height - frameT / 2, 0], [item.width, frameT, item.depth], frameMat, edges, onPointerDown)}
        {renderPartBox('gp-left', [-item.width / 2 + frameT / 2, item.height / 2, 0], [frameT, item.height, item.depth], frameMat, edges, onPointerDown)}
        {renderPartBox('gp-right', [item.width / 2 - frameT / 2, item.height / 2, 0], [frameT, item.height, item.depth], frameMat, edges, onPointerDown)}
        {renderPartBox('gp-transom', [0, item.height * 0.42, 0], [item.width - frameT * 2, 2.5, item.depth * 0.78], frameMat, edges, onPointerDown)}
        {Array.from({ length: cols - 1 }).map((_, idx) => {
          const mx = -item.width / 2 + ((idx + 1) * item.width) / cols;
          return renderPartBox(`gp-mull-${idx}`, [mx, item.height / 2, 0], [2.4, innerH, item.depth * 0.78], frameMat, edges, onPointerDown);
        })}
        <mesh position={[0, item.height / 2, 0]} onPointerDown={onPointerDown}>
          <boxGeometry args={[Math.max(8, item.width - frameT * 2), innerH, 1.4]} />
          {glassMat}
        </mesh>
      </group>
    );
  }

  if (item.type === 'slat-partition') {
    const railH = 4;
    const count = Math.max(4, Math.floor(item.width / 12));
    const slatW = Math.min(5, Math.max(2.6, (item.width / count) * 0.42));
    const slatD = Math.max(4, item.depth * 0.78);
    const slatH = Math.max(10, item.height - railH * 2);
    const edges = !isRealistic;
    return (
      <group>
        {renderPartBox('slat-bot', [0, railH / 2, 0], [item.width, railH, item.depth], mainMaterial, edges, onPointerDown)}
        {renderPartBox('slat-top', [0, item.height - railH / 2, 0], [item.width, railH, item.depth], mainMaterial, edges, onPointerDown)}
        {Array.from({ length: count }).map((_, idx) => {
          const sx = -item.width / 2 + ((idx + 0.5) * item.width) / count;
          return renderPartBox(`slat-${idx}`, [sx, item.height / 2, 0], [slatW, slatH, slatD], mainMaterial, edges, onPointerDown);
        })}
      </group>
    );
  }

  return <SolidPartitionMesh {...props} />;
}
