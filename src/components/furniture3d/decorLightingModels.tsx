import { Edges } from '@react-three/drei';
import { renderModelBox, type FurnitureModelContext } from './modelPrimitives';

export function renderDecorLightingModel(ctx: FurnitureModelContext) {
  const { item, mainMaterial, isRealistic, lightingMode, onPointerDown } = ctx;
  const edges = !isRealistic;
  const isEvening = lightingMode === 'evening';
  const w = item.width;
  const d = item.depth;
  const h = item.height;

  const brassMat = <meshStandardMaterial color="#cfa857" metalness={0.88} roughness={0.22} envMapIntensity={1.4} />;
  const darkMetalMat = <meshStandardMaterial color="#272b30" metalness={0.78} roughness={0.35} />;
  const shadeMaterial = (
    <meshStandardMaterial
      color="#f4e6c8"
      emissive="#ffd58a"
      emissiveIntensity={isEvening ? (isRealistic ? 1.55 : 1.15) : (isRealistic ? 0.65 : 0)}
      roughness={0.85}
      metalness={0}
    />
  );

  switch (item.type) {
    case 'floor-lamp': {
      const width = Math.min(w, d);
      const baseRadius = width * 0.32;
      const baseH = isRealistic ? 5 : 4;
      const poleRadius = Math.max(1.2, width * 0.03);
      const shadeH = h * 0.22;
      const shadeTopR = width * 0.26;
      const shadeBottomR = width * 0.48;
      const shadeY = h - shadeH / 2;
      const poleH = Math.max(4, h - shadeH - baseH);
      const segments = isRealistic ? 32 : 16;
      return (
        <group>
          {isEvening && (
            <pointLight
              position={[0, shadeY - shadeH * 0.15, 0]}
              color="#ffd18a"
              intensity={isRealistic ? 0.95 : 0.65}
              distance={320}
              decay={0}
            />
          )}
          <mesh position={[0, baseH / 2, 0]} onPointerDown={onPointerDown} castShadow receiveShadow>
            <cylinderGeometry args={[baseRadius, baseRadius * 1.1, baseH, segments]} />
            {mainMaterial}
          </mesh>
          {!isRealistic && (
            <Edges position={[0, baseH / 2, 0]}>
              <cylinderGeometry args={[baseRadius, baseRadius * 1.1, baseH, segments]} />
            </Edges>
          )}
          <mesh position={[0, baseH + poleH / 2, 0]} onPointerDown={onPointerDown} castShadow>
            <cylinderGeometry args={[poleRadius, poleRadius, poleH, 12]} />
            {mainMaterial}
          </mesh>
          <mesh position={[0, shadeY, 0]} onPointerDown={onPointerDown} castShadow={!isEvening}>
            <cylinderGeometry args={[shadeTopR, shadeBottomR, shadeH, segments]} />
            {shadeMaterial}
          </mesh>
          {!isRealistic && (
            <Edges position={[0, shadeY, 0]}>
              <cylinderGeometry args={[shadeTopR, shadeBottomR, shadeH, segments]} />
            </Edges>
          )}
        </group>
      );
    }

    case 'arc-lamp': {
      const baseR = Math.min(w, 40) * 0.42;
      const baseH = 7;
      const reachZ = d * 0.42;
      const domeR = 16;
      return (
        <group>
          {isEvening && (
            <pointLight position={[0, h - 32, reachZ]} color="#ffd18a" intensity={isRealistic ? 1.05 : 0.7} distance={340} decay={0} />
          )}
          <mesh position={[0, baseH / 2, -reachZ * 0.75]} onPointerDown={onPointerDown} castShadow receiveShadow>
            <cylinderGeometry args={[baseR, baseR * 1.06, baseH, 24]} />
            <meshStandardMaterial color="#ece8e0" roughness={0.35} />
          </mesh>
          <mesh position={[0, h * 0.48, -reachZ * 0.75]} onPointerDown={onPointerDown} castShadow>
            <cylinderGeometry args={[1.6, 2.2, h * 0.9, 12]} />
            {mainMaterial}
          </mesh>
          <mesh position={[0, h * 0.93, -reachZ * 0.1]} rotation={[Math.PI / 2 - 0.15, 0, 0]} onPointerDown={onPointerDown} castShadow>
            <cylinderGeometry args={[1.3, 1.5, reachZ * 1.45, 10]} />
            {mainMaterial}
          </mesh>
          <mesh position={[0, h * 0.81, reachZ * 0.6]} onPointerDown={onPointerDown}>
            <cylinderGeometry args={[4, domeR, 18, isRealistic ? 28 : 16]} />
            {mainMaterial}
          </mesh>
          <mesh position={[0, h * 0.74, reachZ * 0.6]} onPointerDown={onPointerDown}>
            <sphereGeometry args={[domeR * 0.42, 16, 12]} />
            {shadeMaterial}
          </mesh>
        </group>
      );
    }

    case 'tripod-lamp': {
      const shadeH = h * 0.24;
      const legH = h - shadeH * 0.7;
      const legSpread = Math.min(w, d) * 0.36;
      const angles = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3];
      return (
        <group>
          {isEvening && (
            <pointLight position={[0, h - shadeH * 0.5, 0]} color="#ffd18a" intensity={isRealistic ? 0.95 : 0.65} distance={300} decay={0} />
          )}
          {angles.map((ang, i) => {
            const bx = Math.sin(ang) * legSpread * 0.52;
            const bz = Math.cos(ang) * legSpread * 0.52;
            return (
              <mesh
                key={i}
                position={[bx, legH / 2, bz]}
                rotation={[Math.cos(ang) * 0.17, 0, -Math.sin(ang) * 0.17]}
                onPointerDown={onPointerDown}
                castShadow
              >
                <cylinderGeometry args={[1.3, 1.8, legH, 10]} />
                {mainMaterial}
              </mesh>
            );
          })}
          <mesh position={[0, h - shadeH / 2, 0]} onPointerDown={onPointerDown} castShadow={!isEvening}>
            <cylinderGeometry args={[w * 0.32, w * 0.38, shadeH, isRealistic ? 28 : 16]} />
            {shadeMaterial}
          </mesh>
        </group>
      );
    }

    case 'table-lamp': {
      const baseH = h * 0.5;
      const shadeH = h * 0.46;
      const r = Math.min(w, d) / 2;
      return (
        <group>
          {isEvening && (
            <pointLight position={[0, h - shadeH * 0.4, 0]} color="#ffd28c" intensity={isRealistic ? 0.75 : 0.5} distance={220} decay={0} />
          )}
          <mesh position={[0, baseH / 2, 0]} onPointerDown={onPointerDown} castShadow receiveShadow>
            <cylinderGeometry args={[r * 0.34, r * 0.46, baseH, isRealistic ? 24 : 14]} />
            {mainMaterial}
          </mesh>
          <mesh position={[0, h - shadeH / 2, 0]} onPointerDown={onPointerDown} castShadow={!isEvening}>
            <cylinderGeometry args={[r * 0.72, r * 0.96, shadeH, isRealistic ? 28 : 16]} />
            {shadeMaterial}
          </mesh>
        </group>
      );
    }

    case 'chandelier': {
      const mountY = 185;
      const armR = Math.min(w, d) * 0.42;
      const globeCount = 6;
      return (
        <group position={[0, mountY, 0]}>
          {isEvening && (
            <pointLight position={[0, 14, 0]} color="#ffda96" intensity={isRealistic ? 1.2 : 0.85} distance={420} decay={0} />
          )}
          <mesh position={[0, h * 0.65, 0]} onPointerDown={onPointerDown}>
            <cylinderGeometry args={[1.4, 1.4, h * 0.7, 10]} />
            {mainMaterial}
          </mesh>
          <mesh position={[0, h * 0.3, 0]} onPointerDown={onPointerDown}>
            <cylinderGeometry args={[6, 6, 4, 16]} />
            {mainMaterial}
          </mesh>
          {Array.from({ length: globeCount }).map((_, i) => {
            const ang = (i * Math.PI * 2) / globeCount;
            const gx = Math.cos(ang) * armR;
            const gz = Math.sin(ang) * armR;
            return (
              <group key={i}>
                <mesh
                  position={[gx * 0.5, h * 0.25, gz * 0.5]}
                  rotation={[0, -ang, Math.PI / 2 - 0.12]}
                  onPointerDown={onPointerDown}
                >
                  <cylinderGeometry args={[1, 1, armR, 8]} />
                  {mainMaterial}
                </mesh>
                <mesh position={[gx, h * 0.2, gz]} onPointerDown={onPointerDown}>
                  <sphereGeometry args={[6.5, 16, 12]} />
                  {shadeMaterial}
                </mesh>
              </group>
            );
          })}
        </group>
      );
    }

    case 'sconce': {
      return (
        <group position={[0, 145, 0]}>
          {isEvening && (
            <pointLight position={[0, 8, 8]} color="#ffd58a" intensity={isRealistic ? 0.65 : 0.45} distance={210} decay={0} />
          )}
          <mesh position={[0, 0, -d * 0.35]} rotation={[Math.PI / 2, 0, 0]} onPointerDown={onPointerDown} castShadow>
            <cylinderGeometry args={[w * 0.36, w * 0.36, 3, 18]} />
            {mainMaterial}
          </mesh>
          <mesh position={[0, 4, 0]} rotation={[Math.PI / 2, 0, 0]} onPointerDown={onPointerDown}>
            <cylinderGeometry args={[1.3, 1.3, d * 0.55, 8]} />
            {mainMaterial}
          </mesh>
          <mesh position={[0, 11, d * 0.18]} onPointerDown={onPointerDown}>
            <cylinderGeometry args={[w * 0.28, w * 0.38, h * 0.48, 18]} />
            {shadeMaterial}
          </mesh>
        </group>
      );
    }

    case 'plant':
    case 'tall-plant': {
      const isTall = item.type === 'tall-plant';
      const width = Math.min(w, d);
      const potH = h * (isTall ? 0.26 : 0.32);
      const rimH = Math.max(2, potH * 0.1);
      const topR = width * 0.46;
      const bottomR = width * 0.35;
      const stemH = Math.max(4, h * (isTall ? 0.52 : 0.45));
      const leafR = width * (isTall ? 0.28 : 0.24);
      const foliageY = potH + stemH * (isTall ? 0.85 : 1);
      const segments = isRealistic ? 24 : 12;
      const stemMat = <meshStandardMaterial color="#5b4332" roughness={0.9} metalness={0} />;
      const soilMat = <meshStandardMaterial color="#3d2f24" roughness={1} metalness={0} />;
      const leafMats = ['#3f7d4a', '#4b8f56', '#356b40', '#4f9a5b'];
      const leaves: Array<{ pos: [number, number, number]; r: number; key: string }> = [
        { pos: [0, 0, 0], r: leafR * 1.25, key: 'top' },
        { pos: [leafR * 0.95, -leafR * 0.35, 0], r: leafR, key: 'r' },
        { pos: [-leafR * 0.95, -leafR * 0.25, leafR * 0.2], r: leafR, key: 'l' },
        { pos: [0, -leafR * 0.45, leafR * 0.85], r: leafR * 0.9, key: 'f' },
        { pos: [0, -leafR * 0.3, -leafR * 0.85], r: leafR * 0.9, key: 'b' },
        { pos: [leafR * 0.35, leafR * 0.6, leafR * 0.35], r: leafR * 0.85, key: 'tr' },
        ...(isTall ? [
          { pos: [-leafR * 0.5, leafR * 0.72, -leafR * 0.4] as [number, number, number], r: leafR * 0.95, key: 'top2' },
          { pos: [leafR * 0.5, -leafR * 1.2, -leafR * 0.5] as [number, number, number], r: leafR * 0.85, key: 'low1' },
        ] : []),
      ];
      return (
        <group>
          <mesh position={[0, potH / 2, 0]} onPointerDown={onPointerDown} castShadow receiveShadow>
            <cylinderGeometry args={[topR, bottomR, potH, segments]} />
            {mainMaterial}
          </mesh>
          {!isRealistic && (
            <Edges position={[0, potH / 2, 0]}>
              <cylinderGeometry args={[topR, bottomR, potH, segments]} />
            </Edges>
          )}
          <mesh position={[0, potH - rimH / 2, 0]} onPointerDown={onPointerDown} castShadow>
            <cylinderGeometry args={[topR + 1.2, topR + 1.2, rimH, segments]} />
            {mainMaterial}
          </mesh>
          <mesh position={[0, potH + 0.4, 0]} onPointerDown={onPointerDown}>
            <cylinderGeometry args={[topR - 0.8, topR - 0.8, 1.4, segments]} />
            {soilMat}
          </mesh>
          <mesh position={[0, potH + stemH / 2 - 1, 0]} onPointerDown={onPointerDown} castShadow>
            <cylinderGeometry args={[1.3, 2.1, stemH, 8]} />
            {stemMat}
          </mesh>
          {leaves.map((leaf, i) => (
            <mesh
              key={leaf.key}
              position={[leaf.pos[0], foliageY + leaf.pos[1], leaf.pos[2]]}
              onPointerDown={onPointerDown}
              castShadow
              receiveShadow
            >
              <sphereGeometry args={[leaf.r, isRealistic ? 20 : 12, isRealistic ? 16 : 10]} />
              <meshStandardMaterial color={leafMats[i % leafMats.length]} roughness={0.85} metalness={0} />
            </mesh>
          ))}
        </group>
      );
    }

    case 'planter-box': {
      const troughH = h * 0.62;
      const soilMat = <meshStandardMaterial color="#3d2f24" roughness={1} />;
      const leafMats = ['#3f7d4a', '#4d9259', '#34693f'];
      return (
        <group>
          {renderModelBox('trough', [0, troughH / 2, 0], [w, troughH, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('soil', [0, troughH + 0.5, 0], [w - 4, 2, d - 4], soilMat, false, onPointerDown)}
          {[-0.32, -0.1, 0.1, 0.32].map((rx, i) => (
            <mesh
              key={i}
              position={[rx * w, troughH + h * 0.22, (i % 2 === 0 ? 1 : -1) * 2]}
              onPointerDown={onPointerDown}
              castShadow
            >
              <sphereGeometry args={[Math.min(w, d) * 0.42, 14, 12]} />
              <meshStandardMaterial color={leafMats[i % leafMats.length]} roughness={0.85} />
            </mesh>
          ))}
        </group>
      );
    }

    case 'round-rug': {
      const radius = Math.min(w, d) / 2;
      const thickness = Math.max(1.2, h || 2);
      const segs = isRealistic ? 48 : 28;
      return (
        <group position={[0, thickness / 2 + 0.2, 0]}>
          <mesh onPointerDown={onPointerDown} castShadow receiveShadow>
            <cylinderGeometry args={[radius, radius, thickness, segs]} />
            {mainMaterial}
          </mesh>
          {!isRealistic && (
            <Edges>
              <cylinderGeometry args={[radius, radius, thickness, segs]} />
            </Edges>
          )}
        </group>
      );
    }

    case 'floor-mirror': {
      const frameT = 4;
      const mirrorMat = <meshPhysicalMaterial color="#d8e7f2" metalness={0.94} roughness={0.05} clearcoat={1} envMapIntensity={1.6} />;
      return (
        <group>
          <group position={[0, h / 2, 0]} rotation={[-0.08, 0, 0]}>
            {renderModelBox('mirror-frame', [0, 0, 0], [w, h, frameT], mainMaterial, edges, onPointerDown)}
            {renderModelBox('mirror-glass', [0, 0, frameT / 2 + 0.3], [w - 8, h - 8, 1.4], mirrorMat, false, onPointerDown)}
          </group>
          {renderModelBox('kickstand', [0, h * 0.35, -d * 0.3], [w * 0.68, h * 0.72, 3], mainMaterial, edges, onPointerDown)}
        </group>
      );
    }

    case 'fireplace': {
      const mantelH = 12;
      const hearthH = 10;
      const colW = w * 0.22;
      const fireboxH = h - mantelH - hearthH;
      const darkBoxMat = <meshStandardMaterial color="#18181b" roughness={0.9} />;
      const emberMat = (
        <meshStandardMaterial
          color="#ff6b2b"
          emissive="#ff5a14"
          emissiveIntensity={isEvening ? 2.1 : 1.1}
          roughness={0.5}
        />
      );
      return (
        <group>
          {isEvening && (
            <pointLight position={[0, hearthH + fireboxH * 0.4, d * 0.28]} color="#ff8e47" intensity={1.15} distance={300} decay={0} />
          )}
          {renderModelBox('hearth', [0, hearthH / 2, 2], [w + 6, hearthH, d + 4], mainMaterial, edges, onPointerDown)}
          {renderModelBox('col-l', [-w / 2 + colW / 2, hearthH + fireboxH / 2, 0], [colW, fireboxH, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('col-r', [w / 2 - colW / 2, hearthH + fireboxH / 2, 0], [colW, fireboxH, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('backbox', [0, hearthH + fireboxH / 2, -d * 0.16], [w - colW * 2, fireboxH, d * 0.68], darkBoxMat, false, onPointerDown)}
          {renderModelBox('mantel', [0, h - mantelH / 2, 1], [w + 8, mantelH, d + 6], mainMaterial, edges, onPointerDown)}
          {renderModelBox('embers', [0, hearthH + 4, 2], [w * 0.42, 6, 12], emberMat, false, onPointerDown)}
        </group>
      );
    }

    case 'tv-screen': {
      const mountY = 100;
      const screenMat = <meshStandardMaterial color="#111827" roughness={0.14} metalness={0.3} emissive="#1d4ed8" emissiveIntensity={isEvening ? 0.25 : 0.05} />;
      return (
        <group position={[0, mountY, 0]}>
          {renderModelBox('tv-chassis', [0, h / 2, 0], [w, h, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('tv-display', [0, h / 2, d / 2 + 0.5], [w - 5, h - 5, 1.2], screenMat, false, onPointerDown)}
          {renderModelBox('tv-mount', [0, h / 2, -d * 0.4], [w * 0.35, h * 0.35, d * 0.8], darkMetalMat, false, onPointerDown)}
        </group>
      );
    }

    case 'wall-art': {
      const mountY = 115;
      const canvasMat = <meshStandardMaterial color="#f5efe6" roughness={0.92} />;
      const accentA = <meshStandardMaterial color="#c06c4c" roughness={0.85} />;
      const accentB = <meshStandardMaterial color="#2f4858" roughness={0.85} />;
      return (
        <group position={[0, mountY, 0]}>
          {renderModelBox('art-frame', [0, h / 2, 0], [w, h, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('art-mat', [0, h / 2, d / 2 + 0.4], [w - 8, h - 8, 1.2], canvasMat, false, onPointerDown)}
          {renderModelBox('art-shape-1', [-w * 0.14, h * 0.52, d / 2 + 1.2], [w * 0.32, h * 0.45, 0.8], accentA, false, onPointerDown)}
          <mesh position={[w * 0.14, h * 0.46, d / 2 + 1.4]} rotation={[Math.PI / 2, 0, 0]} onPointerDown={onPointerDown}>
            <cylinderGeometry args={[Math.min(w, h) * 0.18, Math.min(w, h) * 0.18, 0.8, 20]} />
            {accentB}
          </mesh>
        </group>
      );
    }

    case 'vase': {
      const r = Math.min(w, d) / 2;
      const bodyH = h * 0.72;
      const segs = isRealistic ? 24 : 14;
      const reedMat = <meshStandardMaterial color="#c7b292" roughness={0.95} />;
      return (
        <group>
          <mesh position={[0, bodyH * 0.45, 0]} onPointerDown={onPointerDown} castShadow receiveShadow>
            <cylinderGeometry args={[r * 0.9, r * 0.62, bodyH * 0.8, segs]} />
            {mainMaterial}
          </mesh>
          <mesh position={[0, bodyH * 0.9, 0]} onPointerDown={onPointerDown} castShadow>
            <cylinderGeometry args={[r * 0.42, r * 0.78, bodyH * 0.25, segs]} />
            {mainMaterial}
          </mesh>
          {[-0.14, 0, 0.14].map((tilt, i) => (
            <mesh key={i} position={[tilt * 14, h * 0.82, (i - 1) * 2]} rotation={[0.08 * (i - 1), 0, tilt]} onPointerDown={onPointerDown}>
              <cylinderGeometry args={[0.7, 0.9, h * 0.42, 6]} />
              {reedMat}
            </mesh>
          ))}
        </group>
      );
    }

    case 'sculpture': {
      const plinthH = h * 0.66;
      const ringR = Math.min(w, d) * 0.28;
      return (
        <group>
          {renderModelBox('plinth', [0, plinthH / 2, 0], [w, plinthH, d], mainMaterial, edges, onPointerDown)}
          <mesh position={[0, plinthH + ringR * 1.1, 0]} rotation={[0.2, 0.5, 0]} onPointerDown={onPointerDown} castShadow>
            <torusGeometry args={[ringR, ringR * 0.24, 16, 32]} />
            {brassMat}
          </mesh>
          <mesh position={[0, plinthH + ringR * 1.1, 0]} onPointerDown={onPointerDown} castShadow>
            <sphereGeometry args={[ringR * 0.45, 20, 16]} />
            {mainMaterial}
          </mesh>
        </group>
      );
    }

    case 'piano': {
      const lowerH = h * 0.64;
      const upperH = h - lowerH;
      const kbD = d * 0.36;
      const whiteKeyMat = <meshStandardMaterial color="#f8fafc" roughness={0.25} />;
      const blackKeyMat = <meshStandardMaterial color="#18181b" roughness={0.35} />;
      return (
        <group>
          {renderModelBox('piano-back', [0, h / 2, -d * 0.14], [w, h, d * 0.72], mainMaterial, edges, onPointerDown)}
          {renderModelBox('piano-keyshelf', [0, lowerH, d * 0.22], [w, 6, kbD], mainMaterial, edges, onPointerDown)}
          {renderModelBox('white-keys', [0, lowerH + 3.8, d * 0.25], [w * 0.88, 2.2, kbD * 0.78], whiteKeyMat, false, onPointerDown)}
          {renderModelBox('piano-leg-l', [-w / 2 + 5, lowerH / 2, d * 0.32], [6, lowerH, 6], mainMaterial, edges, onPointerDown)}
          {renderModelBox('piano-leg-r', [w / 2 - 5, lowerH / 2, d * 0.32], [6, lowerH, 6], mainMaterial, edges, onPointerDown)}
          {renderModelBox('music-desk', [0, lowerH + upperH * 0.28, d * 0.12], [w * 0.45, 20, 2], whiteKeyMat, edges, onPointerDown)}
          {[-0.08, 0, 0.08].map((px, i) => (
            <mesh key={i} position={[px * w, 3.5, d * 0.18]} rotation={[Math.PI / 2, 0, 0]} onPointerDown={onPointerDown}>
              <cylinderGeometry args={[1.4, 1.4, 7, 10]} />
              {brassMat}
            </mesh>
          ))}
          {Array.from({ length: 14 }).map((_, i) => (
            <mesh key={i} position={[-w * 0.4 + (i * w * 0.8) / 13, lowerH + 5.2, d * 0.19]} onPointerDown={onPointerDown}>
              <boxGeometry args={[2.2, 2, kbD * 0.48]} />
              {blackKeyMat}
            </mesh>
          ))}
        </group>
      );
    }

    case 'aquarium': {
      const standH = h * 0.54;
      const tankH = h - standH;
      const waterMat = (
        <meshPhysicalMaterial
          color="#38bdf8"
          transparent
          opacity={0.48}
          roughness={0.08}
          clearcoat={0.85}
          emissive="#0284c7"
          emissiveIntensity={isEvening ? 0.55 : 0.18}
        />
      );
      const sandMat = <meshStandardMaterial color="#e7d3ad" roughness={0.95} />;
      const coralMat = <meshStandardMaterial color="#16a34a" roughness={0.85} />;
      return (
        <group>
          {isEvening && (
            <pointLight position={[0, standH + tankH * 0.55, d * 0.35]} color="#7dd3fc" intensity={0.75} distance={240} decay={0} />
          )}
          {renderModelBox('aq-stand', [0, standH / 2, 0], [w, standH, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('aq-hood', [0, h - 3, 0], [w, 6, d], darkMetalMat, edges, onPointerDown)}
          {renderModelBox('aq-sand', [0, standH + 3, 0], [w - 4, 5, d - 4], sandMat, false, onPointerDown)}
          <mesh position={[0, standH + tankH / 2, 0]} onPointerDown={onPointerDown}>
            <boxGeometry args={[w - 2, tankH - 6, d - 2]} />
            {waterMat}
          </mesh>
          {[-0.25, 0.15, 0.3].map((kx, i) => (
            <mesh key={i} position={[kx * w, standH + 12 + i * 3, (i - 1) * 4]} onPointerDown={onPointerDown}>
              <sphereGeometry args={[5.5, 10, 8]} />
              {coralMat}
            </mesh>
          ))}
        </group>
      );
    }

    case 'pet-bed': {
      const bolster = 10;
      const padH = Math.max(4, h * 0.35);
      const padMat = <meshStandardMaterial color="#f5efe6" roughness={0.95} />;
      return (
        <group>
          {renderModelBox('pad', [0, padH / 2, 0], [w - bolster * 1.4, padH, d - bolster * 1.4], padMat, edges, onPointerDown)}
          {renderModelBox('back-wall', [0, h / 2, -d / 2 + bolster / 2], [w, h, bolster], mainMaterial, edges, onPointerDown)}
          {renderModelBox('left-wall', [-w / 2 + bolster / 2, h / 2, bolster / 2], [bolster, h, d - bolster], mainMaterial, edges, onPointerDown)}
          {renderModelBox('right-wall', [w / 2 - bolster / 2, h / 2, bolster / 2], [bolster, h, d - bolster], mainMaterial, edges, onPointerDown)}
        </group>
      );
    }

    default:
      return null;
  }
}
