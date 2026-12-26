import { useEffect, useMemo, useState } from 'react';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import type { UnderlayMeta } from '../../types/domain';
import type { SnapGuide, SnapGuideKind } from '../../utils/snapping';
import type { DoorClearanceZone, ErgonomicsReport } from '../../utils/ergonomics';

const SNAP_GUIDE_COLORS_3D: Record<SnapGuideKind, string> = {
  wall: '#059669',
  flush: '#0891b2',
  edge: '#2563eb',
  center: '#7c3aed',
};

export function SnapGuides3D({ guides }: { guides: SnapGuide[] }) {
  if (guides.length === 0) return null;
  return (
    <group name="smart-snap-guides" userData={{ excludeFromExport: true }}>
      {guides.map((guide, idx) => {
        const color = SNAP_GUIDE_COLORS_3D[guide.kind] || '#0891b2';
        const isVertical = guide.axis === 'x';
        const p1: [number, number, number] = isVertical
          ? [guide.coord, 0.9, guide.start]
          : [guide.start, 0.9, guide.coord];
        const p2: [number, number, number] = isVertical
          ? [guide.coord, 0.9, guide.end]
          : [guide.end, 0.9, guide.coord];
        return (
          <Line
            key={`snap3d-${guide.axis}-${idx}`}
            points={[p1, p2]}
            color={color}
            lineWidth={2.5}
            dashed={guide.kind !== 'wall'}
            dashSize={10}
            gapSize={6}
            depthTest={false}
          />
        );
      })}
    </group>
  );
}

function DoorClearanceMesh3D({ zone }: { zone: DoorClearanceZone }) {
  const geometries = useMemo(() => {
    return zone.polygons.map((poly) => {
      const shape = new THREE.Shape();
      poly.forEach((p, i) => {
        if (i === 0) shape.moveTo(p.x, -p.y);
        else shape.lineTo(p.x, -p.y);
      });
      shape.closePath();
      return new THREE.ShapeGeometry(shape);
    });
  }, [zone.polygons]);

  useEffect(() => () => {
    geometries.forEach((g) => g.dispose());
  }, [geometries]);

  const fillColor = zone.blocked ? '#ef4444' : '#10b981';
  const strokeColor = zone.blocked ? '#dc2626' : '#059669';

  return (
    <group name={`ergo-door-${zone.openingId}`}>
      {geometries.map((geo, idx) => {
        const outline = zone.polygons[idx].map((p): [number, number, number] => [p.x, 0.75, p.y]);
        if (outline.length > 0) outline.push(outline[0]);
        return (
          <group key={idx}>
            <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.65, 0]}>
              <meshBasicMaterial
                color={fillColor}
                transparent
                opacity={zone.blocked ? 0.3 : 0.14}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
            {outline.length >= 2 && (
              <Line
                points={outline}
                color={strokeColor}
                lineWidth={zone.blocked ? 2.2 : 1.3}
                dashed
                dashSize={8}
                gapSize={5}
              />
            )}
          </group>
        );
      })}
    </group>
  );
}

export function ErgonomicsOverlay3D({ report }: { report: ErgonomicsReport }) {
  return (
    <group name="ergonomics-overlay" userData={{ excludeFromExport: true }}>
      {report.doorZones.map((zone) => (
        <DoorClearanceMesh3D key={zone.openingId} zone={zone} />
      ))}
      {report.walkways.map((seg) => {
        const color = seg.severity === 'error' ? '#dc2626' : '#d97706';
        const midX = (seg.a.x + seg.b.x) / 2;
        const midZ = (seg.a.y + seg.b.y) / 2;
        return (
          <group key={seg.id}>
            <Line
              points={[
                [seg.a.x, 1.5, seg.a.y],
                [seg.b.x, 1.5, seg.b.y],
              ]}
              color={color}
              lineWidth={2.2}
              dashed
              dashSize={6}
              gapSize={4}
              depthTest={false}
            />
            <Html position={[midX, 8, midZ]} center distanceFactor={600} zIndexRange={[10, 0]}>
              <div
                className={`pointer-events-none whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-bold text-white shadow-sm ${
                  seg.severity === 'error' ? 'bg-red-600' : 'bg-amber-600'
                }`}
              >
                {seg.label}
              </div>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

interface UnderlayFloorMeshProps {
  underlay: UnderlayMeta | null;
  dataUrl: string | null;
}

export function UnderlayFloorMesh({ underlay, dataUrl }: UnderlayFloorMeshProps) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    if (!dataUrl || !underlay?.visible || !underlay?.showIn3D) {
      setTexture((prev) => {
        prev?.dispose?.();
        return null;
      });
      return undefined;
    }

    let cancelled = false;
    let loadedTex: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.load(
      dataUrl,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        loadedTex = tex;
        setTexture((prev) => {
          if (prev && prev !== tex) prev.dispose?.();
          return tex;
        });
      },
      undefined,
      () => {
        if (!cancelled) setTexture(null);
      }
    );

    return () => {
      cancelled = true;
      if (loadedTex) loadedTex.dispose?.();
    };
  }, [dataUrl, underlay?.visible, underlay?.showIn3D]);

  if (!texture || !underlay?.visible || !underlay?.showIn3D) return null;

  const cx = underlay.x + underlay.widthCm / 2;
  const cz = underlay.y + underlay.heightCm / 2;
  const rotRad = THREE.MathUtils.degToRad(underlay.rotationDeg || 0);

  return (
    <group
      name="floorplan-underlay-3d"
      position={[cx, 0.06, cz]}
      rotation={[0, -rotRad, 0]}
      userData={{ excludeFromExport: true }}
    >
      <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <planeGeometry args={[underlay.widthCm, underlay.heightCm]} />
        <meshBasicMaterial
          map={texture}
          transparent
          opacity={Math.min(0.85, (underlay.opacity ?? 0.48) * 0.9)}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
    </group>
  );
}
