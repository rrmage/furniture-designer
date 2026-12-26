import { type MutableRefObject } from 'react';
import type { RoomBounds } from '../../types/domain';
import type { WallSegment } from '../../utils/architecture';
import { getLabelScale, SVG_FONT, type RoomVisual2D } from './room2dHelpers';

export function RoomFloorPatterns2D({ roomVisuals }: { roomVisuals: RoomVisual2D[] }) {
  return (
    <>
      {roomVisuals.map(({ room, surface, customFloorEntry, builtInFloorDataUrl }) => {
        if (customFloorEntry) {
          const size = Math.max(40, Math.round(480 / Math.max(1, surface.floorTextureRepeat)));
          return (
            <pattern
              key={`pat-${room.id}`}
              id={`floor-custom-${room.id}`}
              width={size}
              height={size}
              patternUnits="userSpaceOnUse"
            >
              <image
                href={customFloorEntry.dataUrl}
                width={size}
                height={size}
                preserveAspectRatio="xMidYMid slice"
              />
            </pattern>
          );
        }
        if (builtInFloorDataUrl) {
          const size = Math.max(48, Math.round(420 / Math.max(1, surface.floorTextureRepeat)));
          return (
            <pattern
              key={`pat-${room.id}`}
              id={`floor-builtin-${room.id}`}
              width={size}
              height={size}
              patternUnits="userSpaceOnUse"
            >
              <image
                href={builtInFloorDataUrl}
                width={size}
                height={size}
                preserveAspectRatio="xMidYMid slice"
              />
            </pattern>
          );
        }
        return null;
      })}
    </>
  );
}

interface RoomShellLayer2DProps {
  roomVisuals: RoomVisual2D[];
  sharedDividingWalls: WallSegment[];
  activeRoomId: string | null;
  viewBounds: RoomBounds;
  isEvening: boolean;
  underlayVisible: boolean;
  underlayTool: string;
  measureMode: boolean;
  suppressClickRef: MutableRefObject<boolean>;
  onSelectRoom: (id: string) => void;
}

export function RoomShellLayer2D({
  roomVisuals,
  sharedDividingWalls,
  activeRoomId,
  viewBounds,
  isEvening,
  underlayVisible,
  underlayTool,
  measureMode,
  suppressClickRef,
  onSelectRoom,
}: RoomShellLayer2DProps) {
  const roomCount = roomVisuals.length;

  return (
    <g
      className="rooms-layer"
      pointerEvents={underlayTool !== 'none' ? 'none' : undefined}
    >
      {roomVisuals.map(({ room, customFloorEntry, builtInFloorDataUrl, floor2D, wallBorderColor }) => {
        const isActive = room.id === activeRoomId;
        const labelScale = getLabelScale(viewBounds);
        const labelText = roomCount > 1
          ? `${room.name} · ${room.width}×${room.depth}`
          : room.name;
        const pad = 7 * labelScale;
        const pillHeight = 20 * labelScale;
        const pillWidth = Math.min(
          Math.max(40 * labelScale, room.width - pad * 2),
          labelText.length * 6.2 * labelScale + pad * 2
        );

        return (
          <g
            key={room.id}
            className={isActive ? 'room-floor is-active' : 'room-floor'}
            data-room-id={room.id}
            data-active={isActive ? 'true' : undefined}
          >
            <rect
              x={room.x}
              y={room.y}
              width={room.width}
              height={room.depth}
              fill={customFloorEntry ? `url(#floor-custom-${room.id})` : floor2D}
              fillOpacity={underlayVisible ? 0.34 : 1}
              onClick={(e) => {
                if (measureMode || underlayTool !== 'none') return;
                e.stopPropagation();
                if (suppressClickRef.current) {
                  suppressClickRef.current = false;
                  return;
                }
                onSelectRoom(room.id);
              }}
            />
            {!customFloorEntry && builtInFloorDataUrl && (
              <rect
                x={room.x}
                y={room.y}
                width={room.width}
                height={room.depth}
                fill={`url(#floor-builtin-${room.id})`}
                opacity={isEvening ? (underlayVisible ? 0.2 : 0.45) : (underlayVisible ? 0.28 : 0.72)}
                style={{ mixBlendMode: 'multiply' }}
                pointerEvents="none"
              />
            )}
            {isEvening && (
              <rect
                x={room.x}
                y={room.y}
                width={room.width}
                height={room.depth}
                fill="url(#eveningRoomGlow)"
                pointerEvents="none"
              />
            )}
            <rect
              x={room.x}
              y={room.y}
              width={room.width}
              height={room.depth}
              fill="url(#gridLarge)"
              pointerEvents="none"
            />
            {isActive && roomCount > 1 && (
              <rect
                x={room.x + 2}
                y={room.y + 2}
                width={Math.max(0, room.width - 4)}
                height={Math.max(0, room.depth - 4)}
                fill="none"
                stroke="#0d6efd"
                strokeOpacity="0.35"
                strokeWidth="1.5"
                strokeDasharray="8 5"
                pointerEvents="none"
              />
            )}
            <rect
              x={room.x}
              y={room.y}
              width={room.width}
              height={room.depth}
              fill="none"
              stroke={isActive && roomCount > 1 ? '#0d6efd' : wallBorderColor}
              strokeWidth={3.5}
              pointerEvents="none"
              data-room-border={room.id}
            />
            <g pointerEvents="none" className="room-label" data-room-label={room.id}>
              <rect
                x={room.x + pad}
                y={room.y + pad}
                width={pillWidth}
                height={pillHeight}
                rx={5 * labelScale}
                fill="#ffffff"
                fillOpacity="0.88"
                stroke={isActive && roomCount > 1 ? '#0d6efd' : '#c8cdd3'}
                strokeWidth={labelScale}
              />
              <text
                x={room.x + pad * 2}
                y={room.y + pad + 10.5 * labelScale}
                fill={isActive && roomCount > 1 ? '#0d6efd' : '#495057'}
                fontSize={11 * labelScale}
                fontWeight="700"
                fontFamily={SVG_FONT}
              >
                {labelText}
              </text>
            </g>
          </g>
        );
      })}

      {sharedDividingWalls.map((seg) => (
        <line
          key={seg.key}
          x1={seg.axis === 'h' ? seg.start : seg.coord}
          y1={seg.axis === 'h' ? seg.coord : seg.start}
          x2={seg.axis === 'h' ? seg.end : seg.coord}
          y2={seg.axis === 'h' ? seg.coord : seg.end}
          stroke="#334155"
          strokeWidth={5}
          strokeLinecap="square"
          pointerEvents="none"
        />
      ))}
    </g>
  );
}
