import { useEffect, useMemo, useState } from 'react';
import { type ThreeEvent } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../../store/useStore';
import type { FurnitureItem } from '../../types/domain';
import { loadCustomModelTemplate, type ParsedModelTemplate } from '../../utils/customModels';

interface CustomModelMeshProps {
  item: FurnitureItem;
  isRealistic: boolean;
  isColliding: boolean;
  hovered: boolean;
  isSelected: boolean;
  baseColor: string;
  patternMap: THREE.Texture | null;
  normalMap: THREE.Texture | null;
  roughnessMap: THREE.Texture | null;
  bumpScale: number;
  onPointerDown: (e: ThreeEvent<PointerEvent>) => void;
}

export function CustomModelMesh({
  item,
  isRealistic,
  isColliding,
  hovered,
  isSelected,
  baseColor,
  patternMap,
  normalMap,
  roughnessMap,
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

    const overrideMat = new THREE.MeshPhysicalMaterial({
      color: baseColor || '#cbd5e1',
      map: (!useOriginal && patternMap) ? patternMap : null,
      normalMap: (!useOriginal && normalMap) ? normalMap : null,
      normalScale: new THREE.Vector2(bumpScale * 0.75, bumpScale * 0.75),
      roughnessMap: (!useOriginal && roughnessMap) ? roughnessMap : null,
      emissive: new THREE.Color(isColliding ? '#7a1220' : hovered ? '#4d3a00' : '#000000'),
      emissiveIntensity: isColliding ? 0.6 : hovered ? 0.25 : 0,
      roughness: isRealistic ? (item.roughness !== undefined ? item.roughness : 0.48) : 0.86,
      metalness: isRealistic ? (item.metalness !== undefined ? item.metalness : 0.05) : 0.04,
      clearcoat: isRealistic ? (item.textureClearcoat || 0) : 0,
      clearcoatRoughness: 0.16,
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
    normalMap,
    roughnessMap,
    bumpScale,
    isRealistic,
    item.roughness,
    item.metalness,
    item.textureClearcoat,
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
