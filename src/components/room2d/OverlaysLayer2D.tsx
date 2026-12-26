import type {
  CalibrationPoints,
  Point2D,
  RoomBounds,
  SnapTraceResult,
  UnderlayTool,
} from '../../types/domain';
import type { DragCollisionsResult } from '../../utils/collisions';
import type { ErgonomicsReport } from '../../utils/ergonomics';
import { formatDistance } from '../../utils/measure';
import type { SnapGuide } from '../../utils/snapping';
import {
  estimateLabelWidth,
  GAP_COLOR,
  getLabelScale,
  OVERLAP_COLOR,
  RULER_COLOR,
  SNAP_GUIDE_COLORS,
  SVG_FONT,
  type MeasurementGraphicData,
  type RulerDraft,
} from './room2dHelpers';

function MeasurementGraphic({ result, bounds }: { result: MeasurementGraphicData | null; bounds: RoomBounds }) {
  if (!result) return null;

  const scale = getLabelScale(bounds);
  const { a, b, distance, overlap, type } = result;
  const color = type === 'ruler' ? RULER_COLOR : overlap ? OVERLAP_COLOR : GAP_COLOR;
  const label = overlap ? 'Overlap' : formatDistance(distance);

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);

  const ux = len > 0.001 ? dx / len : 1;
  const uy = len > 0.001 ? dy / len : 0;
  let nx = -uy;
  let ny = ux;
  if (Math.abs(uy) < 0.7) {
    if (ny > 0) {
      nx = -nx;
      ny = -ny;
    }
  } else if (nx < 0) {
    nx = -nx;
    ny = -ny;
  }

  const cap = 4.5;
  const capStart = { x1: a.x + nx * cap, y1: a.y + ny * cap, x2: a.x - nx * cap, y2: a.y - ny * cap };
  const capEnd = { x1: b.x + nx * cap, y1: b.y + ny * cap, x2: b.x - nx * cap, y2: b.y - ny * cap };

  const labelW = estimateLabelWidth(label) * scale;
  const labelH = 20 * scale;
  const showLine = !overlap && len > 2;
  const labelOffset = (showLine ? 16 : 15) * scale;

  let lx = (a.x + b.x) / 2 + (len > 2 ? nx * labelOffset : 0);
  let ly = (a.y + b.y) / 2 + (len > 2 ? ny * labelOffset : -labelOffset);
  const left = bounds.minX;
  const top = bounds.minY;
  const right = bounds.minX + bounds.width;
  const bottom = bounds.minY + bounds.depth;
  const minLx = left + labelW / 2 + 3;
  const maxLx = right - labelW / 2 - 3;
  const minLy = top + labelH / 2 + 3;
  const maxLy = bottom - labelH / 2 - 3;
  lx = maxLx >= minLx ? Math.max(minLx, Math.min(maxLx, lx)) : (left + right) / 2;
  ly = maxLy >= minLy ? Math.max(minLy, Math.min(maxLy, ly)) : (top + bottom) / 2;

  return (
    <g pointerEvents="none">
      <line
        x1={a.x} y1={a.y} x2={b.x} y2={b.y}
        stroke="#ffffff" strokeWidth={5.5} strokeLinecap="round" opacity={0.85}
      />
      <line
        x1={a.x} y1={a.y} x2={b.x} y2={b.y}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeDasharray={overlap ? '6 4' : undefined}
      />

      {showLine && (
        <>
          <line {...capStart} stroke={color} strokeWidth={2} strokeLinecap="round" />
          <line {...capEnd} stroke={color} strokeWidth={2} strokeLinecap="round" />
          <circle cx={a.x} cy={a.y} r={3} fill={color} stroke="#ffffff" strokeWidth={1} />
          <circle cx={b.x} cy={b.y} r={3} fill={color} stroke="#ffffff" strokeWidth={1} />
        </>
      )}

      {overlap && (
        <>
          <circle cx={a.x} cy={a.y} r={4} fill={color} stroke="#ffffff" strokeWidth={1.5} />
          <circle cx={b.x} cy={b.y} r={4} fill={color} stroke="#ffffff" strokeWidth={1.5} />
        </>
      )}

      <rect
        x={lx - labelW / 2}
        y={ly - labelH / 2}
        width={labelW}
        height={labelH}
        rx={5 * scale}
        fill="#ffffff"
        stroke={color}
        strokeWidth={1.5 * scale}
      />
      <text
        x={lx}
        y={ly + 0.5}
        textAnchor="middle"
        dominantBaseline="central"
        fill={color}
        fontSize={12 * scale}
        fontWeight={700}
        fontFamily={SVG_FONT}
      >
        {label}
      </text>
    </g>
  );
}

export function CollisionsAndGuidesLayer2D({
  collisions,
  activeSnapGuides,
  viewBounds,
}: {
  collisions: DragCollisionsResult;
  activeSnapGuides: SnapGuide[];
  viewBounds: RoomBounds;
}) {
  return (
    <>
      {collisions.pairs.length > 0 && (
        <g className="collision-layer" pointerEvents="none">
          {collisions.pairs.map((pair) => (
            <polygon
              key={`${pair.movingId}-${pair.otherId}`}
              className="collision-area"
              data-moving-id={pair.movingId}
              data-other-id={pair.otherId}
              points={pair.polygon
                .map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`)
                .join(' ')}
              fill="#dc3545"
              fillOpacity="0.28"
              stroke="#b02a37"
              strokeWidth="1.5"
              strokeDasharray="4 2"
              strokeLinejoin="round"
            />
          ))}
        </g>
      )}

      {activeSnapGuides.length > 0 && (
        <g className="smart-snap-layer" pointerEvents="none">
          {activeSnapGuides.map((guide, idx) => {
            const scale = getLabelScale(viewBounds);
            const color = SNAP_GUIDE_COLORS[guide.kind] || '#0891b2';
            const isVertical = guide.axis === 'x';
            const x1 = isVertical ? guide.coord : guide.start;
            const y1 = isVertical ? guide.start : guide.coord;
            const x2 = isVertical ? guide.coord : guide.end;
            const y2 = isVertical ? guide.end : guide.coord;
            const midX = (x1 + x2) / 2;
            const midY = (y1 + y2) / 2;
            const label = guide.label || '';
            const badgeW = Math.max(34, label.length * 6.5 + 10) * scale;
            const badgeH = 15 * scale;
            return (
              <g key={`snap-${guide.axis}-${idx}`}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#ffffff"
                  strokeWidth={3.2 * scale}
                  strokeOpacity={0.85}
                />
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={color}
                  strokeWidth={1.5 * scale}
                  strokeDasharray={guide.kind === 'wall' ? undefined : '5 3'}
                />
                {label && (
                  <g transform={`translate(${midX}, ${midY})`}>
                    <rect
                      x={-badgeW / 2}
                      y={-badgeH / 2}
                      width={badgeW}
                      height={badgeH}
                      rx={3.5 * scale}
                      fill={color}
                    />
                    <text
                      x={0}
                      y={0.5}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#ffffff"
                      fontSize={9 * scale}
                      fontWeight={700}
                      fontFamily={SVG_FONT}
                    >
                      {label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      )}
    </>
  );
}

export function ErgonomicsLayer2D({
  ergonomics,
  viewBounds,
  blockedLabel,
}: {
  ergonomics: ErgonomicsReport | null;
  viewBounds: RoomBounds;
  blockedLabel: string;
}) {
  if (!ergonomics) return null;
  const scale = getLabelScale(viewBounds);

  return (
    <g className="ergonomics-layer" pointerEvents="none">
      {ergonomics.doorZones.map((zone) => {
        const stroke = zone.blocked ? '#dc2626' : '#059669';
        const fill = zone.blocked ? '#ef4444' : '#10b981';
        return (
          <g key={`ergo-door-${zone.openingId}`}>
            {zone.polygons.map((poly, idx) => (
              <polygon
                key={idx}
                points={poly.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
                fill={fill}
                fillOpacity={zone.blocked ? 0.24 : 0.11}
                stroke={stroke}
                strokeWidth={zone.blocked ? 1.8 * scale : 1.1 * scale}
                strokeDasharray={zone.blocked ? '5 3' : '4 3'}
              />
            ))}
            {zone.blocked && (
              <g transform={`translate(${zone.labelAnchor.x}, ${zone.labelAnchor.y})`}>
                <rect
                  x={-28 * scale}
                  y={-8.5 * scale}
                  width={56 * scale}
                  height={17 * scale}
                  rx={4 * scale}
                  fill="#dc2626"
                />
                <text
                  x={0}
                  y={0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#ffffff"
                  fontSize={9.5 * scale}
                  fontWeight={700}
                  fontFamily={SVG_FONT}
                >
                  {blockedLabel}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {ergonomics.walkways.map((seg) => {
        const color = seg.severity === 'error' ? '#dc2626' : '#d97706';
        const midX = (seg.a.x + seg.b.x) / 2;
        const midY = (seg.a.y + seg.b.y) / 2;
        const dx = seg.b.x - seg.a.x;
        const dy = seg.b.y - seg.a.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const cap = 4 * scale;
        const badgeW = estimateLabelWidth(seg.label) * scale * 0.85;
        const badgeH = 16 * scale;
        return (
          <g key={seg.id}>
            <line
              x1={seg.a.x}
              y1={seg.a.y}
              x2={seg.b.x}
              y2={seg.b.y}
              stroke="#ffffff"
              strokeWidth={4.5 * scale}
              strokeOpacity={0.85}
              strokeLinecap="round"
            />
            <line
              x1={seg.a.x}
              y1={seg.a.y}
              x2={seg.b.x}
              y2={seg.b.y}
              stroke={color}
              strokeWidth={1.8 * scale}
              strokeDasharray="4 3"
              strokeLinecap="round"
            />
            <line
              x1={seg.a.x + nx * cap}
              y1={seg.a.y + ny * cap}
              x2={seg.a.x - nx * cap}
              y2={seg.a.y - ny * cap}
              stroke={color}
              strokeWidth={1.6 * scale}
            />
            <line
              x1={seg.b.x + nx * cap}
              y1={seg.b.y + ny * cap}
              x2={seg.b.x - nx * cap}
              y2={seg.b.y - ny * cap}
              stroke={color}
              strokeWidth={1.6 * scale}
            />
            <rect
              x={midX - badgeW / 2}
              y={midY - badgeH / 2}
              width={badgeW}
              height={badgeH}
              rx={4 * scale}
              fill={color}
            />
            <text
              x={midX}
              y={midY + 0.5}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#ffffff"
              fontSize={9.5 * scale}
              fontWeight={700}
              fontFamily={SVG_FONT}
            >
              {seg.label}
            </text>
          </g>
        );
      })}
    </g>
  );
}

export function MeasurementsAndRulerLayer2D({
  resolvedMeasurements,
  draftResult,
  rulerDraft,
  viewBounds,
}: {
  resolvedMeasurements: Array<{ id: string | number; result: MeasurementGraphicData }>;
  draftResult: MeasurementGraphicData | null;
  rulerDraft: RulerDraft | null;
  viewBounds: RoomBounds;
}) {
  return (
    <>
      <g className="measurements-layer">
        {resolvedMeasurements.map(({ id, result }) => (
          <MeasurementGraphic key={id} result={result} bounds={viewBounds} />
        ))}
      </g>

      {draftResult && rulerDraft && (
        <g className="measurement-draft">
          <MeasurementGraphic result={draftResult} bounds={viewBounds} />
          {rulerDraft.snapActive && (
            <circle
              cx={rulerDraft.end.x}
              cy={rulerDraft.end.y}
              r={8}
              fill="none"
              stroke={RULER_COLOR}
              strokeWidth={1.5}
              strokeDasharray="3 2"
              pointerEvents="none"
            />
          )}
        </g>
      )}
    </>
  );
}

export function UnderlayOverlaysLayer2D({
  underlayTool,
  underlayCalibrationPoints,
  calHover,
  traceDraft,
  viewBounds,
  bounds,
  traceOverlapLabel,
  traceMinSizeLabel,
}: {
  underlayTool: UnderlayTool;
  underlayCalibrationPoints: CalibrationPoints | null;
  calHover: Point2D | null;
  traceDraft: SnapTraceResult | null;
  viewBounds: RoomBounds;
  bounds: RoomBounds;
  traceOverlapLabel: string;
  traceMinSizeLabel: (w: number, d: number) => string;
}) {
  return (
    <>
      {underlayTool === 'calibrate' && underlayCalibrationPoints?.p1 && (() => {
        const p1 = underlayCalibrationPoints.p1;
        const p2 = underlayCalibrationPoints.p2 || calHover;
        const scale = getLabelScale(viewBounds);
        const spanCm = p2 ? Math.hypot(p2.x - p1.x, p2.y - p1.y) : 0;
        const midX = p2 ? (p1.x + p2.x) / 2 : p1.x;
        const midY = p2 ? (p1.y + p2.y) / 2 : p1.y;
        const spanLabel = `${Math.round(spanCm)} cm`;
        const pillW = estimateLabelWidth(spanLabel) * scale;
        return (
          <g className="calibration-overlay" pointerEvents="none">
            {p2 && spanCm > 0.5 && (
              <>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="#ffffff"
                  strokeWidth={5 * scale}
                  strokeLinecap="round"
                  opacity={0.85}
                />
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="#1d4ed8"
                  strokeWidth={2.2 * scale}
                  strokeDasharray={underlayCalibrationPoints.p2 ? undefined : '6 4'}
                  strokeLinecap="round"
                />
                <rect
                  x={midX - pillW / 2}
                  y={midY - 10 * scale}
                  width={pillW}
                  height={20 * scale}
                  rx={5 * scale}
                  fill="#1d4ed8"
                />
                <text
                  x={midX}
                  y={midY + 0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#ffffff"
                  fontSize={11.5 * scale}
                  fontWeight={700}
                  fontFamily={SVG_FONT}
                >
                  {spanLabel}
                </text>
              </>
            )}
            <circle cx={p1.x} cy={p1.y} r={5 * scale} fill="#1d4ed8" stroke="#ffffff" strokeWidth={1.8 * scale} />
            <text
              x={p1.x}
              y={p1.y - 11 * scale}
              textAnchor="middle"
              fill="#1d4ed8"
              fontSize={11 * scale}
              fontWeight={800}
              fontFamily={SVG_FONT}
            >
              A
            </text>
            {underlayCalibrationPoints.p2 && (
              <>
                <circle cx={underlayCalibrationPoints.p2.x} cy={underlayCalibrationPoints.p2.y} r={5 * scale} fill="#1d4ed8" stroke="#ffffff" strokeWidth={1.8 * scale} />
                <text
                  x={underlayCalibrationPoints.p2.x}
                  y={underlayCalibrationPoints.p2.y - 11 * scale}
                  textAnchor="middle"
                  fill="#1d4ed8"
                  fontSize={11 * scale}
                  fontWeight={800}
                  fontFamily={SVG_FONT}
                >
                  B
                </text>
              </>
            )}
          </g>
        );
      })()}

      {underlayTool === 'trace-room' && traceDraft && (() => {
        const { rect, tooSmall, overlapsExisting, guides } = traceDraft;
        const scale = getLabelScale(viewBounds);
        const invalid = tooSmall || overlapsExisting;
        const stroke = invalid ? '#dc2626' : '#059669';
        const fill = invalid ? '#ef4444' : '#10b981';
        const dimsLabel = overlapsExisting
          ? traceOverlapLabel
          : tooSmall
            ? traceMinSizeLabel(rect.width, rect.depth)
            : `${rect.width}×${rect.depth} cm`;
        const badgeW = estimateLabelWidth(dimsLabel) * scale;
        return (
          <g className="trace-room-overlay" pointerEvents="none">
            {guides.map((g, idx) => (
              g.axis === 'v' ? (
                <line
                  key={`vg-${idx}`}
                  x1={g.coord}
                  y1={bounds.minY}
                  x2={g.coord}
                  y2={bounds.minY + bounds.depth}
                  stroke="#059669"
                  strokeWidth={1.2 * scale}
                  strokeDasharray="6 4"
                  opacity={0.75}
                />
              ) : (
                <line
                  key={`hg-${idx}`}
                  x1={bounds.minX}
                  y1={g.coord}
                  x2={bounds.minX + bounds.width}
                  y2={g.coord}
                  stroke="#059669"
                  strokeWidth={1.2 * scale}
                  strokeDasharray="6 4"
                  opacity={0.75}
                />
              )
            ))}
            <rect
              x={rect.x}
              y={rect.y}
              width={rect.width}
              height={rect.depth}
              fill={fill}
              fillOpacity={0.22}
              stroke={stroke}
              strokeWidth={2.5 * scale}
              strokeDasharray="8 4"
            />
            {rect.width > 12 && rect.depth > 12 && (
              <>
                <rect
                  x={rect.x + rect.width / 2 - badgeW / 2}
                  y={rect.y + rect.depth / 2 - 10 * scale}
                  width={badgeW}
                  height={20 * scale}
                  rx={5 * scale}
                  fill={stroke}
                />
                <text
                  x={rect.x + rect.width / 2}
                  y={rect.y + rect.depth / 2 + 0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#ffffff"
                  fontSize={11 * scale}
                  fontWeight={700}
                  fontFamily={SVG_FONT}
                >
                  {dimsLabel}
                </text>
              </>
            )}
          </g>
        );
      })()}
    </>
  );
}
