import { useEffect, useMemo, useRef } from 'react';
import { Edges, Html } from '@react-three/drei';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type {
  CustomFurnitureJoint,
  CustomFurniturePart,
  CustomFurnitureSpec,
} from '../types/domain';
import {
  DEFAULT_EXPLODE_SETTINGS,
  type ExplodeSettings,
  computeJointAnchorPoints,
  computeSpecBounds,
  getFastenerPreset,
  getPartMaterialPreset,
} from '../utils/customFurniture';

function computePartExplodeOffset(
  p: CustomFurniturePart,
  centerY: number,
  factor: number,
  settings: ExplodeSettings
): [number, number, number] {
  if (factor <= 0.0005) return [0, 0, 0];
  const py = p.y + p.height / 2;
  const base = factor * settings.distance;
  return [
    p.x * base * settings.speedX,
    (py - centerY) * base * settings.speedY,
    p.z * base * settings.speedZ,
  ];
}

interface FastenerMarkerProps {
  joint: CustomFurnitureJoint;
  highlighted: boolean;
}

function FastenerMarker({ joint, highlighted }: FastenerMarkerProps) {
  const preset = getFastenerPreset(joint.fastener);
  const color = highlighted ? '#2563eb' : preset.color;
  const emissive = highlighted ? '#1d4ed8' : '#000000';
  const emissiveIntensity = highlighted ? 0.65 : 0;

  switch (joint.fastener) {
    case 'corner-bracket':
      return (
        <group>
          <mesh castShadow>
            <boxGeometry args={[3.6, 0.45, 2.2]} />
            <meshStandardMaterial color={color} metalness={preset.metalness} roughness={preset.roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
          <mesh position={[-1.55, -1.6, 0]} castShadow>
            <boxGeometry args={[0.45, 3.6, 2.2]} />
            <meshStandardMaterial color={color} metalness={preset.metalness} roughness={preset.roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
        </group>
      );
    case 'hinge':
      return (
        <group>
          <mesh castShadow>
            <boxGeometry args={[3.2, 2.2, 1.4]} />
            <meshStandardMaterial color={color} metalness={preset.metalness} roughness={preset.roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
          <mesh position={[0, 0, 0.8]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[1.05, 1.05, 0.6, 16]} />
            <meshStandardMaterial color={color} metalness={preset.metalness} roughness={preset.roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
        </group>
      );
    case 'drawer-slide':
      return (
        <mesh castShadow>
          <boxGeometry args={[0.9, 2.6, 22]} />
          <meshStandardMaterial color={color} metalness={preset.metalness} roughness={preset.roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
        </mesh>
      );
    case 'minifix':
      return (
        <group>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[1.15, 1.15, 1.1, 16]} />
            <meshStandardMaterial color={color} metalness={preset.metalness} roughness={preset.roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
          <mesh position={[0, 0, 1.2]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.35, 0.35, 2.6, 10]} />
            <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.3} />
          </mesh>
        </group>
      );
    case 'dowel':
      return (
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.55, 0.55, 3.2, 12]} />
          <meshStandardMaterial color={color} metalness={preset.metalness} roughness={preset.roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
        </mesh>
      );
    case 'shelf-pin':
      return (
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.5, 0.5, 2.0, 12]} />
          <meshStandardMaterial color={color} metalness={preset.metalness} roughness={preset.roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
        </mesh>
      );
    case 'wood-screw':
      return (
        <mesh>
          <sphereGeometry args={[0.62, 12, 12]} />
          <meshStandardMaterial color={color} metalness={preset.metalness} roughness={preset.roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
        </mesh>
      );
    case 'confirmat':
    default:
      return (
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.68, 0.68, 2.4, 14]} />
          <meshStandardMaterial color={color} metalness={preset.metalness} roughness={preset.roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
        </mesh>
      );
  }
}

interface JointConnectionInstance {
  key: string;
  joint: CustomFurnitureJoint;
  partA: CustomFurniturePart;
  partB: CustomFurniturePart;
  baseAnchor: [number, number, number];
  isPrimaryAnchor: boolean;
}

export interface CustomFurnitureMeshProps {
  spec: CustomFurnitureSpec;
  targetWidth?: number;
  targetDepth?: number;
  targetHeight?: number;
  isRealistic?: boolean;
  isColliding?: boolean;
  hovered?: boolean;
  selectedPartId?: string | null;
  selectedJointId?: string | null;
  explodeFactor?: number;
  /** Custom distance, per-axis separation speeds, playback speed, and easing. */
  explodeSettings?: ExplodeSettings;
  /** When true, smoothly cycles between assembled (0) and exploded (1) in useFrame. */
  animateExplode?: boolean;
  /** Callback used only while auto-animating or to report damped value changes sparingly. */
  onExplodeProgress?: (factor: number) => void;
  /** Renders dashed assembly lines & socket dots connecting exploded parts through their fasteners. */
  showConnectionLines?: boolean;
  /** Shows a floating joint callout label on the selected joint when exploded. */
  showJointLabels?: boolean;
  xray?: boolean;
  showFasteners?: boolean;
  onPartClick?: (partId: string, e: ThreeEvent<MouseEvent>) => void;
  onJointClick?: (jointId: string, e: ThreeEvent<MouseEvent>) => void;
  onPointerDown?: (e: ThreeEvent<PointerEvent>) => void;
}

export function CustomFurnitureMesh({
  spec,
  targetWidth,
  targetDepth,
  targetHeight,
  isRealistic = true,
  isColliding = false,
  hovered = false,
  selectedPartId = null,
  selectedJointId = null,
  explodeFactor = 0,
  explodeSettings = DEFAULT_EXPLODE_SETTINGS,
  animateExplode = false,
  onExplodeProgress,
  showConnectionLines = true,
  showJointLabels = false,
  xray = false,
  showFasteners,
  onPartClick,
  onJointClick,
  onPointerDown,
}: CustomFurnitureMeshProps) {
  const bounds = useMemo(() => computeSpecBounds(spec.parts), [spec.parts]);
  const scaleX = targetWidth && bounds.width > 0 ? targetWidth / bounds.width : 1;
  const scaleY = targetHeight && bounds.height > 0 ? targetHeight / bounds.height : 1;
  const scaleZ = targetDepth && bounds.depth > 0 ? targetDepth / bounds.depth : 1;
  const centerY = bounds.minY + bounds.height / 2;

  const partById = useMemo(() => {
    const map = new Map<string, CustomFurniturePart>();
    for (const p of spec.parts) map.set(p.id, p);
    return map;
  }, [spec.parts]);

  const fastenersVisible = showFasteners !== undefined
    ? showFasteners
    : Boolean(spec.showFasteners);

  const jointInstances = useMemo<JointConnectionInstance[]>(() => {
    if ((!fastenersVisible && !showConnectionLines) || !spec.joints.length) return [];
    const list: JointConnectionInstance[] = [];
    for (const joint of spec.joints) {
      const a = partById.get(joint.partAId);
      const b = partById.get(joint.partBId);
      if (!a || !b) continue;
      const anchors = computeJointAnchorPoints(a, b, joint.quantity);
      anchors.forEach((pt, idx) => {
        list.push({
          key: `${joint.id}-${idx}`,
          joint,
          partA: a,
          partB: b,
          baseAnchor: pt,
          isPrimaryAnchor: idx === Math.floor(anchors.length / 2),
        });
      });
    }
    return list;
  }, [fastenersVisible, showConnectionLines, spec.joints, partById]);

  // Imperative refs for silky 60fps damped animation without React re-renders per frame
  const partGroupRefs = useRef<Map<string, THREE.Group>>(new Map());
  const fastenerGroupRefs = useRef<Map<string, THREE.Group>>(new Map());
  const lineRefs = useRef<Map<string, THREE.Line>>(new Map());
  const socketARefs = useRef<Map<string, THREE.Mesh>>(new Map());
  const socketBRefs = useRef<Map<string, THREE.Mesh>>(new Map());
  const guideRootRef = useRef<THREE.Group | null>(null);
  const labelGroupRefs = useRef<Map<string, THREE.Group>>(new Map());

  const currentExplodeRef = useRef(explodeFactor);
  const cycleClockRef = useRef(0);
  const lastReportedRef = useRef(explodeFactor);

  // Pre-build line objects so we can mutate their geometry buffer in-place during useFrame
  const lineObjects = useMemo(() => {
    return jointInstances.map((inst) => {
      const isSelected = selectedJointId === inst.joint.id;
      const preset = getFastenerPreset(inst.joint.fastener);
      const geom = new THREE.BufferGeometry();
      const positions = new Float32Array(6); // A -> B
      geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.LineDashedMaterial({
        color: isSelected ? '#2563eb' : preset.color === '#f1f3f5' ? '#64748b' : '#475569',
        dashSize: 3.5,
        gapSize: 2.2,
        transparent: true,
        opacity: isSelected ? 0.95 : 0.68,
        depthTest: false,
      });
      const line = new THREE.Line(geom, mat);
      line.renderOrder = 2;
      line.userData = { excludeFromExport: true };
      return { key: inst.key, line };
    });
  }, [jointInstances, selectedJointId]);

  useEffect(() => () => {
    for (const { line } of lineObjects) {
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
    }
  }, [lineObjects]);

  useEffect(() => {
    if (animateExplode) {
      cycleClockRef.current = 0;
    }
  }, [animateExplode]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    let target = explodeFactor;

    const easing = explodeSettings.easing;
    const easePhase = (u: number): number => {
      if (easing === 'linear') return u;
      if (easing === 'snappy') return 1 - Math.pow(1 - u, 3);
      return u * u * (3 - 2 * u); // smoothstep
    };
    const dampLambda = easing === 'snappy' ? 14 : easing === 'linear' ? 22 : 7.5;

    if (animateExplode) {
      // Showcase cycle: dwell assembled -> ease out -> dwell exploded -> ease back in
      cycleClockRef.current = (cycleClockRef.current + dt * 0.28 * explodeSettings.animSpeed) % 1;
      const t = cycleClockRef.current;
      if (t < 0.14) target = 0;
      else if (t < 0.48) {
        target = easePhase((t - 0.14) / 0.34);
      } else if (t < 0.66) target = 1;
      else {
        target = 1 - easePhase((t - 0.66) / 0.34);
      }
      currentExplodeRef.current = easing === 'linear'
        ? target
        : THREE.MathUtils.damp(currentExplodeRef.current, target, dampLambda, dt);
    } else {
      currentExplodeRef.current = easing === 'linear'
        ? target
        : THREE.MathUtils.damp(currentExplodeRef.current, target, dampLambda, dt);
      if (Math.abs(currentExplodeRef.current - target) < 0.001) {
        currentExplodeRef.current = target;
      }
    }

    const f = currentExplodeRef.current;
    if (onExplodeProgress && animateExplode && Math.abs(f - lastReportedRef.current) > 0.015) {
      lastReportedRef.current = f;
      onExplodeProgress(Math.round(f * 100) / 100);
    }

    // Update every part group position imperatively
    for (const part of spec.parts) {
      const grp = partGroupRefs.current.get(part.id);
      if (!grp) continue;
      const shift = computePartExplodeOffset(part, centerY, f, explodeSettings);
      grp.position.set(part.x + shift[0], part.y + part.height / 2 + shift[1], part.z + shift[2]);
    }

    const showGuides = showConnectionLines && f > 0.025;
    if (guideRootRef.current) {
      guideRootRef.current.visible = showGuides;
    }

    // Update fastener positions, dashed assembly lines, and mating-face socket dots
    for (const inst of jointInstances) {
      const sa = computePartExplodeOffset(inst.partA, centerY, f, explodeSettings);
      const sb = computePartExplodeOffset(inst.partB, centerY, f, explodeSettings);
      const [bx, by, bz] = inst.baseAnchor;

      const ax = bx + sa[0];
      const ay = by + sa[1];
      const az = bz + sa[2];
      const cx = bx + sb[0];
      const cy = by + sb[1];
      const cz = bz + sb[2];

      const midX = (ax + cx) * 0.5;
      const midY = (ay + cy) * 0.5;
      const midZ = (az + cz) * 0.5;

      const fg = fastenerGroupRefs.current.get(inst.key);
      if (fg) {
        fg.position.set(midX, midY, midZ);
      }

      const lg = labelGroupRefs.current.get(inst.key);
      if (lg) {
        lg.position.set(midX, midY + 4.5, midZ);
        lg.visible = f > 0.15;
      }

      if (showGuides) {
        const line = lineRefs.current.get(inst.key);
        if (line) {
          const attr = line.geometry.getAttribute('position') as THREE.BufferAttribute;
          attr.setXYZ(0, ax, ay, az);
          attr.setXYZ(1, cx, cy, cz);
          attr.needsUpdate = true;
          line.computeLineDistances();
        }
        const dotA = socketARefs.current.get(inst.key);
        if (dotA) dotA.position.set(ax, ay, az);
        const dotB = socketBRefs.current.get(inst.key);
        if (dotB) dotB.position.set(cx, cy, cz);
      }
    }
  });

  return (
    <group scale={[scaleX, scaleY, scaleZ]}>
      {spec.parts.map((part) => {
        const mat = getPartMaterialPreset(part.materialId);
        const isPartSelected = selectedPartId === part.id;
        const rotX = ((part.rotX || 0) * Math.PI) / 180;
        const rotY = ((part.rotY || 0) * Math.PI) / 180;
        const rotZ = ((part.rotZ || 0) * Math.PI) / 180;

        const baseColor = isColliding
          ? '#e0455a'
          : hovered
            ? '#ffcc00'
            : part.color || mat.color;
        const isTransparent = xray || Boolean(mat.transparent);
        const opacity = xray
          ? (isPartSelected ? 0.65 : 0.34)
          : (mat.transparent ? (mat.opacity ?? 0.55) : 1);

        const isHorizontalRod =
          part.shape === 'cylinder' &&
          part.kind === 'rod' &&
          part.width >= Math.max(part.height, part.depth);
        const cylRotation: [number, number, number] = isHorizontalRod ? [0, 0, Math.PI / 2] : [0, 0, 0];
        const cylRadius = isHorizontalRod
          ? Math.max(0.5, Math.min(part.height, part.depth) / 2)
          : Math.max(0.5, Math.min(part.width, part.depth) / 2);
        const cylLen = isHorizontalRod ? part.width : part.height;
        const initShift = computePartExplodeOffset(part, centerY, currentExplodeRef.current, explodeSettings);

        return (
          <group
            key={part.id}
            ref={(el) => {
              if (el) partGroupRefs.current.set(part.id, el);
              else partGroupRefs.current.delete(part.id);
            }}
            name={`part-${part.name}`}
            position={[part.x + initShift[0], part.y + part.height / 2 + initShift[1], part.z + initShift[2]]}
            rotation={[rotX, rotY, rotZ]}
          >
            <mesh
              rotation={part.shape === 'cylinder' ? cylRotation : undefined}
              castShadow={!xray && !mat.transparent}
              receiveShadow
              onPointerDown={onPointerDown}
              onClick={onPartClick ? (e) => {
                e.stopPropagation();
                onPartClick(part.id, e);
              } : undefined}
            >
              {part.shape === 'cylinder' ? (
                <cylinderGeometry args={[cylRadius, cylRadius, cylLen, 20]} />
              ) : (
                <boxGeometry args={[Math.max(0.4, part.width), Math.max(0.4, part.height), Math.max(0.4, part.depth)]} />
              )}
              <meshStandardMaterial
                color={baseColor}
                roughness={isRealistic ? mat.roughness : 0.88}
                metalness={isRealistic ? mat.metalness : 0.05}
                emissive={isColliding ? '#7a1220' : isPartSelected ? '#1d4ed8' : '#000000'}
                emissiveIntensity={isColliding ? 0.55 : isPartSelected ? 0.22 : 0}
                transparent={isTransparent}
                opacity={opacity}
                depthWrite={!xray}
              />
              {(!isRealistic || isPartSelected || xray) && (
                <Edges
                  threshold={15}
                  color={isPartSelected ? '#2563eb' : '#334155'}
                />
              )}
            </mesh>
          </group>
        );
      })}

      {/* Dashed assembly guide lines & drilling/socket markers on mating faces */}
      <group
        ref={guideRootRef}
        name="exploded-joint-guides"
        visible={showConnectionLines && explodeFactor > 0.025}
        userData={{ excludeFromExport: true }}
      >
        {lineObjects.map(({ key, line }) => (
          <primitive
            key={key}
            object={line}
            ref={(el: THREE.Line | null) => {
              if (el) lineRefs.current.set(key, el);
              else lineRefs.current.delete(key);
            }}
          />
        ))}
        {jointInstances.map((inst) => {
          const isSelected = selectedJointId === inst.joint.id;
          const dotColor = isSelected ? '#2563eb' : '#f59e0b';
          const r = isSelected ? 0.95 : 0.65;
          return (
            <group key={`dots-${inst.key}`}>
              <mesh
                ref={(el) => {
                  if (el) socketARefs.current.set(inst.key, el);
                  else socketARefs.current.delete(inst.key);
                }}
              >
                <sphereGeometry args={[r, 10, 10]} />
                <meshBasicMaterial color={dotColor} depthTest={false} transparent opacity={0.9} />
              </mesh>
              <mesh
                ref={(el) => {
                  if (el) socketBRefs.current.set(inst.key, el);
                  else socketBRefs.current.delete(inst.key);
                }}
              >
                <sphereGeometry args={[r, 10, 10]} />
                <meshBasicMaterial color={dotColor} depthTest={false} transparent opacity={0.9} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Fastener hardware markers floating cleanly at each seam midpoint */}
      {fastenersVisible && jointInstances.map((inst) => {
        const isSelected = selectedJointId === inst.joint.id;
        return (
          <group
            key={`fastener-${inst.key}`}
            ref={(el) => {
              if (el) fastenerGroupRefs.current.set(inst.key, el);
              else fastenerGroupRefs.current.delete(inst.key);
            }}
            onClick={onJointClick ? (e) => {
              e.stopPropagation();
              onJointClick(inst.joint.id, e);
            } : undefined}
          >
            <FastenerMarker joint={inst.joint} highlighted={isSelected} />
          </group>
        );
      })}

      {/* Floating callout badge for the currently selected joint during exploded view */}
      {showJointLabels && selectedJointId && jointInstances
        .filter((inst) => inst.joint.id === selectedJointId && inst.isPrimaryAnchor)
        .map((inst) => {
          const preset = getFastenerPreset(inst.joint.fastener);
          return (
            <group
              key={`lbl-${inst.key}`}
              ref={(el) => {
                if (el) labelGroupRefs.current.set(inst.key, el);
                else labelGroupRefs.current.delete(inst.key);
              }}
              visible={false}
              userData={{ excludeFromExport: true }}
            >
              <Html center distanceFactor={280} zIndexRange={[20, 0]}>
                <div className="pointer-events-none whitespace-nowrap rounded-md border border-blue-200 bg-white/95 px-2 py-1 text-[10px] font-semibold text-slate-800 shadow-md backdrop-blur">
                  <span className="text-blue-700">{inst.joint.quantity}× {preset.shortName}</span>
                  <span className="mx-1 text-slate-300">·</span>
                  <span>{inst.partA.name} ↔ {inst.partB.name}</span>
                </div>
              </Html>
            </group>
          );
        })}
    </group>
  );
}

export default CustomFurnitureMesh;
