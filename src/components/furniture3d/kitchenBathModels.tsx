import { Edges } from '@react-three/drei';
import { renderModelBox, type FurnitureModelContext } from './modelPrimitives';

export function renderKitchenBathModel(ctx: FurnitureModelContext) {
  const { item, mainMaterial, isRealistic, onPointerDown } = ctx;
  const edges = !isRealistic;
  const w = item.width;
  const d = item.depth;
  const h = item.height;

  const chromeMat = <meshStandardMaterial color="#d8dde4" metalness={0.92} roughness={0.16} envMapIntensity={1.5} />;
  const darkMetalMat = <meshStandardMaterial color="#272b30" metalness={0.75} roughness={0.35} />;
  const counterStoneMat = <meshStandardMaterial color="#ece8e0" roughness={0.28} metalness={0.04} />;
  const ceramicMat = <meshStandardMaterial color="#f8fafc" roughness={0.18} metalness={0.04} />;
  const glassMat = (
    <meshPhysicalMaterial
      color="#d6eefc"
      transparent
      opacity={0.32}
      roughness={0.06}
      metalness={0.05}
      clearcoat={0.9}
    />
  );

  switch (item.type) {
    case 'kitchen-counter': {
      const plinthH = 10;
      const topT = 4;
      const bodyH = Math.max(20, h - plinthH - topT);
      const doors = Math.max(1, Math.round(w / 55));
      const doorW = (w - 6) / doors;
      return (
        <group>
          {renderModelBox('plinth', [0, plinthH / 2, -2], [w - 4, plinthH, d - 6], darkMetalMat, edges, onPointerDown)}
          {renderModelBox('body', [0, plinthH + bodyH / 2, 0], [w, bodyH, d - 2], mainMaterial, edges, onPointerDown)}
          {renderModelBox('countertop', [0, h - topT / 2, 1], [w + 2, topT, d + 2], counterStoneMat, edges, onPointerDown)}
          {Array.from({ length: doors }).map((_, i) => {
            const dx = -w / 2 + 3 + doorW * (i + 0.5);
            return (
              <group key={i}>
                {renderModelBox(`door-${i}`, [dx, plinthH + bodyH / 2, d / 2], [doorW - 2, bodyH - 4, 2], mainMaterial, edges, onPointerDown)}
                {renderModelBox(`handle-${i}`, [dx + (i % 2 === 0 ? doorW * 0.3 : -doorW * 0.3), plinthH + bodyH * 0.72, d / 2 + 1.5], [2, 12, 1.5], chromeMat, false, onPointerDown)}
              </group>
            );
          })}
        </group>
      );
    }

    case 'kitchen-sink': {
      const plinthH = 10;
      const topT = 4;
      const bodyH = Math.max(20, h - plinthH - topT);
      const basinW = Math.min(w * 0.58, 56);
      const basinD = Math.min(d * 0.68, 42);
      return (
        <group>
          {renderModelBox('plinth', [0, plinthH / 2, -2], [w - 4, plinthH, d - 6], darkMetalMat, edges, onPointerDown)}
          {renderModelBox('body', [0, plinthH + bodyH / 2, 0], [w, bodyH, d - 2], mainMaterial, edges, onPointerDown)}
          {renderModelBox('countertop', [0, h - topT / 2, 1], [w + 2, topT, d + 2], counterStoneMat, edges, onPointerDown)}
          {/* Basin rim & inner dark bowl */}
          {renderModelBox('sink-rim', [0, h + 0.4, 1], [basinW + 4, 1.2, basinD + 4], chromeMat, edges, onPointerDown)}
          {renderModelBox('sink-bowl', [0, h + 0.6, 1], [basinW, 1.4, basinD], darkMetalMat, false, onPointerDown)}
          {/* Gooseneck faucet */}
          <mesh position={[0, h + 11, -basinD / 2 - 3]} onPointerDown={onPointerDown} castShadow>
            <cylinderGeometry args={[1.4, 1.8, 22, 12]} />
            {chromeMat}
          </mesh>
          <mesh position={[0, h + 21, -basinD / 2 + 3]} rotation={[Math.PI / 2, 0, 0]} onPointerDown={onPointerDown} castShadow>
            <cylinderGeometry args={[1.2, 1.2, 12, 10]} />
            {chromeMat}
          </mesh>
        </group>
      );
    }

    case 'stove': {
      const topT = 3;
      const burnerY = h + 0.8;
      const glassOvenMat = <meshStandardMaterial color="#15181c" roughness={0.15} metalness={0.3} />;
      const burnerOffsets: Array<[number, number]> = [
        [-w * 0.24, -d * 0.2],
        [w * 0.24, -d * 0.2],
        [-w * 0.24, d * 0.2],
        [w * 0.24, d * 0.2],
      ];
      return (
        <group>
          {renderModelBox('stove-body', [0, (h - topT) / 2, 0], [w, h - topT, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('cooktop', [0, h - topT / 2, 0], [w, topT, d], darkMetalMat, edges, onPointerDown)}
          {burnerOffsets.map(([bx, bz], i) => (
            <mesh key={i} position={[bx, burnerY, bz]} onPointerDown={onPointerDown} castShadow>
              <cylinderGeometry args={[w * 0.14, w * 0.16, 1.6, 18]} />
              {darkMetalMat}
            </mesh>
          ))}
          {renderModelBox('oven-glass', [0, h * 0.44, d / 2 + 0.6], [w * 0.78, h * 0.42, 1.4], glassOvenMat, false, onPointerDown)}
          {renderModelBox('oven-handle', [0, h * 0.7, d / 2 + 2.4], [w * 0.72, 2.2, 2], chromeMat, false, onPointerDown)}
          {[-0.32, -0.11, 0.11, 0.32].map((kx, i) => (
            <mesh key={i} position={[kx * w, h * 0.86, d / 2 + 1.2]} rotation={[Math.PI / 2, 0, 0]} onPointerDown={onPointerDown}>
              <cylinderGeometry args={[1.6, 1.6, 2, 10]} />
              {chromeMat}
            </mesh>
          ))}
        </group>
      );
    }

    case 'fridge': {
      const upperH = h * 0.64;
      const lowerH = h - upperH - 4;
      return (
        <group>
          {renderModelBox('fridge-core', [0, h / 2, 0], [w, h, d - 3], mainMaterial, edges, onPointerDown)}
          {renderModelBox('door-l', [-w * 0.25, lowerH + 3 + upperH / 2, d / 2 - 0.5], [w * 0.49, upperH, 3], mainMaterial, edges, onPointerDown)}
          {renderModelBox('door-r', [w * 0.25, lowerH + 3 + upperH / 2, d / 2 - 0.5], [w * 0.49, upperH, 3], mainMaterial, edges, onPointerDown)}
          {renderModelBox('freezer', [0, lowerH / 2 + 1, d / 2 - 0.5], [w * 0.98, lowerH, 3], mainMaterial, edges, onPointerDown)}
          {renderModelBox('handle-l', [-4, lowerH + upperH * 0.46, d / 2 + 2.4], [1.8, upperH * 0.48, 2.2], chromeMat, false, onPointerDown)}
          {renderModelBox('handle-r', [4, lowerH + upperH * 0.46, d / 2 + 2.4], [1.8, upperH * 0.48, 2.2], chromeMat, false, onPointerDown)}
          {renderModelBox('handle-b', [0, lowerH - 5, d / 2 + 2.4], [w * 0.55, 1.8, 2.2], chromeMat, false, onPointerDown)}
        </group>
      );
    }

    case 'dishwasher': {
      return (
        <group>
          {renderModelBox('dw-body', [0, h / 2, 0], [w, h, d - 2], mainMaterial, edges, onPointerDown)}
          {renderModelBox('dw-panel', [0, h * 0.45, d / 2], [w - 3, h * 0.78, 2], mainMaterial, edges, onPointerDown)}
          {renderModelBox('dw-fascia', [0, h * 0.92, d / 2 + 0.3], [w - 2, h * 0.12, 2.2], darkMetalMat, false, onPointerDown)}
          {renderModelBox('dw-handle', [0, h * 0.81, d / 2 + 1.8], [w * 0.65, 2.4, 2], chromeMat, false, onPointerDown)}
        </group>
      );
    }

    case 'kitchen-island': {
      const plinthH = 10;
      const topT = 5;
      const baseH = h - plinthH - topT;
      const baseD = d * 0.68;
      return (
        <group>
          {renderModelBox('plinth', [0, plinthH / 2, -d * 0.14], [w - 10, plinthH, baseD - 6], darkMetalMat, edges, onPointerDown)}
          {renderModelBox('island-base', [0, plinthH + baseH / 2, -d * 0.14], [w - 6, baseH, baseD], mainMaterial, edges, onPointerDown)}
          {renderModelBox('island-top', [0, h - topT / 2, 0], [w, topT, d], counterStoneMat, edges, onPointerDown)}
          {renderModelBox('side-waterfall-l', [-w / 2 + 2.5, h / 2, 0], [5, h, d], counterStoneMat, edges, onPointerDown)}
          {renderModelBox('side-waterfall-r', [w / 2 - 2.5, h / 2, 0], [5, h, d], counterStoneMat, edges, onPointerDown)}
        </group>
      );
    }

    case 'coffee-station': {
      const legH = 14;
      const cabH = h - legH - 4;
      return (
        <group>
          {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sz], i) =>
            renderModelBox(`leg-${i}`, [sx * (w / 2 - 4), legH / 2, sz * (d / 2 - 4)], [4, legH, 4], darkMetalMat, edges, onPointerDown)
          )}
          {renderModelBox('body', [0, legH + cabH / 2, 0], [w, cabH, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('top', [0, h - 2, 0], [w + 2, 4, d + 2], counterStoneMat, edges, onPointerDown)}
          {/* Espresso machine silhouette */}
          {renderModelBox('espresso-base', [-w * 0.18, h + 15, -2], [24, 30, 26], darkMetalMat, edges, onPointerDown)}
          {renderModelBox('espresso-chrome', [-w * 0.18, h + 21, 12], [18, 8, 4], chromeMat, false, onPointerDown)}
          {renderModelBox('cups', [w * 0.22, h + 4, 4], [12, 8, 12], ceramicMat, false, onPointerDown)}
        </group>
      );
    }

    case 'wine-rack': {
      const lowerH = h * 0.42;
      const upperH = h - lowerH;
      const bottleMat = <meshStandardMaterial color="#1f4d2e" roughness={0.22} metalness={0.1} />;
      return (
        <group>
          {renderModelBox('rack-base', [0, lowerH / 2, 0], [w, lowerH, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('rack-left', [-w / 2 + 2.5, lowerH + upperH / 2, 0], [5, upperH, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('rack-right', [w / 2 - 2.5, lowerH + upperH / 2, 0], [5, upperH, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('rack-top', [0, h - 2.5, 0], [w, 5, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('rack-back', [0, lowerH + upperH / 2, -d / 2 + 1.5], [w - 4, upperH, 3], mainMaterial, edges, onPointerDown)}
          {[0.25, 0.5, 0.75].map((ratio, rIdx) => {
            const sy = lowerH + upperH * ratio;
            return (
              <group key={rIdx}>
                {renderModelBox(`shelf-${rIdx}`, [0, sy, 0], [w - 8, 2.5, d - 4], mainMaterial, edges, onPointerDown)}
                {[-0.28, 0, 0.28].map((bx, bIdx) => (
                  <mesh key={bIdx} position={[bx * w, sy + 5.5, 2]} rotation={[Math.PI / 2, 0, 0]} onPointerDown={onPointerDown}>
                    <cylinderGeometry args={[3.6, 3.6, Math.max(14, d - 10), 12]} />
                    {bottleMat}
                  </mesh>
                ))}
              </group>
            );
          })}
        </group>
      );
    }

    case 'bathtub': {
      const rimH = 5;
      const wallT = 9;
      return (
        <group>
          {renderModelBox('tub-bottom', [0, h * 0.16, 0], [w - 4, h * 0.32, d - 4], mainMaterial, edges, onPointerDown)}
          {renderModelBox('tub-front', [0, h / 2, d / 2 - wallT / 2], [w, h, wallT], mainMaterial, edges, onPointerDown)}
          {renderModelBox('tub-back', [0, h / 2, -d / 2 + wallT / 2], [w, h, wallT], mainMaterial, edges, onPointerDown)}
          {renderModelBox('tub-left', [-w / 2 + wallT / 2, h / 2, 0], [wallT, h, d - wallT * 2], mainMaterial, edges, onPointerDown)}
          {renderModelBox('tub-right', [w / 2 - wallT / 2, h / 2, 0], [wallT, h, d - wallT * 2], mainMaterial, edges, onPointerDown)}
          {renderModelBox('tub-water', [0, h * 0.36, 0], [w - wallT * 2.1, 2, d - wallT * 2.1], <meshStandardMaterial color="#b9e6fa" roughness={0.1} transparent opacity={0.65} />, false, onPointerDown)}
          <mesh position={[-w / 2 + wallT + 4, h + rimH, 0]} onPointerDown={onPointerDown} castShadow>
            <cylinderGeometry args={[2.2, 2.6, 12, 12]} />
            {chromeMat}
          </mesh>
          <mesh position={[-w / 2 + wallT + 9, h + rimH + 5, 0]} rotation={[0, 0, Math.PI / 2]} onPointerDown={onPointerDown}>
            <cylinderGeometry args={[1.4, 1.4, 12, 10]} />
            {chromeMat}
          </mesh>
        </group>
      );
    }

    case 'shower-cabin': {
      const trayH = 8;
      const frameT = 3;
      return (
        <group>
          {renderModelBox('tray', [0, trayH / 2, 0], [w, trayH, d], ceramicMat, edges, onPointerDown)}
          {renderModelBox('post-corner', [w / 2 - frameT / 2, h / 2, d / 2 - frameT / 2], [frameT, h, frameT], darkMetalMat, edges, onPointerDown)}
          {renderModelBox('post-l', [-w / 2 + frameT / 2, h / 2, d / 2 - frameT / 2], [frameT, h, frameT], darkMetalMat, edges, onPointerDown)}
          {renderModelBox('post-r', [w / 2 - frameT / 2, h / 2, -d / 2 + frameT / 2], [frameT, h, frameT], darkMetalMat, edges, onPointerDown)}
          <mesh position={[0, trayH + (h - trayH) / 2, d / 2 - 1.5]} onPointerDown={onPointerDown}>
            <boxGeometry args={[w - 4, h - trayH - 2, 1.8]} />
            {glassMat}
          </mesh>
          <mesh position={[w / 2 - 1.5, trayH + (h - trayH) / 2, 0]} onPointerDown={onPointerDown}>
            <boxGeometry args={[1.8, h - trayH - 2, d - 4]} />
            {glassMat}
          </mesh>
          {/* Rainfall showerhead */}
          <mesh position={[-w * 0.15, h - 10, -d * 0.28]} onPointerDown={onPointerDown}>
            <cylinderGeometry args={[11, 12, 2.5, 24]} />
            {chromeMat}
          </mesh>
          <mesh position={[-w * 0.15, h - 6, -d / 2 + 12]} rotation={[Math.PI / 2, 0, 0]} onPointerDown={onPointerDown}>
            <cylinderGeometry args={[1.4, 1.4, 24, 10]} />
            {chromeMat}
          </mesh>
        </group>
      );
    }

    case 'bathroom-vanity': {
      const cabH = Math.min(78, h * 0.86);
      const legH = 12;
      const bodyH = cabH - legH - 4;
      return (
        <group>
          {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sz], i) =>
            renderModelBox(`leg-${i}`, [sx * (w / 2 - 4), legH / 2, sz * (d / 2 - 4)], [4, legH, 4], darkMetalMat, edges, onPointerDown)
          )}
          {renderModelBox('vanity-body', [0, legH + bodyH / 2, 0], [w, bodyH, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('vanity-top', [0, cabH - 2, 0], [w + 2, 4, d + 2], counterStoneMat, edges, onPointerDown)}
          {/* Vessel sink */}
          <mesh position={[0, cabH + 5.5, 2]} onPointerDown={onPointerDown} castShadow receiveShadow>
            <cylinderGeometry args={[Math.min(w, d) * 0.34, Math.min(w, d) * 0.26, 11, isRealistic ? 28 : 16]} />
            {ceramicMat}
          </mesh>
          {!isRealistic && (
            <Edges position={[0, cabH + 5.5, 2]}>
              <cylinderGeometry args={[Math.min(w, d) * 0.34, Math.min(w, d) * 0.26, 11, 16]} />
            </Edges>
          )}
          <mesh position={[0, cabH + 9, -d * 0.3]} onPointerDown={onPointerDown}>
            <cylinderGeometry args={[1.4, 1.8, 18, 10]} />
            {chromeMat}
          </mesh>
        </group>
      );
    }

    case 'toilet': {
      const tankH = h * 0.56;
      const bowlH = h * 0.52;
      const segs = isRealistic ? 24 : 14;
      return (
        <group>
          {renderModelBox('cistern', [0, bowlH * 0.55 + tankH / 2, -d * 0.3], [w * 0.88, tankH, d * 0.32], ceramicMat, edges, onPointerDown)}
          <mesh position={[0, h * 0.55 + tankH * 0.52 + 1, -d * 0.3]} onPointerDown={onPointerDown}>
            <cylinderGeometry args={[2.2, 2.2, 2, 12]} />
            {chromeMat}
          </mesh>
          <mesh position={[0, bowlH / 2, d * 0.14]} onPointerDown={onPointerDown} castShadow receiveShadow>
            <cylinderGeometry args={[w * 0.45, w * 0.3, bowlH, segs]} />
            {ceramicMat}
          </mesh>
          {!isRealistic && (
            <Edges position={[0, bowlH / 2, d * 0.14]}>
              <cylinderGeometry args={[w * 0.45, w * 0.3, bowlH, segs]} />
            </Edges>
          )}
        </group>
      );
    }

    case 'washing-machine': {
      const drumR = Math.min(w, h) * 0.3;
      const drumRimMat = <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.25} />;
      return (
        <group>
          {renderModelBox('washer-body', [0, h / 2, 0], [w, h, d], mainMaterial, edges, onPointerDown)}
          <mesh position={[0, h * 0.44, d / 2 + 1.2]} rotation={[Math.PI / 2, 0, 0]} onPointerDown={onPointerDown} castShadow>
            <cylinderGeometry args={[drumR, drumR, 3, isRealistic ? 28 : 16]} />
            {drumRimMat}
          </mesh>
          <mesh position={[0, h * 0.44, d / 2 + 2.2]} rotation={[Math.PI / 2, 0, 0]} onPointerDown={onPointerDown}>
            <cylinderGeometry args={[drumR * 0.72, drumR * 0.72, 2, isRealistic ? 24 : 14]} />
            {glassMat}
          </mesh>
          {renderModelBox('drawer', [-w * 0.25, h * 0.88, d / 2 + 0.8], [w * 0.36, 7, 1.5], ceramicMat, edges, onPointerDown)}
          <mesh position={[w * 0.15, h * 0.88, d / 2 + 1.5]} rotation={[Math.PI / 2, 0, 0]} onPointerDown={onPointerDown}>
            <cylinderGeometry args={[3.4, 3.4, 2, 16]} />
            {chromeMat}
          </mesh>
        </group>
      );
    }

    case 'towel-warmer': {
      const railR = 1.6;
      const barCount = 7;
      return (
        <group>
          {([-1, 1] as const).map((sx, i) => (
            <mesh key={i} position={[sx * (w / 2 - 2), h / 2, 0]} onPointerDown={onPointerDown} castShadow>
              <cylinderGeometry args={[railR, railR, h, 12]} />
              {chromeMat}
            </mesh>
          ))}
          {Array.from({ length: barCount }).map((_, i) => {
            const y = 14 + (i * (h - 24)) / (barCount - 1);
            return (
              <mesh key={i} position={[0, y, 0]} rotation={[0, 0, Math.PI / 2]} onPointerDown={onPointerDown} castShadow>
                <cylinderGeometry args={[1.1, 1.1, w - 4, 10]} />
                {chromeMat}
              </mesh>
            );
          })}
        </group>
      );
    }

    default:
      return null;
  }
}
