import { type ReactElement, useEffect, useMemo, useState } from 'react';
import { type ThreeEvent, useThree } from '@react-three/fiber';
import { Edges, Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store/useStore';
import type { ArchitecturalOpening } from '../types/domain';
import { resolveOpeningTransform } from '../utils/architecture';

function createArchFrameGeometry(outerR: number, innerR: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI, false);
  shape.lineTo(-innerR, 0);
  shape.absarc(0, 0, innerR, Math.PI, 0, true);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 24,
  });
  geom.translate(0, 0, -depth / 2);
  return geom;
}

interface Opening3DProps {
  opening: ArchitecturalOpening;
  isSelected: boolean;
}

function Opening3D({ opening, isSelected }: Opening3DProps) {
  const {
    rooms,
    furniture,
    renderMode,
    editMode,
    walkthroughMode,
    lightingMode,
    showDimensions,
    selectOpening,
  } = useStore(
    useShallow((s) => ({
      rooms: s.rooms,
      furniture: s.furniture,
      renderMode: s.renderMode,
      editMode: s.editMode,
      walkthroughMode: s.walkthroughMode,
      lightingMode: s.lightingMode,
      showDimensions: s.showDimensions,
      selectOpening: s.selectOpening,
    }))
  );
  const { gl } = useThree();
  const [hovered, setHovered] = useState(false);

  const tr = useMemo(
    () => resolveOpeningTransform(opening, rooms, furniture),
    [opening, rooms, furniture]
  );

  const w = tr?.width || opening.width;
  const h = tr?.height || opening.height;
  const t = tr?.thickness || 10;
  const jambW = Math.min(4.8, Math.max(2.6, w * 0.04));
  const trimD = t + 2.4;
  const isArch = Boolean(opening.archTop);
  const archR = w / 2;
  const hasRoomForArch = isArch && h > archR + 8;

  const archFrameGeom = useMemo(() => {
    if (!hasRoomForArch) return null;
    return createArchFrameGeometry(archR + 1.2, Math.max(6, archR - jambW), trimD);
  }, [hasRoomForArch, archR, jambW, trimD]);

  useEffect(() => () => {
    archFrameGeom?.dispose();
  }, [archFrameGeom]);

  if (!tr) return null;

  const isRealistic = renderMode === 'realistic';
  const showEdges = !isRealistic;
  const angleRad = THREE.MathUtils.degToRad(tr.angleDeg);
  const openRad = THREE.MathUtils.degToRad(opening.openAngle || 0);

  const frameColor = hovered ? '#fbbf24' : (opening.frameColor || '#f4f1ea');
  const leafColor = hovered ? '#fcd34d' : (opening.leafColor || '#d4b896');

  const frameMat = (
    <meshStandardMaterial
      color={frameColor}
      roughness={isRealistic ? 0.55 : 0.85}
      metalness={opening.kind === 'sliding-door' || opening.kind === 'window-wide' ? 0.35 : 0.06}
    />
  );

  const leafMat = (
    <meshStandardMaterial
      color={leafColor}
      roughness={isRealistic ? 0.48 : 0.82}
      metalness={0.04}
    />
  );

  const glassMat = (
    <meshStandardMaterial
      color={leafColor}
      roughness={0.08}
      metalness={0.14}
      transparent
      opacity={isRealistic ? 0.32 : 0.42}
      depthWrite={false}
    />
  );

  const handleMat = (
    <meshStandardMaterial color="#b9bec7" roughness={0.22} metalness={0.86} />
  );

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    selectOpening(opening.id);
  };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (typeof window.__onOpeningPointerDown === 'function') {
      window.__onOpeningPointerDown(e);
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

  const renderBox = (
    key: string,
    pos: [number, number, number],
    size: [number, number, number],
    mat: ReactElement,
    edges = showEdges
  ) => (
    <group key={key} position={pos}>
      <mesh onPointerDown={handlePointerDown} castShadow receiveShadow>
        <boxGeometry args={size} />
        {mat}
      </mesh>
      {edges && (
        <Edges>
          <boxGeometry args={size} />
        </Edges>
      )}
    </group>
  );

  const sideJambH = hasRoomForArch ? Math.max(10, h - archR) : h;

  const renderFrame = () => (
    <group name="opening-frame">
      {renderBox('jamb-l', [-w / 2 + jambW / 2, sideJambH / 2, 0], [jambW, sideJambH, trimD], frameMat)}
      {renderBox('jamb-r', [w / 2 - jambW / 2, sideJambH / 2, 0], [jambW, sideJambH, trimD], frameMat)}
      {hasRoomForArch && archFrameGeom ? (
        <mesh
          geometry={archFrameGeom}
          position={[0, h - archR, 0]}
          onPointerDown={handlePointerDown}
          castShadow
          receiveShadow
        >
          {frameMat}
        </mesh>
      ) : (
        renderBox('jamb-top', [0, h - jambW / 2, 0], [w, jambW, trimD], frameMat)
      )}
    </group>
  );

  const renderHingedLeaf = (
    key: string,
    pivotX: number,
    leafW: number,
    leafH: number,
    hingeLeft: boolean
  ) => {
    const leafT = 4;
    const sign = hingeLeft ? 1 : -1;
    // Rotate toward tr.inwardLocalZ (+1 or -1)
    const swingYaw = hingeLeft ? -tr.inwardLocalZ * openRad : tr.inwardLocalZ * openRad;
    const panelW = Math.max(8, leafW - 14);
    const upperPanelH = leafH * 0.42;
    const lowerPanelH = leafH * 0.28;
    const handleX = sign * (leafW - 9);
    const insetColor = '#000000';

    return (
      <group key={key} position={[pivotX, 0, 0]} rotation={[0, swingYaw, 0]}>
        {renderBox(
          `${key}-blade`,
          [sign * (leafW / 2), leafH / 2, 0],
          [leafW, leafH, leafT],
          leafMat
        )}
        {isRealistic && leafW > 24 && (
          <>
            <mesh position={[sign * (leafW / 2), leafH * 0.66, 0]} onPointerDown={handlePointerDown}>
              <boxGeometry args={[panelW, upperPanelH, leafT + 0.6]} />
              <meshStandardMaterial color={leafColor} roughness={0.55} />
            </mesh>
            <mesh position={[sign * (leafW / 2), leafH * 0.22, 0]} onPointerDown={handlePointerDown}>
              <boxGeometry args={[panelW, lowerPanelH, leafT + 0.6]} />
              <meshStandardMaterial color={leafColor} roughness={0.55} />
            </mesh>
            <mesh position={[sign * (leafW / 2), leafH * 0.66, 0]} userData={{ excludeFromExport: true }}>
              <boxGeometry args={[panelW + 0.2, upperPanelH + 0.2, leafT + 0.7]} />
              <meshBasicMaterial color={insetColor} wireframe transparent opacity={0.08} />
            </mesh>
          </>
        )}
        {/* Lever handles on both faces */}
        {([-1, 1] as const).map((side) => (
          <group key={side} position={[handleX, Math.min(leafH - 12, 100), side * (leafT / 2 + 1.4)]}>
            <mesh onPointerDown={handlePointerDown}>
              <boxGeometry args={[3.2, 12, 1.2]} />
              {handleMat}
            </mesh>
            <mesh position={[-sign * 4, 0, side * 1.4]} onPointerDown={handlePointerDown}>
              <boxGeometry args={[10, 2.2, 1.6]} />
              {handleMat}
            </mesh>
          </group>
        ))}
      </group>
    );
  };

  const renderContent = () => {
    const clearW = Math.max(20, w - jambW * 2);
    const clearH = Math.max(20, h - jambW);

    switch (opening.kind) {
      case 'door': {
        const hingeLeft = opening.hinge !== 'right';
        const pivotX = hingeLeft ? -w / 2 + jambW : w / 2 - jambW;
        return (
          <group>
            {renderFrame()}
            {renderHingedLeaf('single-leaf', pivotX, clearW, clearH, hingeLeft)}
          </group>
        );
      }

      case 'double-door': {
        const leafW = Math.max(15, (clearW - 1.5) / 2);
        return (
          <group>
            {renderFrame()}
            {renderHingedLeaf('left-leaf', -w / 2 + jambW, leafW, clearH, true)}
            {renderHingedLeaf('right-leaf', w / 2 - jambW, leafW, clearH, false)}
          </group>
        );
      }

      case 'sliding-door': {
        const sashT = 3.6;
        const panelW = clearW * 0.52;
        const slideFrac = THREE.MathUtils.clamp((opening.openAngle || 0) / 110, 0, 1);
        const slideShift = slideFrac * (clearW - panelW);
        const renderSash = (k: string, cx: number, cz: number) => (
          <group key={k} position={[cx, 0, cz]}>
            {renderBox(`${k}-top`, [0, clearH - 2, 0], [panelW, 4, sashT], frameMat)}
            {renderBox(`${k}-bot`, [0, 2, 0], [panelW, 4, sashT], frameMat)}
            {renderBox(`${k}-l`, [-panelW / 2 + 2, clearH / 2, 0], [4, clearH, sashT], frameMat)}
            {renderBox(`${k}-r`, [panelW / 2 - 2, clearH / 2, 0], [4, clearH, sashT], frameMat)}
            <mesh position={[0, clearH / 2, 0]} onPointerDown={handlePointerDown}>
              <boxGeometry args={[Math.max(6, panelW - 8), Math.max(8, clearH - 8), 1.4]} />
              {glassMat}
            </mesh>
            <mesh position={[-panelW / 2 + 6, Math.min(clearH - 12, 105), sashT / 2 + 0.9]} onPointerDown={handlePointerDown}>
              <boxGeometry args={[1.6, 22, 1.4]} />
              {handleMat}
            </mesh>
          </group>
        );
        return (
          <group>
            {renderFrame()}
            {renderBox('track-bot', [0, 1, 0], [clearW, 2, t * 0.7], frameMat, false)}
            {renderSash('fixed-sash', -clearW / 2 + panelW / 2, -2)}
            {renderSash('moving-sash', clearW / 2 - panelW / 2 - slideShift, 2)}
          </group>
        );
      }

      case 'opening':
        return (
          <group>
            {renderFrame()}
            {/* Invisible hit plane so users can click/drag open archways cleanly */}
            <mesh
              position={[0, clearH / 2, 0]}
              onPointerDown={handlePointerDown}
              userData={{ excludeFromExport: true }}
            >
              <boxGeometry args={[clearW, clearH, t]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        );

      case 'window':
      case 'window-wide': {
        const innerH = Math.max(16, h - jambW * 2);
        const mullionCount = w >= 190 ? 2 : (w >= 95 ? 1 : 0);
        return (
          <group>
            {renderFrame()}
            {/* Bottom sill frame + projecting windowsill ledge */}
            {renderBox('sill-frame', [0, jambW / 2, 0], [w, jambW, trimD], frameMat)}
            {renderBox('sill-ledge', [0, 1.2, 0], [w + 7, 3.2, t + 6], frameMat)}
            {/* Vertical mullions */}
            {Array.from({ length: mullionCount }).map((_, idx) => {
              const mx = -clearW / 2 + ((idx + 1) * clearW) / (mullionCount + 1);
              return renderBox(`mullion-${idx}`, [mx, h / 2, 0], [3.2, innerH, t * 0.65], frameMat);
            })}
            {/* Translucent glazing */}
            <mesh position={[0, h / 2, 0]} onPointerDown={handlePointerDown}>
              <boxGeometry args={[clearW, innerH, 1.6]} />
              {glassMat}
            </mesh>
          </group>
        );
      }

      default:
        return renderFrame();
    }
  };

  return (
    <group
      position={[tr.centerX, tr.sillHeight, tr.centerY]}
      rotation={[0, -angleRad, 0]}
      onClick={handleClick}
      onPointerDown={handlePointerDown}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      userData={{ isOpening: true, openingId: opening.id }}
    >
      {renderContent()}

      {isSelected && (
        <mesh position={[0, h / 2, 0]} userData={{ excludeFromExport: true }}>
          <boxGeometry args={[w + 5, h + 5, t + 7]} />
          <meshBasicMaterial color="#0d6efd" wireframe transparent opacity={0.38} />
        </mesh>
      )}

      {isSelected && showDimensions && !walkthroughMode && (() => {
        const lineColor = lightingMode === 'evening' ? '#7ab3ff' : '#0d6efd';
        const fmt = (v: number) => `${Math.round(v)} cm`;
        const zOut = tr.inwardLocalZ * (t / 2 + 18);
        return (
          <group name="opening-dimensions" userData={{ excludeFromExport: true }}>
            <Line points={[[-w / 2, 3, zOut], [w / 2, 3, zOut]]} color={lineColor} lineWidth={1.6} />
            <Html position={[0, 6, zOut]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
              <span className="dim-badge-3d">W {fmt(w)} · H {fmt(h)}</span>
            </Html>
          </group>
        );
      })()}
    </group>
  );
}

export default Opening3D;
