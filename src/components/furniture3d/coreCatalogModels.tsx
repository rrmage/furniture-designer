import { Edges } from '@react-three/drei';
import { renderModelBox, type FurnitureModelContext } from './modelPrimitives';

export function renderExpandedFurnitureModel(ctx: FurnitureModelContext) {
  const { item, mainMaterial, isRealistic, onPointerDown } = ctx;
  const edges = !isRealistic;
  const w = item.width;
  const d = item.depth;
  const h = item.height;

  const darkMetalMat = <meshStandardMaterial color="#272b30" metalness={0.78} roughness={0.32} />;
  const chromeMat = <meshStandardMaterial color="#d4d8df" metalness={0.9} roughness={0.18} envMapIntensity={1.4} />;
  const woodLegMat = <meshStandardMaterial color="#5c422c" roughness={0.65} />;
  const pillowMat = <meshStandardMaterial color="#f8f6f2" roughness={0.9} />;
  const mirrorMat = <meshPhysicalMaterial color="#dbeafe" metalness={0.92} roughness={0.06} clearcoat={1} />;
  const glassDoorMat = <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.28} roughness={0.08} clearcoat={0.85} />;

  switch (item.type) {
    case 'sofa-loveseat': {
      const seatH = h * 0.42;
      const backH = h - seatH;
      const backT = 11;
      const armW = 10;
      const armH = Math.max(18, h * 0.3);
      return (
        <group>
          {renderModelBox('seat', [0, seatH / 2, 2], [w - armW * 1.4, seatH, d - 4], mainMaterial, edges, onPointerDown)}
          {renderModelBox('back', [0, seatH + backH / 2, -d / 2 + backT / 2], [w, backH, backT], mainMaterial, edges, onPointerDown)}
          {([-1, 1] as const).map((sx, i) =>
            renderModelBox(`arm-${i}`, [sx * (w / 2 - armW / 2), seatH + armH / 2, 0], [armW, armH, d], mainMaterial, edges, onPointerDown)
          )}
        </group>
      );
    }

    case 'chaise-lounge': {
      const seatH = h * 0.42;
      const backH = h - seatH;
      const legH = 12;
      return (
        <group>
          {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sz], i) =>
            renderModelBox(`leg-${i}`, [sx * (w / 2 - 5), legH / 2, sz * (d / 2 - 6)], [4, legH, 4], woodLegMat, edges, onPointerDown)
          )}
          {renderModelBox('base', [0, legH + (seatH - legH) / 2, 0], [w, seatH - legH, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('back', [0, seatH + backH / 2, -d / 2 + 11], [w, backH, 22], mainMaterial, edges, onPointerDown)}
          <mesh position={[0, seatH + 5, -d / 2 + 24]} rotation={[0, 0, Math.PI / 2]} onPointerDown={onPointerDown} castShadow>
            <cylinderGeometry args={[6, 6, w * 0.78, 16]} />
            {pillowMat}
          </mesh>
        </group>
      );
    }

    case 'lounge-chair': {
      const legH = 16;
      const seatY = legH + 7;
      return (
        <group>
          {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sz], i) =>
            renderModelBox(`leg-${i}`, [sx * (w / 2 - 6), legH / 2, sz * (d / 2 - 6)], [4.5, legH, 4.5], woodLegMat, edges, onPointerDown)
          )}
          <group position={[0, seatY, 2]} rotation={[-0.12, 0, 0]}>
            {renderModelBox('seat', [0, 0, 0], [w - 10, 12, d - 12], mainMaterial, edges, onPointerDown)}
          </group>
          <group position={[0, seatY + h * 0.34, -d / 2 + 14]} rotation={[-0.26, 0, 0]}>
            {renderModelBox('back', [0, 0, 0], [w - 10, h * 0.56, 11], mainMaterial, edges, onPointerDown)}
          </group>
          {([-1, 1] as const).map((sx, i) =>
            renderModelBox(`arm-${i}`, [sx * (w / 2 - 3), seatY + 12, 0], [5, 6, d * 0.78], woodLegMat, edges, onPointerDown)
          )}
        </group>
      );
    }

    case 'office-chair': {
      const stemH = 22;
      const seatY = stemH + 14;
      const backH = h - seatY - 12;
      return (
        <group>
          <mesh position={[0, 7 + stemH / 2, 0]} onPointerDown={onPointerDown} castShadow>
            <cylinderGeometry args={[2.5, 2.8, stemH, 12]} />
            {chromeMat}
          </mesh>
          {Array.from({ length: 5 }).map((_, i) => {
            const ang = (i * Math.PI * 2) / 5;
            return (
              <mesh
                key={i}
                position={[Math.cos(ang) * 14, 5, Math.sin(ang) * 14]}
                rotation={[0, -ang, Math.PI / 2 - 0.1]}
                onPointerDown={onPointerDown}
                castShadow
              >
                <boxGeometry args={[3, 28, 3.5]} />
                {darkMetalMat}
              </mesh>
            );
          })}
          {renderModelBox('seat', [0, seatY, 0], [w * 0.84, 9, d * 0.82], mainMaterial, edges, onPointerDown)}
          {renderModelBox('back', [0, seatY + 10 + backH / 2, -d * 0.36], [w * 0.74, backH, 7], mainMaterial, edges, onPointerDown)}
          {([-1, 1] as const).map((sx, i) =>
            renderModelBox(`arm-${i}`, [sx * (w * 0.44), seatY + 14, -2], [4.5, 4, d * 0.45], darkMetalMat, edges, onPointerDown)
          )}
        </group>
      );
    }

    case 'bar-stool': {
      const seatH = h * 0.76;
      const backH = h - seatH;
      const r = Math.min(w, d) * 0.45;
      return (
        <group>
          <mesh position={[0, seatH, 0]} onPointerDown={onPointerDown} castShadow receiveShadow>
            <cylinderGeometry args={[r, r * 0.92, 7, isRealistic ? 28 : 16]} />
            {mainMaterial}
          </mesh>
          {!isRealistic && (
            <Edges position={[0, seatH, 0]}>
              <cylinderGeometry args={[r, r * 0.92, 7, 16]} />
            </Edges>
          )}
          {renderModelBox('back', [0, seatH + backH / 2 + 2, -r * 0.72], [w * 0.75, backH, 5], mainMaterial, edges, onPointerDown)}
          {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sz], i) => (
            <mesh key={i} position={[sx * (r * 0.56), seatH / 2, sz * (r * 0.56)]} onPointerDown={onPointerDown} castShadow>
              <cylinderGeometry args={[1.6, 1.4, seatH, 8]} />
              {darkMetalMat}
            </mesh>
          ))}
          <mesh position={[0, seatH * 0.35, 0]} rotation={[Math.PI / 2, 0, 0]} onPointerDown={onPointerDown}>
            <torusGeometry args={[r * 0.72, 1.2, 8, 24]} />
            {chromeMat}
          </mesh>
        </group>
      );
    }

    case 'ottoman': {
      const legH = 10;
      const padH = Math.max(12, h - legH);
      return (
        <group>
          {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sz], i) =>
            renderModelBox(`leg-${i}`, [sx * (w / 2 - 6), legH / 2, sz * (d / 2 - 6)], [4, legH, 4], woodLegMat, edges, onPointerDown)
          )}
          {renderModelBox('ottoman-cushion', [0, legH + padH / 2, 0], [w, padH, d], mainMaterial, edges, onPointerDown)}
        </group>
      );
    }

    case 'oval-table': {
      const topT = 6;
      const legH = h - topT;
      const segs = isRealistic ? 40 : 20;
      return (
        <group>
          <mesh position={[0, h - topT / 2, 0]} scale={[w / d, 1, 1]} onPointerDown={onPointerDown} castShadow receiveShadow>
            <cylinderGeometry args={[d / 2, d / 2, topT, segs]} />
            {mainMaterial}
          </mesh>
          {!isRealistic && (
            <Edges position={[0, h - topT / 2, 0]} scale={[w / d, 1, 1]}>
              <cylinderGeometry args={[d / 2, d / 2, topT, segs]} />
            </Edges>
          )}
          {([-1, 1] as const).map((sx, i) => (
            <mesh key={i} position={[sx * (w * 0.27), legH / 2, 0]} onPointerDown={onPointerDown} castShadow>
              <cylinderGeometry args={[6, 9, legH, 16]} />
              {woodLegMat}
            </mesh>
          ))}
        </group>
      );
    }

    case 'nesting-tables': {
      const rLarge = Math.min(w, d) * 0.4;
      const rSmall = rLarge * 0.7;
      const segs = isRealistic ? 32 : 16;
      return (
        <group>
          <mesh position={[-w * 0.14, h - 2, -d * 0.08]} onPointerDown={onPointerDown} castShadow receiveShadow>
            <cylinderGeometry args={[rLarge, rLarge, 4, segs]} />
            {mainMaterial}
          </mesh>
          <mesh position={[-w * 0.14, (h - 2) / 2, -d * 0.08]} onPointerDown={onPointerDown} castShadow>
            <cylinderGeometry args={[2, 2, h - 2, 10]} />
            {darkMetalMat}
          </mesh>
          <mesh position={[w * 0.2, h * 0.78, d * 0.18]} onPointerDown={onPointerDown} castShadow receiveShadow>
            <cylinderGeometry args={[rSmall, rSmall, 3.5, segs]} />
            {mainMaterial}
          </mesh>
          <mesh position={[w * 0.2, (h * 0.78) / 2, d * 0.18]} onPointerDown={onPointerDown} castShadow>
            <cylinderGeometry args={[1.8, 1.8, h * 0.78, 10]} />
            {darkMetalMat}
          </mesh>
        </group>
      );
    }

    case 'corner-desk': {
      const topT = 5;
      const legH = h - topT;
      const wingD = Math.min(68, d * 0.46);
      const returnW = Math.min(65, w * 0.42);
      return (
        <group>
          {renderModelBox('main-top', [0, h - topT / 2, -d / 2 + wingD / 2], [w, topT, wingD], mainMaterial, edges, onPointerDown)}
          {renderModelBox('side-top', [-w / 2 + returnW / 2, h - topT / 2, wingD / 2], [returnW, topT, d - wingD], mainMaterial, edges, onPointerDown)}
          {renderModelBox('leg-back-r', [w / 2 - 4, legH / 2, -d / 2 + wingD / 2], [4, legH, wingD - 6], darkMetalMat, edges, onPointerDown)}
          {renderModelBox('leg-back-l', [-w / 2 + 4, legH / 2, -d / 2 + 4], [4, legH, 4], darkMetalMat, edges, onPointerDown)}
          {renderModelBox('pedestal', [-w / 2 + returnW / 2, legH / 2, d / 2 - 18], [returnW - 8, legH, 34], mainMaterial, edges, onPointerDown)}
        </group>
      );
    }

    case 'bar-table': {
      const topT = 5;
      const legH = h - topT;
      return (
        <group>
          {renderModelBox('bar-top', [0, h - topT / 2, 0], [w, topT, d], mainMaterial, edges, onPointerDown)}
          {([-1, 1] as const).map((sx, i) =>
            renderModelBox(`bar-leg-${i}`, [sx * (w * 0.36), legH / 2, 0], [5, legH, d * 0.72], darkMetalMat, edges, onPointerDown)
          )}
          {renderModelBox('footrest', [0, 22, 0], [w * 0.72, 3, 3], chromeMat, false, onPointerDown)}
        </group>
      );
    }

    case 'vanity-table': {
      const deskH = 76;
      const legH = 58;
      const mirrorR = Math.min(w * 0.3, (h - deskH) * 0.46);
      return (
        <group>
          {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sz], i) =>
            renderModelBox(`leg-${i}`, [sx * (w / 2 - 4), legH / 2, sz * (d / 2 - 4)], [4, legH, 4], woodLegMat, edges, onPointerDown)
          )}
          {renderModelBox('apron', [0, legH + (deskH - legH) / 2, 0], [w, deskH - legH, d], mainMaterial, edges, onPointerDown)}
          <mesh position={[0, deskH + mirrorR + 4, -d * 0.28]} rotation={[Math.PI / 2, 0, 0]} onPointerDown={onPointerDown} castShadow>
            <cylinderGeometry args={[mirrorR, mirrorR, 3, 28]} />
            {mirrorMat}
          </mesh>
        </group>
      );
    }

    case 'shelving-unit': {
      const boardT = 3;
      const cols = 4;
      const rows = 4;
      return (
        <group>
          {renderModelBox('top', [0, h - boardT / 2, 0], [w, boardT, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('bot', [0, boardT / 2, 0], [w, boardT, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('left', [-w / 2 + boardT / 2, h / 2, 0], [boardT, h, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('right', [w / 2 - boardT / 2, h / 2, 0], [boardT, h, d], mainMaterial, edges, onPointerDown)}
          {Array.from({ length: cols - 1 }).map((_, i) => (
            <group key={`v-${i}`}>
              {renderModelBox(`v-${i}`, [-w / 2 + ((i + 1) * w) / cols, h / 2, 0], [2.2, h - boardT * 2, d - 1], mainMaterial, edges, onPointerDown)}
            </group>
          ))}
          {Array.from({ length: rows - 1 }).map((_, i) => (
            <group key={`h-${i}`}>
              {renderModelBox(`h-${i}`, [0, ((i + 1) * h) / rows, 0], [w - boardT * 2, 2.2, d - 1], mainMaterial, edges, onPointerDown)}
            </group>
          ))}
        </group>
      );
    }

    case 'sliding-wardrobe': {
      return (
        <group>
          {renderModelBox('body', [0, h / 2, -2], [w, h, d - 4], mainMaterial, edges, onPointerDown)}
          {renderModelBox('door-l', [-w * 0.24, h / 2, d / 2 - 2], [w * 0.5, h * 0.96, 2.5], mainMaterial, edges, onPointerDown)}
          {renderModelBox('door-r', [w * 0.24, h / 2, d / 2], [w * 0.5, h * 0.96, 2.5], mainMaterial, edges, onPointerDown)}
          {renderModelBox('mirror-strip', [-w * 0.24, h * 0.5, d / 2 - 0.5], [w * 0.22, h * 0.78, 1], mirrorMat, false, onPointerDown)}
          {renderModelBox('handle-l', [-w * 0.46, h / 2, d / 2 + 1], [1.6, h * 0.86, 1.5], chromeMat, false, onPointerDown)}
          {renderModelBox('handle-r', [w * 0.46, h / 2, d / 2 + 2.2], [1.6, h * 0.86, 1.5], chromeMat, false, onPointerDown)}
        </group>
      );
    }

    case 'display-cabinet': {
      const legH = 14;
      const bodyH = h - legH;
      return (
        <group>
          {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sz], i) =>
            renderModelBox(`leg-${i}`, [sx * (w / 2 - 4), legH / 2, sz * (d / 2 - 4)], [4, legH, 4], mainMaterial, edges, onPointerDown)
          )}
          {renderModelBox('back', [0, legH + bodyH / 2, -d / 2 + 1.5], [w, bodyH, 3], mainMaterial, edges, onPointerDown)}
          {renderModelBox('top', [0, h - 2, 0], [w, 4, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('bot', [0, legH + 2, 0], [w, 4, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('left', [-w / 2 + 2, legH + bodyH / 2, 0], [4, bodyH, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('right', [w / 2 - 2, legH + bodyH / 2, 0], [4, bodyH, d], mainMaterial, edges, onPointerDown)}
          {[0.25, 0.5, 0.75].map((r, i) => (
            <mesh key={i} position={[0, legH + bodyH * r, 0]} onPointerDown={onPointerDown}>
              <boxGeometry args={[w - 8, 1.8, d - 5]} />
              {glassDoorMat}
            </mesh>
          ))}
          <mesh position={[0, legH + bodyH / 2, d / 2 - 1]} onPointerDown={onPointerDown}>
            <boxGeometry args={[w - 6, bodyH - 6, 1.5]} />
            {glassDoorMat}
          </mesh>
        </group>
      );
    }

    case 'shoe-rack': {
      const compartments = 3;
      const compH = (h - 10) / compartments;
      return (
        <group>
          {renderModelBox('rack-body', [0, h / 2, 0], [w, h, d], mainMaterial, edges, onPointerDown)}
          {Array.from({ length: compartments }).map((_, i) => {
            const cy = 5 + compH * (i + 0.5);
            return (
              <group key={i}>
                {renderModelBox(`tilt-${i}`, [0, cy, d / 2 + 1], [w - 8, compH - 4, 2], mainMaterial, edges, onPointerDown)}
                {renderModelBox(`pull-${i}`, [0, cy + compH * 0.28, d / 2 + 2.4], [w * 0.35, 2, 1.5], chromeMat, false, onPointerDown)}
              </group>
            );
          })}
        </group>
      );
    }

    case 'coat-rack': {
      const r = Math.min(w, d) * 0.42;
      return (
        <group>
          <mesh position={[0, 2.5, 0]} onPointerDown={onPointerDown} castShadow receiveShadow>
            <cylinderGeometry args={[r, r * 1.05, 5, 24]} />
            {mainMaterial}
          </mesh>
          <mesh position={[0, h / 2, 0]} onPointerDown={onPointerDown} castShadow>
            <cylinderGeometry args={[1.8, 2.4, h, 14]} />
            {mainMaterial}
          </mesh>
          {[0, 1, 2, 3].map((i) => {
            const ang = (i * Math.PI) / 2 + 0.4;
            return (
              <mesh
                key={i}
                position={[Math.cos(ang) * 9, h - 18 - (i % 2) * 14, Math.sin(ang) * 9]}
                rotation={[0, -ang, -0.7]}
                onPointerDown={onPointerDown}
                castShadow
              >
                <cylinderGeometry args={[1.1, 1.4, 22, 8]} />
                {woodLegMat}
              </mesh>
            );
          })}
        </group>
      );
    }

    case 'canopy-bed': {
      const frameH = 14;
      const mattressH = 24;
      const postW = 6;
      const headboardH = 75;
      return (
        <group>
          {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sz], i) =>
            renderModelBox(`post-${i}`, [sx * (w / 2 - postW / 2), h / 2, sz * (d / 2 - postW / 2)], [postW, h, postW], mainMaterial, edges, onPointerDown)
          )}
          {renderModelBox('top-l', [-w / 2 + postW / 2, h - 2.5, 0], [postW, 5, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('top-r', [w / 2 - postW / 2, h - 2.5, 0], [postW, 5, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('top-f', [0, h - 2.5, d / 2 - postW / 2], [w, 5, postW], mainMaterial, edges, onPointerDown)}
          {renderModelBox('top-b', [0, h - 2.5, -d / 2 + postW / 2], [w, 5, postW], mainMaterial, edges, onPointerDown)}
          {renderModelBox('base', [0, frameH / 2 + 6, 0], [w - 4, frameH, d - 4], mainMaterial, edges, onPointerDown)}
          {renderModelBox('mattress', [0, 6 + frameH + mattressH / 2, 0], [w - 10, mattressH, d - 10], pillowMat, edges, onPointerDown)}
          {renderModelBox('headboard', [0, 6 + frameH + headboardH / 2, -d / 2 + 5], [w - 8, headboardH, 6], mainMaterial, edges, onPointerDown)}
        </group>
      );
    }

    case 'daybed': {
      const seatH = 38;
      const backH = h - seatH;
      return (
        <group>
          {renderModelBox('mattress', [0, seatH / 2, 4], [w - 10, seatH, d - 8], mainMaterial, edges, onPointerDown)}
          {renderModelBox('back-rail', [0, h / 2, -d / 2 + 4], [w, h, 8], mainMaterial, edges, onPointerDown)}
          {([-1, 1] as const).map((sx, i) =>
            renderModelBox(`side-${i}`, [sx * (w / 2 - 4), (seatH + backH * 0.7) / 2, 0], [8, seatH + backH * 0.7, d], mainMaterial, edges, onPointerDown)
          )}
          {renderModelBox('bolster-1', [-w * 0.25, seatH + 7, -d * 0.26], [w * 0.38, 12, 18], pillowMat, edges, onPointerDown)}
          {renderModelBox('bolster-2', [w * 0.25, seatH + 7, -d * 0.26], [w * 0.38, 12, 18], pillowMat, edges, onPointerDown)}
        </group>
      );
    }

    case 'sofa-bed': {
      const seatH = 26;
      const armW = 12;
      return (
        <group>
          {renderModelBox('bed-deck', [0, seatH / 2, 4], [w - armW * 2, seatH, d - 8], mainMaterial, edges, onPointerDown)}
          {renderModelBox('backrest', [0, h / 2, -d / 2 + 7], [w, h, 14], mainMaterial, edges, onPointerDown)}
          {([-1, 1] as const).map((sx, i) =>
            renderModelBox(`arm-${i}`, [sx * (w / 2 - armW / 2), h * 0.36, -d * 0.16], [armW, h * 0.72, d * 0.68], mainMaterial, edges, onPointerDown)
          )}
          {renderModelBox('pillows', [0, seatH + 5, -d / 2 + 28], [w * 0.62, 9, 22], pillowMat, edges, onPointerDown)}
        </group>
      );
    }

    case 'crib': {
      const postW = 4.5;
      const railH = h - 10;
      const spindleCount = 7;
      return (
        <group>
          {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sz], i) =>
            renderModelBox(`post-${i}`, [sx * (w / 2 - postW / 2), h / 2, sz * (d / 2 - postW / 2)], [postW, h, postW], mainMaterial, edges, onPointerDown)
          )}
          {renderModelBox('mattress', [0, 32, 0], [w - 6, 12, d - 6], pillowMat, edges, onPointerDown)}
          {renderModelBox('top-rail-l', [-w / 2 + postW / 2, h - 2.5, 0], [postW, 5, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('top-rail-r', [w / 2 - postW / 2, h - 2.5, 0], [postW, 5, d], mainMaterial, edges, onPointerDown)}
          {renderModelBox('top-rail-f', [0, h - 2.5, d / 2 - postW / 2], [w, 5, postW], mainMaterial, edges, onPointerDown)}
          {renderModelBox('top-rail-b', [0, h - 2.5, -d / 2 + postW / 2], [w, 5, postW], mainMaterial, edges, onPointerDown)}
          {Array.from({ length: spindleCount }).map((_, i) => {
            const z = -d / 2 + ((i + 1) * d) / (spindleCount + 1);
            return (
              <group key={i}>
                {renderModelBox(`sl-${i}`, [-w / 2 + 2, 16 + (railH - 16) / 2, z], [2, railH - 16, 2], mainMaterial, false, onPointerDown)}
                {renderModelBox(`sr-${i}`, [w / 2 - 2, 16 + (railH - 16) / 2, z], [2, railH - 16, 2], mainMaterial, false, onPointerDown)}
              </group>
            );
          })}
        </group>
      );
    }

    default:
      return null;
  }
}
