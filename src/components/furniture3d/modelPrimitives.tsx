import { type ReactElement } from 'react';
import { type ThreeEvent } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import type { FurnitureItem, LightingMode } from '../../types/domain';

export interface FurnitureModelContext {
  item: FurnitureItem;
  mainMaterial: ReactElement;
  isRealistic: boolean;
  isColliding: boolean;
  hovered: boolean;
  isSelected: boolean;
  lightingMode: LightingMode;
  onPointerDown: (e: ThreeEvent<PointerEvent>) => void;
}

export const renderModelBox = (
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
