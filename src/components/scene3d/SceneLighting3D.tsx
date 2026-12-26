import { useEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import type { LightingMode, RenderMode, Room, RoomBounds } from '../../types/domain';
import { mixHexColors } from '../../utils/palettes';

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

export function SceneLighting({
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
