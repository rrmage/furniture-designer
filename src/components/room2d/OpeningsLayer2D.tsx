import { type PointerEvent as ReactPointerEvent } from 'react';
import type { ArchitecturalOpening, FurnitureItem, Room } from '../../types/domain';
import { resolveOpeningTransform } from '../../utils/architecture';
import { SVG_FONT } from './room2dHelpers';

interface OpeningsLayer2DProps {
  openings: ArchitecturalOpening[];
  rooms: Room[];
  furniture: FurnitureItem[];
  selectedOpeningId: string | number | null;
  measureMode: boolean;
  showDimensions: boolean;
  underlayTool: string;
  onSelectOpening: (id: string | number) => void;
  onOpeningPointerDown: (e: ReactPointerEvent<SVGElement>, opening: ArchitecturalOpening) => void;
}

export function OpeningsLayer2D({
  openings,
  rooms,
  furniture,
  selectedOpeningId,
  measureMode,
  showDimensions,
  underlayTool,
  onSelectOpening,
  onOpeningPointerDown,
}: OpeningsLayer2DProps) {
  return (
    <g className="openings-layer" pointerEvents={underlayTool !== 'none' ? 'none' : undefined}>
      {openings.map((op) => {
        const tr = resolveOpeningTransform(op, rooms, furniture);
        if (!tr) return null;
        const w = tr.width;
        const maskD = Math.max(8, tr.thickness);
        const isSelected = op.id === selectedOpeningId;
        const strokeColor = isSelected ? '#0d6efd' : '#1e293b';
        const openDeg = Math.max(12, Math.min(110, Number(op.openAngle) || 65));
        const openRad = (openDeg * Math.PI) / 180;
        const zSign = tr.inwardLocalZ;

        const renderLeaf2D = (hx: number, radius: number, hingeLeft: boolean) => {
          const dirX = hingeLeft ? 1 : -1;
          const tipX = hx + dirX * radius * Math.cos(openRad);
          const tipY = zSign * radius * Math.sin(openRad);
          const sweepFlag = (hingeLeft ? 1 : -1) * zSign > 0 ? 1 : 0;
          return (
            <g pointerEvents="none">
              <path
                d={`M ${hx + dirX * radius} 0 A ${radius} ${radius} 0 0 ${sweepFlag} ${tipX} ${tipY}`}
                fill="none"
                stroke={isSelected ? '#0d6efd' : '#64748b'}
                strokeWidth={1.3}
                strokeDasharray="4 3"
              />
              <line
                x1={hx}
                y1={0}
                x2={tipX}
                y2={tipY}
                stroke={op.leafColor || '#b45309'}
                strokeWidth={3.5}
                strokeLinecap="round"
              />
              <line
                x1={hx}
                y1={0}
                x2={tipX}
                y2={tipY}
                stroke={strokeColor}
                strokeWidth={1}
                strokeLinecap="round"
              />
            </g>
          );
        };

        return (
          <g
            key={op.id}
            data-opening-id={op.id}
            transform={`translate(${tr.centerX}, ${tr.centerY}) rotate(${tr.angleDeg})`}
            onPointerDown={(e) => onOpeningPointerDown(e, op)}
            onClick={(e) => {
              e.stopPropagation();
              if (!measureMode) onSelectOpening(op.id);
            }}
            style={{ cursor: measureMode ? 'default' : 'grab' }}
          >
            <rect
              x={-w / 2 - 4}
              y={-Math.max(14, maskD)}
              width={w + 8}
              height={Math.max(28, maskD * 2)}
              fill="transparent"
            />

            <rect
              x={-w / 2}
              y={-maskD / 2 + 1}
              width={w}
              height={maskD - 2}
              fill="#ffffff"
              fillOpacity={0.92}
              stroke="none"
            />

            <line x1={-w / 2} y1={-maskD / 2} x2={-w / 2} y2={maskD / 2} stroke={strokeColor} strokeWidth={2.5} />
            <line x1={w / 2} y1={-maskD / 2} x2={w / 2} y2={maskD / 2} stroke={strokeColor} strokeWidth={2.5} />

            {op.kind === 'door' && renderLeaf2D(op.hinge === 'right' ? w / 2 : -w / 2, w, op.hinge !== 'right')}

            {op.kind === 'double-door' && (
              <>
                {renderLeaf2D(-w / 2, w / 2, true)}
                {renderLeaf2D(w / 2, w / 2, false)}
              </>
            )}

            {op.kind === 'sliding-door' && (
              <g pointerEvents="none">
                <rect x={-w / 2} y={-2.5} width={w * 0.54} height={2.5} fill="#0284c7" fillOpacity={0.5} stroke={strokeColor} strokeWidth={1} />
                <rect x={-w * 0.04} y={0.5} width={w * 0.54} height={2.5} fill="#38bdf8" fillOpacity={0.65} stroke={strokeColor} strokeWidth={1} />
              </g>
            )}

            {op.kind === 'opening' && (
              <g pointerEvents="none">
                <line x1={-w / 2} y1={-maskD / 2 + 1} x2={w / 2} y2={-maskD / 2 + 1} stroke={strokeColor} strokeWidth={1.2} strokeDasharray="4 3" />
                <line x1={-w / 2} y1={maskD / 2 - 1} x2={w / 2} y2={maskD / 2 - 1} stroke={strokeColor} strokeWidth={1.2} strokeDasharray="4 3" />
              </g>
            )}

            {(op.kind === 'window' || op.kind === 'window-wide') && (
              <g pointerEvents="none">
                <rect
                  x={-w / 2}
                  y={-maskD / 2 + 1}
                  width={w}
                  height={maskD - 2}
                  fill="#e0f2fe"
                  stroke={strokeColor}
                  strokeWidth={1.6}
                />
                <line x1={-w / 2} y1={0} x2={w / 2} y2={0} stroke="#0284c7" strokeWidth={1.8} />
              </g>
            )}

            {isSelected && (
              <g pointerEvents="none">
                <rect
                  x={-w / 2 - 3}
                  y={-maskD / 2 - 3}
                  width={w + 6}
                  height={maskD + 6}
                  fill="none"
                  stroke="#0d6efd"
                  strokeWidth={1.8}
                  strokeDasharray="5 3"
                  rx={2}
                />
                {showDimensions && (
                  <g transform={`translate(0, ${-maskD / 2 - 13})`}>
                    <rect x={-32} y={-8} width={64} height={15} rx={4} fill="#0d6efd" />
                    <text
                      x={0}
                      y={0.5}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#ffffff"
                      fontSize="9.5"
                      fontWeight="700"
                      fontFamily={SVG_FONT}
                    >
                      {Math.round(w)}×{Math.round(tr.height)}
                    </text>
                  </g>
                )}
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}
