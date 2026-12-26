import { type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { FurnitureItem } from '../../types/domain';
import { isPartitionItem, isSolidCuttablePartition } from '../../utils/architecture';
import { computeSpecBounds } from '../../utils/customFurniture';
import { mixHexColors } from '../../utils/palettes';
import { normalizeRotation } from '../../utils/rotation';
import { getContrastColor, SVG_FONT, type RoomVisual2D } from './room2dHelpers';

interface FurnitureLayer2DProps {
  furniture: FurnitureItem[];
  roomVisuals: RoomVisual2D[];
  selectedId: string | number | null;
  selectedIds: Array<string | number>;
  measureMode: boolean;
  pendingItemId: string | number | null;
  collidingIds: Set<string | number>;
  shadowsEnabled: boolean;
  isEvening: boolean;
  showDimensions: boolean;
  underlayTool: string;
  onItemClick: (e: ReactMouseEvent<SVGElement>, item: FurnitureItem) => void;
  onItemPointerDown: (e: ReactPointerEvent<SVGElement>, item: FurnitureItem) => void;
}

export function FurnitureLayer2D({
  furniture,
  roomVisuals,
  selectedId,
  selectedIds,
  measureMode,
  pendingItemId,
  collidingIds,
  shadowsEnabled,
  isEvening,
  showDimensions,
  underlayTool,
  onItemClick,
  onItemPointerDown,
}: FurnitureLayer2DProps) {
  return (
    <g pointerEvents={underlayTool !== 'none' ? 'none' : undefined}>
      {furniture.map((item) => {
        const yaw = normalizeRotation(item.rotation).y;
        const isSelected = selectedIds.includes(item.id) || item.id === selectedId;
        const isPending = measureMode && pendingItemId === item.id;
        const isColliding = collidingIds.has(item.id);

        let itemFill = item.color;
        if (isSolidCuttablePartition(item) && item.matchRoomWall !== false) {
          const icx = item.x + item.width / 2;
          const icy = item.y + item.depth / 2;
          const hostVis = roomVisuals.find(
            (rv) => icx >= rv.room.x && icx <= rv.room.x + rv.room.width && icy >= rv.room.y && icy <= rv.room.y + rv.room.depth
          ) || roomVisuals[0];
          if (hostVis) {
            itemFill = mixHexColors(hostVis.surface.wallColor, '#94a3b8', 0.25);
          }
        }

        const isGlassPart = item.type === 'glass-partition' || item.type === 'shower-cabin';
        const isSlatPart = item.type === 'slat-partition';
        const isNarrowPart = isPartitionItem(item);
        const isCustomModel = item.type === 'custom-model';
        const isCircular2D =
          item.type === 'round-table' ||
          item.type === 'round-rug' ||
          item.type === 'pouf' ||
          item.type === 'plant' ||
          item.type === 'tall-plant' ||
          item.type === 'vase' ||
          item.type === 'floor-lamp' ||
          item.type === 'tripod-lamp' ||
          item.type === 'table-lamp' ||
          item.type === 'chandelier' ||
          item.type === 'coat-rack' ||
          item.type === 'bar-stool' ||
          item.type === 'oval-table';
        const textColor = isGlassPart ? '#1e293b' : getContrastColor(itemFill);
        const strokeHex = isColliding
          ? '#dc3545'
          : isPending
            ? '#fd7e14'
            : isSelected
              ? '#0d6efd'
              : isGlassPart
                ? (item.color || '#2b3036')
                : '#334155';
        const strokeW = isColliding ? 4 : isPending ? 4 : isSelected ? 3 : (isGlassPart ? 2.2 : 1.2);
        const dash = isColliding ? '7 3' : isPending ? '8 4' : undefined;
        const shadowFilter = shadowsEnabled && !isNarrowPart
          ? (isEvening ? 'url(#furnitureShadowEvening)' : 'url(#furnitureShadowDay)')
          : undefined;

        return (
          <g
            key={item.id}
            data-furniture-id={item.id}
            data-colliding={isColliding ? 'true' : undefined}
            className={isColliding ? 'room-item is-colliding' : 'room-item'}
            transform={`translate(${item.x}, ${item.y}) rotate(${yaw}, ${item.width / 2}, ${item.depth / 2})`}
            onClick={(e) => onItemClick(e, item)}
            style={{ cursor: 'pointer' }}
          >
            {isCircular2D ? (
              <ellipse
                cx={item.width / 2}
                cy={item.depth / 2}
                rx={item.width / 2}
                ry={item.depth / 2}
                fill={itemFill}
                stroke={strokeHex}
                strokeWidth={strokeW}
                strokeDasharray={dash}
                filter={shadowFilter}
                onPointerDown={(e) => onItemPointerDown(e, item)}
              />
            ) : (
              <rect
                x="0"
                y="0"
                width={item.width}
                height={item.depth}
                fill={isGlassPart ? '#d4ecf9' : itemFill}
                fillOpacity={isGlassPart ? 0.62 : 1}
                stroke={strokeHex}
                strokeWidth={strokeW}
                strokeDasharray={dash}
                strokeLinejoin="round"
                rx={item.type === 'bathtub' ? 14 : item.type === 'pet-bed' ? 12 : isNarrowPart ? 1.5 : 4}
                filter={shadowFilter}
                onPointerDown={(e) => onItemPointerDown(e, item)}
              />
            )}

            {item.type === 'stove' && (
              <g pointerEvents="none" opacity={0.65}>
                {[
                  [item.width * 0.28, item.depth * 0.3],
                  [item.width * 0.72, item.depth * 0.3],
                  [item.width * 0.28, item.depth * 0.7],
                  [item.width * 0.72, item.depth * 0.7],
                ].map(([cx, cy], idx) => (
                  <circle key={idx} cx={cx} cy={cy} r={Math.min(item.width, item.depth) * 0.14} fill="none" stroke={textColor} strokeWidth={1.6} />
                ))}
              </g>
            )}

            {(item.type === 'kitchen-sink' || item.type === 'bathroom-vanity') && (
              <rect
                x={item.width * 0.22}
                y={item.depth * 0.18}
                width={item.width * 0.56}
                height={item.depth * 0.64}
                rx={5}
                fill="none"
                stroke={textColor}
                strokeOpacity={0.55}
                strokeWidth={1.4}
                pointerEvents="none"
              />
            )}

            {item.type === 'bathtub' && (
              <rect
                x={8}
                y={8}
                width={Math.max(8, item.width - 16)}
                height={Math.max(8, item.depth - 16)}
                rx={12}
                fill="#e0f2fe"
                fillOpacity={0.55}
                stroke="#64748b"
                strokeWidth={1.2}
                pointerEvents="none"
              />
            )}

            {item.type === 'piano' && (
              <rect
                x={item.width * 0.06}
                y={item.depth * 0.66}
                width={item.width * 0.88}
                height={item.depth * 0.26}
                rx={1}
                fill="#f8fafc"
                stroke="#334155"
                strokeWidth={1}
                pointerEvents="none"
              />
            )}

            {isSlatPart && (
              <g pointerEvents="none">
                {Array.from({ length: Math.max(4, Math.floor(item.width / 12)) }).map((_, idx, arr) => {
                  const sx = ((idx + 0.5) * item.width) / arr.length;
                  return (
                    <line
                      key={idx}
                      x1={sx}
                      y1={1.5}
                      x2={sx}
                      y2={Math.max(2, item.depth - 1.5)}
                      stroke="#292524"
                      strokeOpacity="0.45"
                      strokeWidth={1.6}
                    />
                  );
                })}
              </g>
            )}

            {isGlassPart && (
              <line
                x1={2}
                y1={item.depth / 2}
                x2={Math.max(2, item.width - 2)}
                y2={item.depth / 2}
                stroke="#0284c7"
                strokeWidth={1.4}
                strokeDasharray="6 3"
                pointerEvents="none"
              />
            )}

            {isCustomModel && item.width >= 20 && item.depth >= 20 && (
              <rect
                x={3}
                y={3}
                width={Math.max(2, item.width - 6)}
                height={Math.max(2, item.depth - 6)}
                fill="none"
                stroke={textColor}
                strokeOpacity={0.35}
                strokeWidth={1}
                strokeDasharray="4 2"
                rx={2}
                pointerEvents="none"
              />
            )}

            {item.customBuild && item.customBuild.parts.length > 0 && (() => {
              const specBounds = computeSpecBounds(item.customBuild.parts);
              const sx = specBounds.width > 0 ? item.width / specBounds.width : 1;
              const sz = specBounds.depth > 0 ? item.depth / specBounds.depth : 1;
              return (
                <g pointerEvents="none">
                  {item.customBuild.parts.map((part) => {
                    const pw = Math.max(1.5, part.width * sx);
                    const pd = Math.max(1.5, part.depth * sz);
                    const px = (part.x - specBounds.minX) * sx - pw / 2;
                    const py = (part.z - specBounds.minZ) * sz - pd / 2;
                    return part.shape === 'cylinder' ? (
                      <circle
                        key={part.id}
                        cx={px + pw / 2}
                        cy={py + pd / 2}
                        r={Math.min(pw, pd) / 2}
                        fill={part.color}
                        fillOpacity={0.85}
                        stroke="#1e293b"
                        strokeOpacity={0.4}
                        strokeWidth={0.8}
                      />
                    ) : (
                      <rect
                        key={part.id}
                        x={px}
                        y={py}
                        width={pw}
                        height={pd}
                        fill={part.color}
                        fillOpacity={0.78}
                        stroke="#1e293b"
                        strokeOpacity={0.38}
                        strokeWidth={0.8}
                      />
                    );
                  })}
                </g>
              );
            })()}

            {isColliding && (
              <rect
                x="0"
                y="0"
                width={item.width}
                height={item.depth}
                fill="#dc3545"
                fillOpacity="0.22"
                stroke="none"
                rx="4"
                pointerEvents="none"
              />
            )}

            {!isNarrowPart && (
              <>
                <text
                  x={item.width / 2}
                  y={item.depth / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={textColor}
                  fontSize="12"
                  fontWeight="bold"
                  style={{ pointerEvents: 'none' }}
                >
                  {item.name}
                </text>

                <text
                  x={item.width / 2}
                  y={item.depth - 5}
                  textAnchor="middle"
                  fill={textColor}
                  fontSize="10"
                  style={{ pointerEvents: 'none' }}
                >
                  {item.width}×{item.depth}
                </text>
              </>
            )}

            {isNarrowPart && isSelected && (
              <text
                x={item.width / 2}
                y={-8}
                textAnchor="middle"
                fill="#0d6efd"
                fontSize="10"
                fontWeight="700"
                fontFamily={SVG_FONT}
                style={{ pointerEvents: 'none' }}
              >
                {item.name} · {item.width} cm
              </text>
            )}

            {isSelected && showDimensions && !isColliding && (() => {
              const offset = 14;
              const tick = 4;
              const fmt = (v: number) => `${Math.round(v)} cm`;
              const wText = `W ${fmt(item.width)}`;
              const dText = `D ${fmt(item.depth)}`;
              const hText = `H ${fmt(item.height)}`;
              const badgeH = 15;
              const wBadgeW = Math.max(44, wText.length * 6.2 + 10);
              const dBadgeW = Math.max(44, dText.length * 6.2 + 10);
              const hBadgeW = Math.max(44, hText.length * 6.2 + 10);

              return (
                <g className="item-dimensions-2d" pointerEvents="none">
                  <line x1={0} y1={item.depth + 2} x2={0} y2={item.depth + offset + tick} stroke="#0d6efd" strokeWidth="1" strokeOpacity="0.65" />
                  <line x1={item.width} y1={item.depth + 2} x2={item.width} y2={item.depth + offset + tick} stroke="#0d6efd" strokeWidth="1" strokeOpacity="0.65" />
                  <line x1={0} y1={item.depth + offset} x2={item.width} y2={item.depth + offset} stroke="#0d6efd" strokeWidth="1.5" />
                  <line x1={0} y1={item.depth + offset - tick} x2={0} y2={item.depth + offset + tick} stroke="#0d6efd" strokeWidth="1.5" />
                  <line x1={item.width} y1={item.depth + offset - tick} x2={item.width} y2={item.depth + offset + tick} stroke="#0d6efd" strokeWidth="1.5" />
                  <rect x={item.width / 2 - wBadgeW / 2} y={item.depth + offset - badgeH / 2} width={wBadgeW} height={badgeH} rx="4" fill="#0d6efd" />
                  <text x={item.width / 2} y={item.depth + offset + 0.5} textAnchor="middle" dominantBaseline="central" fill="#ffffff" fontSize="9.5" fontWeight="700" fontFamily={SVG_FONT}>
                    {wText}
                  </text>

                  <line x1={item.width + 2} y1={0} x2={item.width + offset + tick} y2={0} stroke="#0d6efd" strokeWidth="1" strokeOpacity="0.65" />
                  <line x1={item.width + 2} y1={item.depth} x2={item.width + offset + tick} y2={item.depth} stroke="#0d6efd" strokeWidth="1" strokeOpacity="0.65" />
                  <line x1={item.width + offset} y1={0} x2={item.width + offset} y2={item.depth} stroke="#0d6efd" strokeWidth="1.5" />
                  <line x1={item.width + offset - tick} y1={0} x2={item.width + offset + tick} y2={0} stroke="#0d6efd" strokeWidth="1.5" />
                  <line x1={item.width + offset - tick} y1={item.depth} x2={item.width + offset + tick} y2={item.depth} stroke="#0d6efd" strokeWidth="1.5" />
                  <rect x={item.width + offset - dBadgeW / 2} y={item.depth / 2 - badgeH / 2} width={dBadgeW} height={badgeH} rx="4" fill="#0d6efd" />
                  <text x={item.width + offset} y={item.depth / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fill="#ffffff" fontSize="9.5" fontWeight="700" fontFamily={SVG_FONT}>
                    {dText}
                  </text>

                  <rect x={item.width / 2 - hBadgeW / 2} y={-offset - badgeH / 2} width={hBadgeW} height={badgeH} rx="4" fill="#1e293b" />
                  <text x={item.width / 2} y={-offset + 0.5} textAnchor="middle" dominantBaseline="central" fill="#ffffff" fontSize="9.5" fontWeight="700" fontFamily={SVG_FONT}>
                    {hText}
                  </text>
                </g>
              );
            })()}
          </g>
        );
      })}
    </g>
  );
}
