import { type ReactElement } from 'react';
import { type ThreeEvent } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import { PartitionFurnitureMesh } from './SolidPartitionMesh';
import { renderModelBox, type FurnitureModelContext } from './modelPrimitives';
import { renderExpandedFurnitureModel } from './coreCatalogModels';
import { renderKitchenBathModel } from './kitchenBathModels';
import { renderDecorLightingModel } from './decorLightingModels';

export type { FurnitureModelContext };

const renderBox = (
  key: string,
  position: [number, number, number],
  size: [number, number, number],
  material: ReactElement,
  edges: boolean,
  onPointerDown: (e: ThreeEvent<PointerEvent>) => void
) => (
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

function renderPouf({ item, mainMaterial, onPointerDown }: FurnitureModelContext, realistic: boolean) {
  const radius = Math.min(item.width, item.depth) / 2;
  const cushionH = item.height * 0.35;
  const baseH = item.height - cushionH;
  const segments = realistic ? 32 : 16;
  return (
    <group>
      <mesh position={[0, baseH / 2, 0]} onPointerDown={onPointerDown} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius, baseH, segments]} />
        {mainMaterial}
      </mesh>
      {!realistic && (
        <Edges position={[0, baseH / 2, 0]}>
          <cylinderGeometry args={[radius, radius, baseH, segments]} />
        </Edges>
      )}
      <mesh position={[0, baseH + cushionH / 2, 0]} onPointerDown={onPointerDown} castShadow receiveShadow>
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
}

function renderRoundTable({ item, mainMaterial, onPointerDown }: FurnitureModelContext, realistic: boolean) {
  const radius = Math.min(item.width, item.depth) / 2;
  const topT = realistic ? 6 : 5;
  const baseH = realistic ? 6 : 4;
  const pedestalH = Math.max(4, item.height - topT - baseH);
  const segments = realistic ? 48 : 24;
  const darkMetal = <meshStandardMaterial color="#3a3330" roughness={0.4} metalness={0.6} />;
  return (
    <group>
      <mesh position={[0, item.height - topT / 2, 0]} onPointerDown={onPointerDown} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius, topT, segments]} />
        {mainMaterial}
      </mesh>
      {!realistic && (
        <Edges position={[0, item.height - topT / 2, 0]}>
          <cylinderGeometry args={[radius, radius, topT, segments]} />
        </Edges>
      )}
      <mesh position={[0, baseH + pedestalH / 2, 0]} onPointerDown={onPointerDown} castShadow>
        <cylinderGeometry args={[radius * 0.12, radius * 0.17, pedestalH, 16]} />
        {darkMetal}
      </mesh>
      <mesh position={[0, baseH / 2, 0]} onPointerDown={onPointerDown} castShadow receiveShadow>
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
}

function renderSofaCorner({ item, mainMaterial, onPointerDown }: FurnitureModelContext, realistic: boolean) {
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
      {renderBox('main-seat', [0, seatH / 2, mainZ], [item.width, seatH, mainDepth], mainMaterial, edges, onPointerDown)}
      {renderBox('chaise-seat', [chaiseX, seatH / 2, chaiseZ], [chaiseW, seatH, chaiseDepth], mainMaterial, edges, onPointerDown)}
      {renderBox('back', [0, seatH + backH / 2, -item.depth / 2 + backT / 2], [item.width, backH, backT], mainMaterial, edges, onPointerDown)}
      {renderBox('arm-right', [item.width / 2 - armW / 2, seatH + armH / 2, mainZ], [armW, armH, mainDepth], mainMaterial, edges, onPointerDown)}
      {renderBox('arm-left', [-item.width / 2 + armW / 2, seatH + armH / 2, mainZ], [armW, armH, mainDepth], mainMaterial, edges, onPointerDown)}
    </group>
  );
}

function renderDresser({ item, mainMaterial, onPointerDown }: FurnitureModelContext, realistic: boolean) {
  const drawers = 3;
  const gap = 4;
  const frontT = realistic ? 2.5 : 2;
  const drawerH = Math.max(4, (item.height - gap * (drawers + 1)) / drawers);
  const edges = !realistic;
  const handleMat = <meshStandardMaterial color="#b9b3aa" metalness={0.85} roughness={0.25} />;
  return (
    <group>
      {renderBox('dresser-body', [0, item.height / 2, 0], [item.width, item.height, item.depth], mainMaterial, edges, onPointerDown)}
      {Array.from({ length: drawers }).map((_, i) => {
        const y = gap + drawerH / 2 + i * (drawerH + gap);
        return (
          <group key={i}>
            {renderBox(
              `drawer-${i}`,
              [0, y, item.depth / 2 + frontT / 2],
              [item.width - 8, drawerH, frontT],
              mainMaterial,
              edges,
              onPointerDown
            )}
            {realistic ? (
              <mesh
                position={[0, y, item.depth / 2 + frontT + 1.6]}
                rotation={[0, 0, Math.PI / 2]}
                onPointerDown={onPointerDown}
                castShadow
              >
                <cylinderGeometry args={[1.1, 1.1, Math.min(24, item.width * 0.22), 10]} />
                {handleMat}
              </mesh>
            ) : (
              <mesh position={[0, y, item.depth / 2 + frontT + 0.8]} onPointerDown={onPointerDown}>
                <boxGeometry args={[Math.min(24, item.width * 0.25), 2, 1.5]} />
                {handleMat}
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}

function renderSideboard({ item, mainMaterial, onPointerDown }: FurnitureModelContext, realistic: boolean) {
  const legH = Math.max(8, item.height * 0.18);
  const legW = realistic ? 5 : 4;
  const bodyH = item.height - legH;
  const bodyY = legH + bodyH / 2;
  const doorT = realistic ? 2.5 : 2;
  const doors = 3;
  const doorW = (item.width - 8) / doors;
  const edges = !realistic;
  const handleMat = <meshStandardMaterial color="#b9b3aa" metalness={0.85} roughness={0.25} />;
  return (
    <group>
      {renderBox('sideboard-body', [0, bodyY, 0], [item.width, bodyH, item.depth], mainMaterial, edges, onPointerDown)}
      {([-1, 1] as const).flatMap((sx) => ([-1, 1] as const).map((sz) => [sx, sz] as const)).map(([sx, sz], i) => (
        <group key={i}>
          {renderBox(
            `leg-${i}`,
            [sx * (item.width / 2 - legW / 2), legH / 2, sz * (item.depth / 2 - legW / 2)],
            [legW, legH, legW],
            mainMaterial,
            edges,
            onPointerDown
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
              edges,
              onPointerDown
            )}
            {realistic ? (
              <mesh
                position={[x + (i % 2 === 0 ? doorW * 0.32 : -doorW * 0.32), bodyY, item.depth / 2 + doorT + 1.4]}
                rotation={[Math.PI / 2, 0, 0]}
                onPointerDown={onPointerDown}
                castShadow
              >
                <cylinderGeometry args={[1.2, 1.2, 3, 10]} />
                {handleMat}
              </mesh>
            ) : (
              <mesh
                position={[x + (i % 2 === 0 ? doorW * 0.32 : -doorW * 0.32), bodyY, item.depth / 2 + doorT + 0.8]}
                onPointerDown={onPointerDown}
              >
                <boxGeometry args={[3, 6, 1.5]} />
                {handleMat}
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}

function renderBunkBed({ item, mainMaterial, onPointerDown }: FurnitureModelContext, realistic: boolean) {
  const postW = realistic ? 6 : 5;
  const frameT = realistic ? 6 : 5;
  const mattressH = realistic ? 18 : 16;
  const lowerTop = item.height * 0.22;
  const upperTop = item.height * 0.7;
  const lowerFrameY = lowerTop - mattressH / 2 - frameT / 2;
  const upperFrameY = upperTop - mattressH / 2 - frameT / 2;
  const edges = !realistic;
  const mattressMat = <meshStandardMaterial color="#ece7dd" roughness={0.95} metalness={0} />;
  const pillowMat = <meshStandardMaterial color="#ffffff" roughness={0.9} metalness={0} />;
  const ladderX = item.width / 2 - 14;
  const ladderZ = item.depth / 2 + 2;
  const ladderTop = upperTop + mattressH / 2 + 4;
  const rungCount = Math.max(2, Math.floor((lowerTop - 12) / 16));
  return (
    <group>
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
            mainMaterial,
            edges,
            onPointerDown
          )}
        </group>
      ))}
      {renderBox('lower-frame', [0, lowerFrameY, 0], [item.width, frameT, item.depth], mainMaterial, edges, onPointerDown)}
      {renderBox('upper-frame', [0, upperFrameY, 0], [item.width, frameT, item.depth], mainMaterial, edges, onPointerDown)}
      {renderBox('lower-mattress', [0, lowerTop, 0], [item.width - 6, mattressH, item.depth - 6], mattressMat, edges, onPointerDown)}
      {renderBox('upper-mattress', [0, upperTop, 0], [item.width - 6, mattressH, item.depth - 6], mattressMat, edges, onPointerDown)}
      {renderBox('lower-pillow', [0, lowerTop + mattressH / 2 + 2.5, -item.depth / 2 + 22], [item.width * 0.55, 5, 24], pillowMat, edges, onPointerDown)}
      {renderBox('upper-pillow', [0, upperTop + mattressH / 2 + 2.5, -item.depth / 2 + 22], [item.width * 0.55, 5, 24], pillowMat, edges, onPointerDown)}
      {renderBox('rail', [0, upperTop + mattressH / 2 + 12, item.depth / 2 - postW / 2], [item.width - postW * 2, 3, 3], mainMaterial, edges, onPointerDown)}
      {renderBox('ladder-left', [ladderX - 7, ladderTop / 2, ladderZ], [3, ladderTop, 3], mainMaterial, edges, onPointerDown)}
      {renderBox('ladder-right', [ladderX + 7, ladderTop / 2, ladderZ], [3, ladderTop, 3], mainMaterial, edges, onPointerDown)}
      {Array.from({ length: rungCount }).map((_, i) => {
        const y = 10 + i * ((ladderTop - 20) / Math.max(1, rungCount - 1));
        return renderBox(`rung-${i}`, [ladderX, y, ladderZ], [17, 2.5, 2.5], mainMaterial, edges, onPointerDown);
      })}
    </group>
  );
}

function renderFloorLamp({ item, mainMaterial, lightingMode, onPointerDown }: FurnitureModelContext, realistic: boolean) {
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
      <mesh position={[0, baseH / 2, 0]} onPointerDown={onPointerDown} castShadow receiveShadow>
        <cylinderGeometry args={[baseRadius, baseRadius * 1.1, baseH, segments]} />
        {mainMaterial}
      </mesh>
      {!realistic && (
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
      {!realistic && (
        <Edges position={[0, shadeY, 0]}>
          <cylinderGeometry args={[shadeTopR, shadeBottomR, shadeH, segments]} />
        </Edges>
      )}
    </group>
  );
}

function renderPlant({ item, mainMaterial, onPointerDown }: FurnitureModelContext, realistic: boolean) {
  const width = Math.min(item.width, item.depth);
  const potH = item.height * 0.32;
  const rimH = Math.max(2, potH * 0.1);
  const topR = width * 0.5;
  const bottomR = width * 0.38;
  const stemH = Math.max(4, item.height * 0.45);
  const leafR = width * 0.24;
  const foliageY = potH + stemH;
  const segments = realistic ? 24 : 12;
  const stemMat = <meshStandardMaterial color="#5b4332" roughness={0.9} metalness={0} />;
  const soilMat = <meshStandardMaterial color="#3d2f24" roughness={1} metalness={0} />;
  const leafMats = ['#3f7d4a', '#4b8f56', '#356b40', '#4f9a5b'];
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
      <mesh position={[0, potH / 2, 0]} onPointerDown={onPointerDown} castShadow receiveShadow>
        <cylinderGeometry args={[topR, bottomR, potH, segments]} />
        {mainMaterial}
      </mesh>
      {!realistic && (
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
        <cylinderGeometry args={[1.1, 1.8, stemH, 8]} />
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
          <sphereGeometry args={[leaf.r, realistic ? 20 : 12, realistic ? 16 : 10]} />
          <meshStandardMaterial color={leafMats[i % leafMats.length]} roughness={0.85} metalness={0} />
        </mesh>
      ))}
    </group>
  );
}

export function renderPrimitiveModel(ctx: FurnitureModelContext) {
  const { item, mainMaterial, isRealistic, onPointerDown } = ctx;
  const showEdges = !isRealistic;
  switch (item.type) {
    case 'cylinder':
      return (
        <group position={[0, item.height / 2, 0]}>
          <mesh onPointerDown={onPointerDown} castShadow receiveShadow>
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
          <mesh onPointerDown={onPointerDown} castShadow receiveShadow>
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
          <mesh onPointerDown={onPointerDown} castShadow receiveShadow>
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
          <mesh onPointerDown={onPointerDown} castShadow receiveShadow>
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

    case 'cube':
    case 'plane':
    default:
      return (
        <group position={[0, item.height / 2, 0]}>
          <mesh onPointerDown={onPointerDown} castShadow receiveShadow>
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
}

export function renderFurnitureGeometry(ctx: FurnitureModelContext) {
  const { item, mainMaterial, isRealistic, isColliding, hovered, isSelected, onPointerDown } = ctx;
  const edges = !isRealistic;

  switch (item.type) {
    case 'table':
    case 'coffee-table':
    case 'desk':
    case 'console-table':
    case 'side-table': {
      const legW = isRealistic ? 6 : 5;
      const legH = item.type === 'coffee-table' ? 40 : item.height - (isRealistic ? 8 : 5);
      const topT = isRealistic ? 8 : 5;
      return (
        <group>
          {renderBox('top', [0, item.height - topT / 2, 0], [item.width, topT, item.depth], mainMaterial, edges, onPointerDown)}
          {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sz], i) =>
            renderBox(
              `leg-${i}`,
              [sx * (item.width / 2 - legW / 2), legH / 2, sz * (item.depth / 2 - legW / 2)],
              [legW, legH, legW],
              mainMaterial,
              edges,
              onPointerDown
            )
          )}
        </group>
      );
    }

    case 'nightstand':
      if (!isRealistic) {
        return (
          <group>
            {renderBox('ns-body', [0, item.height / 2, 0], [item.width, item.height, item.depth], mainMaterial, true, onPointerDown)}
            <mesh onPointerDown={onPointerDown} position={[0, item.height * 0.7, item.depth / 2 + 0.5]}>
              <boxGeometry args={[item.width - 4, 2, 1]} />
              <meshStandardMaterial color="#333" />
            </mesh>
          </group>
        );
      }
      return renderBox('ns-body', [0, item.height / 2, 0], [item.width, item.height, item.depth], mainMaterial, false, onPointerDown);

    case 'chair':
    case 'stool':
    case 'bench': {
      const legH = item.height * 0.6;
      const backH = item.height - legH;
      const seatT = isRealistic ? 6 : 4;
      const seatY = legH + seatT / 2;
      const backT = isRealistic ? 6 : 4;
      const legInset = isRealistic ? 4 : 3;
      return (
        <group>
          {renderBox('seat', [0, seatY, 0], [item.width, seatT, item.depth], mainMaterial, edges, onPointerDown)}
          {item.type === 'chair' && renderBox(
            'back',
            [0, seatY + backH / 2, -item.depth / 2 + backT / 2],
            [item.width, backH, backT],
            mainMaterial,
            edges,
            onPointerDown
          )}
          {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sz], i) => (
            isRealistic ? (
              <mesh
                key={i}
                position={[sx * (item.width / 2 - legInset), legH / 2, sz * (item.depth / 2 - legInset)]}
                onPointerDown={onPointerDown}
                castShadow
              >
                <cylinderGeometry args={[3, 3, legH, 8]} />
                {mainMaterial}
              </mesh>
            ) : renderBox(
              `leg-${i}`,
              [sx * (item.width / 2 - legInset), legH / 2, sz * (item.depth / 2 - legInset)],
              [4, legH, 4],
              mainMaterial,
              true,
              onPointerDown
            )
          ))}
        </group>
      );
    }

    case 'sofa':
    case 'armchair': {
      const seatH = item.height * 0.4;
      const backH = item.height - seatH;
      const backT = isRealistic ? 12 : 10;
      const isSofa = item.type === 'sofa';
      const armW = isSofa ? (isRealistic ? 12 : 10) : (isRealistic ? 10 : 8);
      const armH = isSofa ? (isRealistic ? 24 : 20) : (isRealistic ? 20 : 16);
      const armX = isSofa ? (item.width / 2 - armW / 2) : (item.width / 2 - (isRealistic ? 6 : 5));
      return (
        <group>
          {renderBox('seat', [0, seatH / 2, 0], [item.width, seatH, item.depth], mainMaterial, edges, onPointerDown)}
          {renderBox('back', [0, seatH + backH / 2, -item.depth / 2 + backT / 2], [item.width, backH, backT], mainMaterial, edges, onPointerDown)}
          {([-1, 1] as const).map((sx, i) =>
            renderBox(`arm-${i}`, [sx * armX, seatH + armH / 2, 0], [armW, armH, item.depth], mainMaterial, edges, onPointerDown)
          )}
        </group>
      );
    }

    case 'bed-single':
    case 'bed-double':
    case 'bed-king': {
      const mattressH = isRealistic ? 25 : 20;
      const frameH = isRealistic ? 12 : 10;
      const headboardH = item.height * (isRealistic ? 0.35 : 0.3);
      const frameMat = <meshStandardMaterial color={isRealistic ? '#4a3f2f' : '#5D4E37'} />;
      const pillowMat = <meshStandardMaterial color={isRealistic ? '#f5f5f5' : '#fff'} />;
      return (
        <group>
          {renderBox('frame', [0, frameH / 2, 0], [item.width, frameH, item.depth], frameMat, edges, onPointerDown)}
          {renderBox('mattress', [0, frameH + mattressH / 2, 0], [item.width - (isRealistic ? 6 : 4), mattressH, item.depth - (isRealistic ? 6 : 4)], mainMaterial, edges, onPointerDown)}
          {renderBox('headboard', [0, frameH + mattressH + headboardH / 2, -item.depth / 2 + (isRealistic ? 6 : 5)], [item.width, headboardH, isRealistic ? 8 : 5], frameMat, edges, onPointerDown)}
          <mesh onPointerDown={onPointerDown} position={[0, frameH + mattressH + (isRealistic ? 10 : 8), -item.depth / 4]} castShadow>
            <boxGeometry args={[item.width * 0.6, isRealistic ? 8 : 6, isRealistic ? 18 : 15]} />
            {pillowMat}
          </mesh>
        </group>
      );
    }

    case 'bookshelf': {
      const shelfCount = Math.floor(item.height / 35);
      return (
        <group>
          {renderBox('bs-body', [0, item.height / 2, 0], [item.width, item.height, item.depth], mainMaterial, edges, onPointerDown)}
          {Array.from({ length: Math.max(0, shelfCount - 1) }).map((_, i) => (
            <mesh key={i} position={[0, (i + 1) * (item.height / shelfCount), 0]} onPointerDown={onPointerDown} castShadow>
              <boxGeometry args={[isRealistic ? item.width - 2 : item.width, isRealistic ? 3 : 2, isRealistic ? item.depth - 2 : item.depth]} />
              {isRealistic ? mainMaterial : <meshStandardMaterial color="#333" />}
            </mesh>
          ))}
        </group>
      );
    }

    case 'wardrobe':
      return isRealistic ? (
        <group>
          <mesh onPointerDown={onPointerDown} position={[0, item.height / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[item.width, item.height, item.depth]} />
            {mainMaterial}
          </mesh>
          <mesh onPointerDown={onPointerDown} position={[-item.width / 4, item.height / 2, item.depth / 2 + 0.5]}>
            <boxGeometry args={[item.width / 2 - 2, item.height * 0.95, 2]} />
            <meshStandardMaterial color={item.color} />
          </mesh>
          <mesh onPointerDown={onPointerDown} position={[item.width / 4, item.height / 2, item.depth / 2 + 0.5]}>
            <boxGeometry args={[item.width / 2 - 2, item.height * 0.95, 2]} />
            <meshStandardMaterial color={item.color} />
          </mesh>
          <mesh onPointerDown={onPointerDown} position={[-item.width / 4 + 3, item.height / 2, item.depth / 2 + 2.2]}>
            <cylinderGeometry args={[1, 1, 20, 12]} />
            <meshStandardMaterial color="#d4d4d4" metalness={0.85} roughness={0.2} envMapIntensity={1.4} />
          </mesh>
          <mesh onPointerDown={onPointerDown} position={[item.width / 4 - 3, item.height / 2, item.depth / 2 + 2.2]}>
            <cylinderGeometry args={[1, 1, 20, 12]} />
            <meshStandardMaterial color="#d4d4d4" metalness={0.85} roughness={0.2} envMapIntensity={1.4} />
          </mesh>
        </group>
      ) : (
        <group>
          {renderBox('w-body', [0, item.height / 2, 0], [item.width, item.height, item.depth], mainMaterial, true, onPointerDown)}
          <mesh onPointerDown={onPointerDown} position={[0, item.height / 2, item.depth / 2 + 0.5]}>
            <boxGeometry args={[2, item.height * 0.9, 1]} />
            <meshStandardMaterial color="#333" />
          </mesh>
          <mesh onPointerDown={onPointerDown} position={[-10, item.height / 2, item.depth / 2 + 1]}>
            <boxGeometry args={[3, 15, 2]} />
            <meshStandardMaterial color="#c0c0c0" metalness={0.8} roughness={0.2} />
          </mesh>
          <mesh onPointerDown={onPointerDown} position={[10, item.height / 2, item.depth / 2 + 1]}>
            <boxGeometry args={[3, 15, 2]} />
            <meshStandardMaterial color="#c0c0c0" metalness={0.8} roughness={0.2} />
          </mesh>
        </group>
      );

    case 'cabinet':
    case 'tv-stand':
      return (
        <group>
          {renderBox('cab-body', [0, item.height / 2, 0], [item.width, item.height, item.depth], mainMaterial, edges, onPointerDown)}
          <mesh onPointerDown={onPointerDown} position={[0, item.height * 0.5, item.depth / 2 + (isRealistic ? 1 : 0.5)]}>
            <boxGeometry args={[isRealistic ? item.width - 4 : item.width, isRealistic ? 4 : 2, isRealistic ? 2 : 1]} />
            <meshStandardMaterial color="#333" />
          </mesh>
        </group>
      );

    case 'pouf':
      return renderPouf(ctx, isRealistic);
    case 'round-table':
      return renderRoundTable(ctx, isRealistic);
    case 'sofa-corner':
      return renderSofaCorner(ctx, isRealistic);
    case 'dresser':
      return renderDresser(ctx, isRealistic);
    case 'sideboard':
      return renderSideboard(ctx, isRealistic);
    case 'bunk-bed':
      return renderBunkBed(ctx, isRealistic);
    case 'rug':
      return renderModelBox('rug', [0, Math.max(1, item.height || 2) / 2 + 0.2, 0], [item.width, Math.max(1, item.height || 2), item.depth], mainMaterial, edges, onPointerDown);
    case 'floor-lamp':
      return renderFloorLamp(ctx, isRealistic);
    case 'plant':
      return renderPlant(ctx, isRealistic);
    case 'partition':
    case 'half-wall':
    case 'glass-partition':
    case 'slat-partition':
      return (
        <PartitionFurnitureMesh
          item={item}
          isRealistic={isRealistic}
          isColliding={isColliding}
          hovered={hovered}
          isSelected={isSelected}
          mainMaterial={mainMaterial}
          onPointerDown={onPointerDown}
        />
      );

    default: {
      const expanded = renderExpandedFurnitureModel(ctx);
      if (expanded) return expanded;
      const kitchenBath = renderKitchenBathModel(ctx);
      if (kitchenBath) return kitchenBath;
      const decorLighting = renderDecorLightingModel(ctx);
      if (decorLighting) return decorLighting;
      return (
        <mesh onPointerDown={onPointerDown} position={[0, item.height / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[item.width, item.height, item.depth]} />
          {mainMaterial}
        </mesh>
      );
    }
  }
}
