import { useEffect, useMemo, useRef, useState } from 'react';
import { type ThreeEvent, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store/useStore';
import type { CustomTextureEntry, FurnitureItem } from '../types/domain';
import type { BaseboardSegment } from '../utils/architecture';
import type { InstancedGroup } from '../utils/instancing';
import { rotationToRadians } from '../utils/rotation';
import {
  getCustomTexturePBR,
  getItemMaterialName,
  getMaterialBumpScale,
  getMaterialTextureSet,
  subscribeCustomTextureLoad,
} from '../utils/textures';

interface PartTransform {
  pos: [number, number, number];
  rot?: [number, number, number];
}

interface PartSpec {
  key: string;
  createGeometry: () => THREE.BufferGeometry;
  transforms: PartTransform[];
  useMainMaterial: boolean;
  solidColorOnly?: boolean;
  fixedColor?: string;
  metalness?: number;
  roughness?: number;
  edges: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
}

/**
 * Build merged EdgesGeometry line-segment positions transformed by every instance matrix
 * so Schematic mode retains crisp architectural outlines in a single draw call per batch.
 */
function buildMergedEdgesGeometry(
  baseGeometry: THREE.BufferGeometry,
  matrices: THREE.Matrix4[]
): THREE.BufferGeometry {
  const edges = new THREE.EdgesGeometry(baseGeometry, 20);
  const srcPos = edges.attributes.position.array as Float32Array;
  const vertsPerInstance = srcPos.length / 3;
  const out = new Float32Array(srcPos.length * matrices.length);
  const v = new THREE.Vector3();

  for (let m = 0; m < matrices.length; m += 1) {
    const mat = matrices[m];
    const baseOffset = m * srcPos.length;
    for (let i = 0; i < vertsPerInstance; i += 1) {
      const idx = i * 3;
      v.set(srcPos[idx], srcPos[idx + 1], srcPos[idx + 2]).applyMatrix4(mat);
      out[baseOffset + idx] = v.x;
      out[baseOffset + idx + 1] = v.y;
      out[baseOffset + idx + 2] = v.z;
    }
  }

  edges.dispose();
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(out, 3));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Returns local sub-part descriptors matching Furniture3D.tsx geometry exactly.
 */
function getPartSpecs(item: FurnitureItem, isRealistic: boolean): PartSpec[] {
  const w = item.width;
  const d = item.depth;
  const h = item.height;

  if (item.isPrimitive) {
    switch (item.type) {
      case 'cylinder':
        return [{
          key: 'cyl',
          createGeometry: () => new THREE.CylinderGeometry(w / 2, w / 2, h, isRealistic ? 40 : 18),
          transforms: [{ pos: [0, h / 2, 0] }],
          useMainMaterial: true,
          edges: !isRealistic,
          castShadow: true,
          receiveShadow: true,
        }];
      case 'sphere': {
        const r = Math.min(w, d, h) / 2;
        return [{
          key: 'sph',
          createGeometry: () => new THREE.SphereGeometry(r, isRealistic ? 40 : 16, isRealistic ? 32 : 12),
          transforms: [{ pos: [0, r, 0] }],
          useMainMaterial: true,
          edges: !isRealistic,
          castShadow: true,
          receiveShadow: true,
        }];
      }
      case 'cone':
        return [{
          key: 'cone',
          createGeometry: () => new THREE.ConeGeometry(w / 2, h, isRealistic ? 36 : 16),
          transforms: [{ pos: [0, h / 2, 0] }],
          useMainMaterial: true,
          edges: !isRealistic,
          castShadow: true,
          receiveShadow: true,
        }];
      case 'torus': {
        const tubeR = Math.min(w, d) / 6;
        const torusR = Math.min(w, d) / 2 - tubeR;
        return [{
          key: 'torus',
          createGeometry: () => new THREE.TorusGeometry(torusR, tubeR, isRealistic ? 24 : 12, isRealistic ? 48 : 24),
          transforms: [{ pos: [0, tubeR, 0], rot: [Math.PI / 2, 0, 0] }],
          useMainMaterial: true,
          edges: !isRealistic,
          castShadow: true,
          receiveShadow: true,
        }];
      }
      case 'cube':
      case 'plane':
      default:
        return [{
          key: 'box',
          createGeometry: () => new THREE.BoxGeometry(w, h, d),
          transforms: [{ pos: [0, h / 2, 0] }],
          useMainMaterial: true,
          edges: !isRealistic,
          castShadow: true,
          receiveShadow: true,
        }];
    }
  }

  switch (item.type) {
    case 'rug': {
      const thickness = Math.max(1, h || 2);
      return [{
        key: 'rug',
        createGeometry: () => new THREE.BoxGeometry(w, thickness, d),
        transforms: [{ pos: [0, thickness / 2 + 0.2, 0] }],
        useMainMaterial: true,
        edges: !isRealistic,
        castShadow: true,
        receiveShadow: true,
      }];
    }

    case 'table':
    case 'coffee-table':
    case 'desk':
    case 'console-table':
    case 'side-table': {
      const legW = isRealistic ? 6 : 5;
      const topT = isRealistic ? 8 : 5;
      const legH = item.type === 'coffee-table' ? 40 : Math.max(4, h - topT);
      const legTransforms: PartTransform[] = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => ({
        pos: [sx * (w / 2 - legW / 2), legH / 2, sz * (d / 2 - legW / 2)],
      }));
      return [
        {
          key: 'top',
          createGeometry: () => new THREE.BoxGeometry(w, topT, d),
          transforms: [{ pos: [0, h - topT / 2, 0] }],
          useMainMaterial: true,
          edges: !isRealistic,
          castShadow: true,
          receiveShadow: true,
        },
        {
          key: 'legs',
          createGeometry: () => new THREE.BoxGeometry(legW, legH, legW),
          transforms: legTransforms,
          useMainMaterial: true,
          edges: !isRealistic,
          castShadow: true,
          receiveShadow: false,
        },
      ];
    }

    case 'chair':
    case 'stool':
    case 'bench': {
      const legH = h * 0.6;
      const backH = h - legH;
      const seatT = isRealistic ? 6 : 4;
      const backT = isRealistic ? 6 : 4;
      const legOffset = isRealistic ? 4 : 3;
      const parts: PartSpec[] = [
        {
          key: 'seat',
          createGeometry: () => new THREE.BoxGeometry(w, seatT, d),
          transforms: [{ pos: [0, legH + seatT / 2, 0] }],
          useMainMaterial: true,
          edges: !isRealistic,
          castShadow: true,
          receiveShadow: true,
        },
        {
          key: 'legs',
          createGeometry: () => (
            isRealistic
              ? new THREE.CylinderGeometry(3, 3, legH, 8)
              : new THREE.BoxGeometry(4, legH, 4)
          ),
          transforms: [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => ({
            pos: [sx * (w / 2 - legOffset), legH / 2, sz * (d / 2 - legOffset)],
          })),
          useMainMaterial: true,
          edges: !isRealistic,
          castShadow: true,
          receiveShadow: false,
        },
      ];
      if (item.type === 'chair') {
        parts.push({
          key: 'back',
          createGeometry: () => new THREE.BoxGeometry(w, backH, backT),
          transforms: [{ pos: [0, legH + seatT / 2 + backH / 2, -d / 2 + backT / 2] }],
          useMainMaterial: true,
          edges: !isRealistic,
          castShadow: true,
          receiveShadow: true,
        });
      }
      return parts;
    }

    case 'nightstand': {
      const parts: PartSpec[] = [{
        key: 'body',
        createGeometry: () => new THREE.BoxGeometry(w, h, d),
        transforms: [{ pos: [0, h / 2, 0] }],
        useMainMaterial: true,
        edges: !isRealistic,
        castShadow: true,
        receiveShadow: true,
      }];
      if (!isRealistic) {
        parts.push({
          key: 'handle',
          createGeometry: () => new THREE.BoxGeometry(Math.max(2, w - 4), 2, 1),
          transforms: [{ pos: [0, h * 0.7, d / 2 + 0.5] }],
          useMainMaterial: false,
          fixedColor: '#333333',
          edges: false,
          castShadow: false,
          receiveShadow: false,
        });
      }
      return parts;
    }

    case 'cabinet':
    case 'tv-stand': {
      const barW = isRealistic ? Math.max(2, w - 4) : w;
      const barH = isRealistic ? 4 : 2;
      const barD = isRealistic ? 2 : 1;
      const barZ = isRealistic ? d / 2 + 1 : d / 2 + 0.5;
      return [
        {
          key: 'body',
          createGeometry: () => new THREE.BoxGeometry(w, h, d),
          transforms: [{ pos: [0, h / 2, 0] }],
          useMainMaterial: true,
          edges: !isRealistic,
          castShadow: true,
          receiveShadow: true,
        },
        {
          key: 'seam',
          createGeometry: () => new THREE.BoxGeometry(barW, barH, barD),
          transforms: [{ pos: [0, h * 0.5, barZ] }],
          useMainMaterial: false,
          fixedColor: '#333333',
          edges: false,
          castShadow: false,
          receiveShadow: false,
        },
      ];
    }

    case 'wardrobe': {
      if (isRealistic) {
        return [
          {
            key: 'body',
            createGeometry: () => new THREE.BoxGeometry(w, h, d),
            transforms: [{ pos: [0, h / 2, 0] }],
            useMainMaterial: true,
            edges: false,
            castShadow: true,
            receiveShadow: true,
          },
          {
            key: 'doors',
            createGeometry: () => new THREE.BoxGeometry(Math.max(2, w / 2 - 2), h * 0.95, 2),
            transforms: [
              { pos: [-w / 4, h / 2, d / 2 + 0.5] },
              { pos: [w / 4, h / 2, d / 2 + 0.5] },
            ],
            useMainMaterial: true,
            solidColorOnly: true,
            edges: false,
            castShadow: false,
            receiveShadow: false,
          },
          {
            key: 'handles',
            createGeometry: () => new THREE.CylinderGeometry(1, 1, 20, 12),
            transforms: [
              { pos: [-w / 4 + 3, h / 2, d / 2 + 2.2] },
              { pos: [w / 4 - 3, h / 2, d / 2 + 2.2] },
            ],
            useMainMaterial: false,
            fixedColor: '#d4d4d4',
            metalness: 0.85,
            roughness: 0.2,
            edges: false,
            castShadow: false,
            receiveShadow: false,
          },
        ];
      }
      return [
        {
          key: 'body',
          createGeometry: () => new THREE.BoxGeometry(w, h, d),
          transforms: [{ pos: [0, h / 2, 0] }],
          useMainMaterial: true,
          edges: true,
          castShadow: true,
          receiveShadow: true,
        },
        {
          key: 'seam',
          createGeometry: () => new THREE.BoxGeometry(2, h * 0.9, 1),
          transforms: [{ pos: [0, h / 2, d / 2 + 0.5] }],
          useMainMaterial: false,
          fixedColor: '#333333',
          edges: false,
          castShadow: false,
          receiveShadow: false,
        },
        {
          key: 'handles',
          createGeometry: () => new THREE.BoxGeometry(3, 15, 2),
          transforms: [
            { pos: [-10, h / 2, d / 2 + 1] },
            { pos: [10, h / 2, d / 2 + 1] },
          ],
          useMainMaterial: false,
          fixedColor: '#c0c0c0',
          metalness: 0.8,
          roughness: 0.2,
          edges: false,
          castShadow: false,
          receiveShadow: false,
        },
      ];
    }

    default:
      return [{
        key: 'box',
        createGeometry: () => new THREE.BoxGeometry(w, h, d),
        transforms: [{ pos: [0, h / 2, 0] }],
        useMainMaterial: true,
        edges: !isRealistic,
        castShadow: true,
        receiveShadow: true,
      }];
  }
}

interface InstancedPartMeshProps {
  part: PartSpec;
  items: FurnitureItem[];
  isRealistic: boolean;
  hoveredId: string | number | null;
  customMap: THREE.Texture | null;
  patternMap: THREE.Texture | null;
  normalMap: THREE.Texture | null;
  roughnessMap: THREE.Texture | null;
  bumpScale: number;
  onSelect: (id: string | number, e: ThreeEvent<MouseEvent>) => void;
  onHover: (id: string | number | null) => void;
}

function InstancedPartMesh({
  part,
  items,
  isRealistic,
  hoveredId,
  customMap,
  patternMap,
  normalMap,
  roughnessMap,
  bumpScale,
  onSelect,
  onHover,
}: InstancedPartMeshProps) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const sample = items[0];

  const { geometry, matrices, itemIds, edgesGeometry } = useMemo(() => {
    const geom = part.createGeometry();
    const mats: THREE.Matrix4[] = [];
    const ids: Array<string | number> = [];

    const itemMatrix = new THREE.Matrix4();
    const itemPos = new THREE.Vector3();
    const itemQuat = new THREE.Quaternion();
    const itemEuler = new THREE.Euler();
    const unitScale = new THREE.Vector3(1, 1, 1);

    const localMatrix = new THREE.Matrix4();
    const localPos = new THREE.Vector3();
    const localQuat = new THREE.Quaternion();
    const localEuler = new THREE.Euler();

    for (const item of items) {
      const rot = rotationToRadians(item.rotation);
      itemPos.set(item.x + item.width / 2, 0, item.y + item.depth / 2);
      itemEuler.set(rot.x, rot.y, rot.z);
      itemQuat.setFromEuler(itemEuler);
      itemMatrix.compose(itemPos, itemQuat, unitScale);

      for (const t of part.transforms) {
        localPos.set(t.pos[0], t.pos[1], t.pos[2]);
        if (t.rot) {
          localEuler.set(t.rot[0], t.rot[1], t.rot[2]);
          localQuat.setFromEuler(localEuler);
        } else {
          localQuat.identity();
        }
        localMatrix.compose(localPos, localQuat, unitScale);

        const combined = new THREE.Matrix4().multiplyMatrices(itemMatrix, localMatrix);
        mats.push(combined);
        ids.push(item.id);
      }
    }

    const edgeGeom = part.edges ? buildMergedEdgesGeometry(geom, mats) : null;
    return { geometry: geom, matrices: mats, itemIds: ids, edgesGeometry: edgeGeom };
  }, [part, items]);

  useEffect(() => () => {
    geometry.dispose();
    edgesGeometry?.dispose();
  }, [geometry, edgesGeometry]);

  // Apply instance transforms
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    mesh.count = matrices.length;
    for (let i = 0; i < matrices.length; i += 1) {
      mesh.setMatrixAt(i, matrices[i]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices]);

  // Apply per-instance colors (supports mixed colors + hover highlight in 1 draw call)
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || !part.useMainMaterial) return;
    const color = new THREE.Color();
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      const isHovered = hoveredId === item.id;
      const hex = isHovered
        ? '#ffcc00'
        : (customMap && !part.solidColorOnly ? '#ffffff' : (item.color || '#ffffff'));
      color.set(hex);
      const stride = part.transforms.length;
      const base = i * stride;
      for (let t = 0; t < stride; t += 1) {
        mesh.setColorAt(base + t, color);
      }
    }
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  }, [items, hoveredId, customMap, part]);

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (typeof window.__onFurniturePointerDown === 'function') {
      window.__onFurniturePointerDown(e);
    }
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.instanceId === undefined) return;
    const id = itemIds[e.instanceId];
    if (id !== undefined) onSelect(id, e);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (e.instanceId === undefined) return;
    const id = itemIds[e.instanceId];
    if (id !== undefined) onHover(id);
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onHover(null);
  };

  const useTexturedMain = part.useMainMaterial && !part.solidColorOnly;
  const matKey = part.useMainMaterial
    ? `inst-mat-${sample.customTextureId || getItemMaterialName(sample) || 'solid'}-${part.solidColorOnly ? 's' : 't'}-${isRealistic ? 'r' : 'c'}`
    : `inst-fixed-${part.key}-${part.fixedColor}`;

  return (
    <>
      <instancedMesh
        ref={meshRef}
        name={`instanced-${sample.type}-${part.key}`}
        args={[geometry, undefined, matrices.length]}
        castShadow={part.castShadow}
        receiveShadow={part.receiveShadow}
        userData={{ isFurniture: true, itemIds }}
        onPointerDown={handlePointerDown}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        {part.useMainMaterial ? (
          <meshPhysicalMaterial
            key={matKey}
            color="#ffffff"
            map={useTexturedMain ? (patternMap || undefined) : undefined}
            normalMap={useTexturedMain ? (normalMap || undefined) : undefined}
            normalScale={new THREE.Vector2(bumpScale * 0.72, bumpScale * 0.72)}
            roughnessMap={useTexturedMain ? (roughnessMap || undefined) : undefined}
            roughness={isRealistic ? (sample.roughness !== undefined ? sample.roughness : 0.45) : 0.88}
            metalness={isRealistic ? (sample.metalness !== undefined ? sample.metalness : 0) : 0.04}
            clearcoat={isRealistic ? (sample.textureClearcoat || 0) : 0}
            clearcoatRoughness={0.16}
            envMapIntensity={isRealistic ? ((sample.metalness || 0) > 0.4 || sample.transparent ? 1.35 : 1.0) : 0}
            transparent={Boolean(sample.transparent)}
            opacity={sample.opacity || 1}
          />
        ) : (
          <meshStandardMaterial
            key={matKey}
            color={part.fixedColor || '#333333'}
            roughness={part.roughness ?? 0.5}
            metalness={part.metalness ?? 0}
            envMapIntensity={isRealistic && (part.metalness || 0) > 0.5 ? 1.4 : 0.8}
          />
        )}
      </instancedMesh>

      {edgesGeometry && (
        <lineSegments
          geometry={edgesGeometry}
          userData={{ excludeFromExport: true }}
        >
          <lineBasicMaterial color="#1e293b" transparent opacity={0.42} />
        </lineSegments>
      )}
    </>
  );
}

interface InstancedBatchProps {
  group: InstancedGroup;
  isRealistic: boolean;
  hoveredId: string | number | null;
  customTextures: CustomTextureEntry[];
  onSelect: (id: string | number, e: ThreeEvent<MouseEvent>) => void;
  onHover: (id: string | number | null) => void;
}

function InstancedBatch({ group, isRealistic, hoveredId, customTextures, onSelect, onHover }: InstancedBatchProps) {
  const [, setTexTick] = useState(0);
  const sample = group.items[0];
  const customTexEntry = sample.customTextureId
    ? customTextures.find((t) => t.id === sample.customTextureId) || null
    : null;
  useEffect(() => {
    if (!customTexEntry) return undefined;
    return subscribeCustomTextureLoad(customTexEntry.dataUrl, () => setTexTick((v) => v + 1));
  }, [customTexEntry]);

  const repeat = sample.textureRepeat || customTexEntry?.defaultRepeat || 2;
  const rot = sample.textureRotation ?? 0;
  const wrap = sample.textureWrapMode ?? customTexEntry?.wrapMode ?? 'repeat';
  const customPbr = customTexEntry
    ? getCustomTexturePBR(customTexEntry.dataUrl, repeat, repeat, rot, wrap)
    : null;
  const materialName = customTexEntry ? null : getItemMaterialName(sample);
  const matSet = !customTexEntry && isRealistic && materialName
    ? getMaterialTextureSet(materialName, { repeatX: repeat, repeatY: repeat, rotationDeg: rot, wrapMode: wrap })
    : null;
  const customMap = customPbr?.map || null;
  const patternMap = customMap || matSet?.map || null;
  const normalMap = isRealistic ? (customPbr?.normalMap || matSet?.normalMap || null) : null;
  const roughnessMap = isRealistic ? (customPbr?.roughnessMap || matSet?.roughnessMap || null) : null;
  const bumpScale = isRealistic
    ? (sample.textureBumpScale ?? (customTexEntry ? (customTexEntry.defaultBumpScale ?? 0.65) : (materialName ? getMaterialBumpScale(materialName) : 0)))
    : 0;

  const parts = useMemo(
    () => getPartSpecs(sample, isRealistic),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sample.isPrimitive, sample.type, sample.width, sample.depth, sample.height, isRealistic]
  );

  return (
    <>
      {parts.map((part) => (
        <InstancedPartMesh
          key={`${group.key}:${part.key}`}
          part={part}
          items={group.items}
          isRealistic={isRealistic}
          hoveredId={hoveredId}
          customMap={customMap}
          patternMap={patternMap}
          normalMap={normalMap}
          roughnessMap={roughnessMap}
          bumpScale={bumpScale}
          onSelect={onSelect}
          onHover={onHover}
        />
      ))}
    </>
  );
}

interface InstancedFurnitureLayerProps {
  groups: InstancedGroup[];
}

export function InstancedFurnitureLayer({ groups }: InstancedFurnitureLayerProps) {
  const { renderMode, editMode, selectFurniture, toggleSelectFurniture, customTextures } = useStore(
    useShallow((s) => ({
      renderMode: s.renderMode,
      editMode: s.editMode,
      selectFurniture: s.selectFurniture,
      toggleSelectFurniture: s.toggleSelectFurniture,
      customTextures: s.customTextures,
    }))
  );
  const { gl } = useThree();
  const [hoveredId, setHoveredId] = useState<string | number | null>(null);
  const isRealistic = renderMode === 'realistic';

  const handleSelect = (id: string | number, e: ThreeEvent<MouseEvent>) => {
    if (editMode && (e.shiftKey || e.ctrlKey || e.metaKey)) {
      toggleSelectFurniture(id);
    } else {
      selectFurniture(id);
    }
  };

  const handleHover = (id: string | number | null) => {
    setHoveredId(id);
    if (editMode) {
      gl.domElement.style.cursor = id != null ? 'grab' : 'default';
    }
  };

  if (groups.length === 0) return null;

  return (
    <group name="instanced-furniture-layer">
      {groups.map((group) => (
        <InstancedBatch
          key={group.key}
          group={group}
          isRealistic={isRealistic}
          hoveredId={hoveredId}
          customTextures={customTextures}
          onSelect={handleSelect}
          onHover={handleHover}
        />
      ))}
    </group>
  );
}

interface BaseboardSegmentWithColor extends BaseboardSegment {
  color?: string;
}

interface InstancedBaseboardsProps {
  segments: BaseboardSegmentWithColor[];
  color?: string;
}

/**
 * Batches all room wall baseboards into a single THREE.InstancedMesh draw call.
 */
export function InstancedBaseboards({ segments, color }: InstancedBaseboardsProps) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const geometry = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);

  useEffect(() => () => {
    geometry.dispose();
  }, [geometry]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const c = new THREE.Color();
    mesh.count = segments.length;
    segments.forEach((seg, i) => {
      dummy.position.set(seg.pos[0], seg.pos[1], seg.pos[2]);
      dummy.scale.set(seg.size[0], seg.size[1], seg.size[2]);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, c.set(seg.color || color || '#dcd6cb'));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [segments, color]);

  if (segments.length === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      name="room-baseboards"
      args={[geometry, undefined, segments.length]}
      receiveShadow
    >
      <meshStandardMaterial color="#ffffff" roughness={0.62} />
    </instancedMesh>
  );
}
