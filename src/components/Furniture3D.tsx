import { useEffect, useRef, useState } from 'react';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store/useStore';
import type { FurnitureItem } from '../types/domain';
import { rotationToRadians } from '../utils/rotation';
import CustomFurnitureMesh from './CustomFurnitureMesh';
import {
  getCustomTexturePBR,
  getItemMaterialName,
  getMaterialBumpScale,
  getMaterialTextureSet,
  subscribeCustomTextureLoad,
} from '../utils/textures';
import { isPartitionItem } from '../utils/architecture';
import { CustomModelMesh } from './furniture3d/CustomModelMesh';
import { FurnitureDimensionCallouts } from './furniture3d/FurnitureDimensionCallouts';
import {
  renderFurnitureGeometry,
  renderPrimitiveModel,
} from './furniture3d/furnitureGeometryModels';

interface Furniture3DProps {
  item: FurnitureItem;
  isSelected: boolean;
  isColliding?: boolean;
  onClick: () => void;
}

function Furniture3D({ item, isSelected, isColliding = false, onClick }: Furniture3DProps) {
  const groupRef = useRef<THREE.Group | null>(null);
  const [hovered, setHovered] = useState(false);
  const {
    renderMode,
    editMode,
    toggleSelectFurniture,
    lightingMode,
    customTextures,
    showDimensions,
    animateSelection,
    walkthroughMode,
    explodedItemId,
    explodeSettings,
  } = useStore(
    useShallow((s) => ({
      renderMode: s.renderMode,
      editMode: s.editMode,
      toggleSelectFurniture: s.toggleSelectFurniture,
      lightingMode: s.lightingMode,
      customTextures: s.customTextures,
      showDimensions: s.showDimensions,
      animateSelection: s.animateSelection,
      walkthroughMode: s.walkthroughMode,
      explodedItemId: s.explodedItemId,
      explodeSettings: s.explodeSettings,
    }))
  );
  const { gl } = useThree();

  useFrame((state) => {
    if (!groupRef.current) return;
    if (isSelected && animateSelection) {
      groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 2) * 0.05;
    } else if (groupRef.current.rotation.y !== 0) {
      groupRef.current.rotation.y = 0;
    }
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

  const [, setTexTick] = useState(0);
  const isRealistic = renderMode === 'realistic';
  const customTexEntry = item.customTextureId
    ? customTextures.find((t) => t.id === item.customTextureId) || null
    : null;
  useEffect(() => {
    if (!customTexEntry) return undefined;
    return subscribeCustomTextureLoad(customTexEntry.dataUrl, () => setTexTick((v) => v + 1));
  }, [customTexEntry]);

  const repeat = item.textureRepeat || customTexEntry?.defaultRepeat || 2;
  const texRot = item.textureRotation ?? 0;
  const texWrap = item.textureWrapMode ?? customTexEntry?.wrapMode ?? 'repeat';
  const customPbr = customTexEntry
    ? getCustomTexturePBR(customTexEntry.dataUrl, repeat, repeat, texRot, texWrap)
    : null;
  const materialName = customTexEntry ? null : getItemMaterialName(item);
  const matSet = !customTexEntry && isRealistic && materialName
    ? getMaterialTextureSet(materialName, { repeatX: repeat, repeatY: repeat, rotationDeg: texRot, wrapMode: texWrap })
    : null;

  const patternMap = customPbr?.map || matSet?.map || null;
  const normalMap = isRealistic ? (customPbr?.normalMap || matSet?.normalMap || null) : null;
  const roughnessMap = isRealistic ? (customPbr?.roughnessMap || matSet?.roughnessMap || null) : null;
  const bumpScale = isRealistic
    ? (item.textureBumpScale ?? (customTexEntry ? (customTexEntry.defaultBumpScale ?? 0.65) : (materialName ? getMaterialBumpScale(materialName) : 0)))
    : 0;
  const tintHex = customTexEntry && item.textureTint ? item.textureTint : '#ffffff';
  const baseColor = isColliding
    ? '#e0455a'
    : hovered
      ? '#ffcc00'
      : customPbr
        ? tintHex
        : item.color;
  const clearcoat = isRealistic ? (item.textureClearcoat || 0) : 0;

  const mainMaterial = (
    <meshPhysicalMaterial
      key={`mat-${customTexEntry?.id || materialName || 'solid'}-${texWrap}-${texRot}-${normalMap ? 'n' : 'p'}-${isRealistic ? 'r' : 's'}`}
      color={baseColor}
      map={patternMap || undefined}
      normalMap={normalMap || undefined}
      normalScale={new THREE.Vector2(bumpScale * 0.72, bumpScale * 0.72)}
      roughnessMap={roughnessMap || undefined}
      emissive={isColliding ? '#7a1220' : '#000000'}
      emissiveIntensity={isColliding ? 0.6 : 0}
      roughness={isRealistic ? (item.roughness !== undefined ? item.roughness : (customTexEntry?.defaultRoughness ?? 0.45)) : 0.88}
      metalness={isRealistic ? (item.metalness !== undefined ? item.metalness : (customTexEntry?.defaultMetalness ?? 0)) : 0.04}
      clearcoat={clearcoat}
      clearcoatRoughness={0.16}
      envMapIntensity={isRealistic ? ((item.metalness || 0) > 0.4 || item.transparent || clearcoat > 0.2 ? 1.35 : 1.0) : 0}
      transparent={Boolean(item.transparent)}
      opacity={isSelected ? 0.9 : (item.opacity || 1)}
    />
  );

  const modelCtx = {
    item,
    mainMaterial,
    isRealistic,
    isColliding,
    hovered,
    isSelected,
    lightingMode,
    onPointerDown: handlePointerDown,
  };

  const isPartition = isPartitionItem(item);
  const isCustomModel = item.type === 'custom-model' || Boolean(item.customModelId);
  const isCustomBuild = item.type === 'custom-build' || Boolean(item.customBuild);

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
        {isCustomBuild && item.customBuild ? (
          <CustomFurnitureMesh
            spec={item.customBuild}
            targetWidth={item.width}
            targetDepth={item.depth}
            targetHeight={item.height}
            isRealistic={isRealistic}
            isColliding={isColliding}
            hovered={hovered}
            explodeSettings={explodeSettings}
            animateExplode={explodedItemId === item.id && !walkthroughMode}
            showConnectionLines={explodedItemId === item.id && !walkthroughMode}
            showFasteners={explodedItemId === item.id || item.customBuild.showFasteners !== false}
            onPointerDown={handlePointerDown}
          />
        ) : isCustomModel ? (
          <CustomModelMesh
            item={item}
            isRealistic={isRealistic}
            isColliding={isColliding}
            hovered={hovered}
            isSelected={isSelected}
            baseColor={baseColor}
            patternMap={patternMap}
            normalMap={normalMap}
            roughnessMap={roughnessMap}
            bumpScale={bumpScale}
            onPointerDown={handlePointerDown}
          />
        ) : item.isPrimitive ? (
          renderPrimitiveModel(modelCtx)
        ) : (
          renderFurnitureGeometry(modelCtx)
        )}
      </group>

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

      {isSelected && !isColliding && (
        <mesh position={[0, item.height / 2, 0]} userData={{ excludeFromExport: true }}>
          <boxGeometry args={[item.width + 5, item.height + 5, item.depth + 5]} />
          <meshBasicMaterial color="#0d6efd" wireframe transparent opacity={0.3} />
        </mesh>
      )}

      {isSelected && showDimensions && !walkthroughMode && (
        <FurnitureDimensionCallouts item={item} lightingMode={lightingMode} />
      )}
    </group>
  );
}

export default Furniture3D;
