import { useEffect, useMemo, useState } from 'react';
import { Edges, Grid } from '@react-three/drei';
import * as THREE from 'three';
import type { CustomTextureEntry, Room } from '../../types/domain';
import { getCustomTexturePBR, getSurfaceTexturePair, subscribeCustomTextureLoad } from '../../utils/textures';
import {
  getColorLuminance,
  mixHexColors,
  type ResolvedPalette,
  type ResolvedRoomSurface,
} from '../../utils/palettes';
import { computeWallCutPieces, type WallSegment } from '../../utils/architecture';
import { createArchSpandrelsGeometry, createCutBoxGeometry } from '../../utils/wallGeometry';

interface WallCutMeshProps {
  seg: WallSegment;
  surface: ResolvedRoomSurface;
  customTextures: CustomTextureEntry[];
  isRealistic: boolean;
  encloseRoom: boolean;
}

export function WallCutMesh({
  seg,
  surface,
  customTextures,
  isRealistic,
  encloseRoom,
}: WallCutMeshProps) {
  const [, setTexTick] = useState(0);
  const customWallEntry = surface.wallTextureId?.startsWith('custom:')
    ? customTextures.find((t) => `custom:${t.id}` === surface.wallTextureId) || null
    : null;
  useEffect(() => {
    if (!customWallEntry) return undefined;
    return subscribeCustomTextureLoad(customWallEntry.dataUrl, () => setTexTick((v) => v + 1));
  }, [customWallEntry]);

  const wallWrap = surface.wallTextureWrap ?? customWallEntry?.wrapMode ?? 'repeat';
  const wallRot = surface.wallTextureRotation ?? 0;
  const wallRepeatY = Math.max(0.5, Math.round(surface.wallTextureRepeat * 0.6 * 2) / 2);
  const customWallPbr = customWallEntry
    ? getCustomTexturePBR(customWallEntry.dataUrl, surface.wallTextureRepeat, wallRepeatY, wallRot, wallWrap)
    : null;
  const wallSurface = !customWallPbr
    ? getSurfaceTexturePair(surface.wallTextureId, 'wall', surface.wallTextureRepeat, wallRepeatY, wallRot, wallWrap)
    : null;

  const activeWallMap = customWallPbr?.map || wallSurface?.map || null;
  const wallNormalMap = isRealistic ? (customWallPbr?.normalMap || wallSurface?.normalMap || null) : null;
  const wallRoughMap = isRealistic ? (customWallPbr?.roughnessMap || wallSurface?.roughnessMap || null) : null;
  const wallBumpStrength = surface.wallBumpScale
    ?? (customWallEntry ? (customWallEntry.defaultBumpScale ?? 0.65) : (wallSurface?.bumpScale ?? 0));
  const wallRoughness = surface.wallRoughness
    ?? (customWallEntry ? (customWallEntry.defaultRoughness ?? 0.78) : (wallSurface?.roughness ?? 0.88));
  const wallMetalness = surface.wallMetalness
    ?? (customWallEntry ? (customWallEntry.defaultMetalness ?? 0) : (wallSurface?.metalness ?? 0));
  const wallNormalScale = useMemo(
    () => new THREE.Vector2(wallBumpStrength * 0.7, wallBumpStrength * 0.7),
    [wallBumpStrength]
  );

  const hasPatternedWall = Boolean(customWallPbr) || surface.wallTextureId !== 'plaster';
  const wallColor = customWallPbr ? '#ffffff' : surface.wallColor;
  const wallIsDark = !customWallPbr && getColorLuminance(surface.wallColor) < 120;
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
    <meshPhysicalMaterial
      key={`wall-mat-${customWallEntry?.id || surface.wallTextureId}-${surface.wallColor}-${wallWrap}-${wallRot}-${wallNormalMap ? 'n' : 'p'}-${isRealistic ? 'r' : 's'}`}
      color={wallColor}
      map={activeWallMap || undefined}
      normalMap={wallNormalMap || undefined}
      normalScale={wallNormalScale}
      roughnessMap={wallRoughMap || undefined}
      roughness={isRealistic ? wallRoughness : 0.94}
      metalness={isRealistic ? wallMetalness : 0}
      clearcoat={isRealistic && !customWallPbr ? (wallSurface?.clearcoat ?? 0) : 0}
      clearcoatRoughness={0.2}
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

interface RoomFloorMeshProps {
  room: Room;
  roomCount: number;
  isActive: boolean;
  surface: ResolvedRoomSurface | undefined;
  palette: ResolvedPalette;
  floorTextureId: string;
  floorTextureRepeat: number;
  customTextures: CustomTextureEntry[];
  isRealistic: boolean;
  encloseRoom: boolean;
  snapToGrid: boolean;
  gridSize: number;
  span: number;
}

export function RoomFloorMesh({
  room,
  roomCount,
  isActive,
  surface: resolvedSurface,
  palette,
  floorTextureId,
  floorTextureRepeat,
  customTextures,
  isRealistic,
  encloseRoom,
  snapToGrid,
  gridSize,
  span,
}: RoomFloorMeshProps) {
  const cx = room.x + room.width / 2;
  const cz = room.y + room.depth / 2;
  const surface = resolvedSurface || {
    floorColor: palette.floorColor,
    ceilingColor: palette.ceilingColor,
    floorTextureId,
    floorTextureRepeat,
    floorTextureRotation: 0,
    floorTextureWrap: 'repeat' as const,
    floorRoughness: undefined,
    floorMetalness: undefined,
    floorBumpScale: undefined,
  };

  const customFloorEntry = surface.floorTextureId?.startsWith('custom:')
    ? customTextures.find((t) => `custom:${t.id}` === surface.floorTextureId) || null
    : null;
  const floorWrap = surface.floorTextureWrap ?? customFloorEntry?.wrapMode ?? 'repeat';
  const floorRot = surface.floorTextureRotation ?? 0;
  const customFloorPbr = customFloorEntry
    ? getCustomTexturePBR(customFloorEntry.dataUrl, surface.floorTextureRepeat, surface.floorTextureRepeat, floorRot, floorWrap)
    : null;
  const floorSurface = !customFloorPbr
    ? getSurfaceTexturePair(surface.floorTextureId, 'floor', surface.floorTextureRepeat, surface.floorTextureRepeat, floorRot, floorWrap)
    : null;
  const activeFloorMap = customFloorPbr?.map || floorSurface?.map || null;
  const floorNormalMap = isRealistic ? (customFloorPbr?.normalMap || floorSurface?.normalMap || null) : null;
  const floorRoughMap = isRealistic ? (customFloorPbr?.roughnessMap || floorSurface?.roughnessMap || null) : null;
  const floorBumpStrength = surface.floorBumpScale
    ?? (customFloorEntry ? (customFloorEntry.defaultBumpScale ?? 0.65) : (floorSurface?.bumpScale ?? 0));
  const floorRoughness = surface.floorRoughness
    ?? (customFloorEntry ? (customFloorEntry.defaultRoughness ?? 0.65) : (floorSurface?.roughness ?? 0.52));
  const floorMetalness = surface.floorMetalness
    ?? (customFloorEntry ? (customFloorEntry.defaultMetalness ?? 0.04) : (floorSurface?.metalness ?? 0.04));

  const floorIsDark = !customFloorPbr && getColorLuminance(surface.floorColor) < 120;
  const schematicFloorColor = isActive && roomCount > 1
    ? mixHexColors(surface.floorColor, '#ffffff', floorIsDark ? 0.1 : 0.22)
    : mixHexColors(surface.floorColor, '#ffffff', floorIsDark ? 0.04 : 0.3);
  const realisticFloorColor = customFloorPbr
    ? '#ffffff'
    : (isActive && roomCount > 1
      ? mixHexColors(surface.floorColor, '#ffffff', 0.08)
      : surface.floorColor);
  const showGrid = (!isRealistic || snapToGrid) && !encloseRoom;

  return (
    <group name={`room-${room.id}`}>
      <mesh name={`floor-${room.id}`} rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, cz]} receiveShadow>
        <planeGeometry args={[room.width, room.depth]} />
        <meshPhysicalMaterial
          key={`floor-mat-${customFloorEntry?.id || surface.floorTextureId}-${surface.floorColor}-${floorWrap}-${floorRot}-${floorNormalMap ? 'n' : 'p'}-${isRealistic ? 'r' : 's'}`}
          color={customFloorPbr ? '#ffffff' : (isRealistic ? realisticFloorColor : schematicFloorColor)}
          map={activeFloorMap || undefined}
          normalMap={floorNormalMap || undefined}
          normalScale={new THREE.Vector2(floorBumpStrength * 0.72, floorBumpStrength * 0.72)}
          roughnessMap={floorRoughMap || undefined}
          roughness={isRealistic ? floorRoughness : 0.92}
          metalness={isRealistic ? floorMetalness : 0}
          clearcoat={isRealistic && !customFloorPbr ? (floorSurface?.clearcoat ?? 0) : 0}
          clearcoatRoughness={0.18}
          envMapIntensity={isRealistic ? 0.85 : 0}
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
}
