import { Html, Line } from '@react-three/drei';
import type { FurnitureItem, LightingMode } from '../../types/domain';

interface FurnitureDimensionCalloutsProps {
  item: FurnitureItem;
  lightingMode: LightingMode;
}

export function FurnitureDimensionCallouts({
  item,
  lightingMode,
}: FurnitureDimensionCalloutsProps) {
  const halfW = item.width / 2;
  const halfD = item.depth / 2;
  const h = item.height;
  const offset = Math.max(14, Math.min(26, Math.max(item.width, item.depth) * 0.14));
  const tick = 5;
  const lineColor = lightingMode === 'evening' ? '#7ab3ff' : '#0d6efd';
  const extColor = lightingMode === 'evening' ? '#6b94cc' : '#6c9be6';
  const fmt = (val: number) => `${Math.round(val)} cm`;
  const wZ = halfD + offset;
  const dX = halfW + offset;
  const hX = halfW + offset * 0.72;
  const hZ = -halfD - offset * 0.72;

  return (
    <group name="furniture-dimensions" userData={{ excludeFromExport: true }}>
      <Line points={[[-halfW, 2, wZ], [halfW, 2, wZ]]} color={lineColor} lineWidth={1.6} />
      <Line points={[[-halfW, 2, halfD], [-halfW, 2, wZ + tick]]} color={extColor} lineWidth={1} />
      <Line points={[[halfW, 2, halfD], [halfW, 2, wZ + tick]]} color={extColor} lineWidth={1} />
      <Line points={[[-halfW, 2, wZ - tick], [-halfW, 2, wZ + tick]]} color={lineColor} lineWidth={1.6} />
      <Line points={[[halfW, 2, wZ - tick], [halfW, 2, wZ + tick]]} color={lineColor} lineWidth={1.6} />
      <Html position={[0, 4, wZ]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <span className="dim-badge-3d">W {fmt(item.width)}</span>
      </Html>

      <Line points={[[dX, 2, -halfD], [dX, 2, halfD]]} color={lineColor} lineWidth={1.6} />
      <Line points={[[halfW, 2, -halfD], [dX + tick, 2, -halfD]]} color={extColor} lineWidth={1} />
      <Line points={[[halfW, 2, halfD], [dX + tick, 2, halfD]]} color={extColor} lineWidth={1} />
      <Line points={[[dX - tick, 2, -halfD], [dX + tick, 2, -halfD]]} color={lineColor} lineWidth={1.6} />
      <Line points={[[dX - tick, 2, halfD], [dX + tick, 2, halfD]]} color={lineColor} lineWidth={1.6} />
      <Html position={[dX, 4, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <span className="dim-badge-3d">D {fmt(item.depth)}</span>
      </Html>

      <Line points={[[hX, 0, hZ], [hX, h, hZ]]} color={lineColor} lineWidth={1.6} />
      <Line points={[[halfW, 0, -halfD], [hX + tick * 0.7, 0, hZ - tick * 0.7]]} color={extColor} lineWidth={1} />
      <Line points={[[halfW, h, -halfD], [hX + tick * 0.7, h, hZ - tick * 0.7]]} color={extColor} lineWidth={1} />
      <Line points={[[hX - tick, 0, hZ], [hX + tick, 0, hZ]]} color={lineColor} lineWidth={1.6} />
      <Line points={[[hX - tick, h, hZ], [hX + tick, h, hZ]]} color={lineColor} lineWidth={1.6} />
      <Html position={[hX, h / 2, hZ]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <span className="dim-badge-3d is-height">H {fmt(item.height)}</span>
      </Html>
    </group>
  );
}
