import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store/useStore';
import { normalizeRotation } from '../utils/rotation';
import {
  applyAngleLock,
  clampPointToRooms,
  distanceBetween,
  formatDistance,
  getMeasurementResult,
  snapPoint,
} from '../utils/measure';
import { findDragCollisions } from '../utils/collisions';
import { getRoomsBounds } from '../utils/rooms';
import { getWorkspaceBounds2D, snapTracedRoomRect } from '../utils/underlay';
import { FLOOR_TEXTURES, WALL_TEXTURES } from '../utils/primitives';
import { getColorLuminance, mixHexColors, resolveRoomSurface } from '../utils/palettes';
import { getSurfaceTextureDataUrl } from '../utils/texturePainters';
import {
  buildRoomWallSegments,
  findNearestWallAnchor,
  isPartitionItem,
  isSolidCuttablePartition,
  resolveOpeningTransform,
} from '../utils/architecture';

const getContrastColor = (hex) => {
  if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return '#ffffff';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) > 160 ? '#212529' : '#ffffff';
};

const SVG_FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const RULER_COLOR = '#0d6efd';
const GAP_COLOR = '#d9480f';
const OVERLAP_COLOR = '#dc3545';

// Rough width of a label pill for a 12px bold label.
const estimateLabelWidth = (text) => Math.max(38, text.length * 6.8 + 14);

// Annotations are drawn in world units, so they are scaled up on large
// multi-room layouts to stay readable on screen.
const getLabelScale = (bounds) =>
  Math.max(1, Math.max(bounds.width, bounds.depth) / 600);

// Draws a ruler line or a furniture gap: haloed line, end caps and a pill label.
function MeasurementGraphic({ result, bounds }) {
  if (!result) return null;

  const scale = getLabelScale(bounds);
  const { a, b, distance, overlap, type } = result;
  const color = type === 'ruler' ? RULER_COLOR : overlap ? OVERLAP_COLOR : GAP_COLOR;
  const label = overlap ? 'Overlap' : formatDistance(distance);

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);

  // Unit direction and a perpendicular for the label placement / end caps.
  const ux = len > 0.001 ? dx / len : 1;
  const uy = len > 0.001 ? dy / len : 0;
  let nx = -uy;
  let ny = ux;
  // Prefer labels above mostly-horizontal lines and to the right of mostly-vertical ones.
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
      {/* White halo keeps the line readable over furniture */}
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

function Room2D() {
  const {
    rooms, activeRoomId, setActiveRoom, furniture, openings,
    selectFurniture, toggleSelectFurniture, selectOpening, clearSelection,
    selectedId, selectedIds, selectedOpeningId, moveFurniture, addFurniture,
    addOpening, addOpeningToActiveRoom, beginOpeningMove, endOpeningMove,
    measureMode, measurements, addMeasurement, beginMove, endMove,
    draggingIds, lightingMode, shadowsEnabled, snapToGrid, gridSize,
    sunIntensity, sunAzimuth, sunElevation, shadowSoftness, shadowIntensity,
    roomPaletteId, customWallColor, customFloorColor,
    floorTextureId, wallTextureId, floorTextureRepeat, wallTextureRepeat,
    customTextures, showDimensions,
    underlay, underlayDataUrl, underlayTool, underlayCalibrationPoints,
    setUnderlayCalibrationPoints, setUnderlayTool, updateUnderlay, addTracedRoom,
  } = useStore();
  const underlayVisible = Boolean(underlay?.visible && underlayDataUrl);
  const isEvening = lightingMode === 'evening';
  const azRad = (sunAzimuth * Math.PI) / 180;
  const elRad = (sunElevation * Math.PI) / 180;
  const shadowLen = Math.max(1.5, Math.min(14, Math.cos(elRad) * 11));
  const shadowDx = (-Math.sin(azRad) * shadowLen).toFixed(2);
  const shadowDy = (-Math.cos(azRad) * shadowLen).toFixed(2);
  const shadowBlur = (0.5 + shadowSoftness * 0.9).toFixed(2);
  const shadowAlphaDay = Math.min(0.7, (0.12 + 0.16 * sunIntensity) * shadowIntensity).toFixed(2);
  const shadowAlphaEvening = Math.min(0.8, (0.2 + 0.24 * sunIntensity) * shadowIntensity).toFixed(2);

  const builtInFloorIds = useMemo(() => new Set(FLOOR_TEXTURES.map((t) => t.id)), []);
  const builtInWallIds = useMemo(() => new Set(WALL_TEXTURES.map((t) => t.id)), []);
  const surfaceDefaults = useMemo(
    () => ({
      roomPaletteId,
      customWallColor,
      customFloorColor,
      floorTextureId,
      wallTextureId,
      floorTextureRepeat,
      wallTextureRepeat,
    }),
    [roomPaletteId, customWallColor, customFloorColor, floorTextureId, wallTextureId, floorTextureRepeat, wallTextureRepeat]
  );

  const roomVisuals = useMemo(() => rooms.map((room) => {
    const surface = resolveRoomSurface(
      room,
      surfaceDefaults,
      lightingMode,
      customTextures,
      builtInFloorIds,
      builtInWallIds
    );
    const customFloorEntry = surface.floorTextureId?.startsWith('custom:')
      ? customTextures.find((t) => `custom:${t.id}` === surface.floorTextureId) || null
      : null;
    const builtInFloorDataUrl = customFloorEntry
      ? null
      : getSurfaceTextureDataUrl(surface.floorTextureId, 'floor');
    const floor2D = isEvening
      ? mixHexColors(surface.floorColor, '#ffffff', 0.14)
      : mixHexColors(surface.floorColor, '#ffffff', 0.42);
    const floor2DIsDark = getColorLuminance(floor2D) < 135;
    const wallBorderColor = getColorLuminance(surface.wallColor) > 205
      ? '#334155'
      : mixHexColors(surface.wallColor, '#1e293b', 0.55);

    return {
      room,
      surface,
      customFloorEntry,
      builtInFloorDataUrl,
      floor2D,
      floor2DIsDark,
      wallBorderColor,
    };
  }), [rooms, surfaceDefaults, lightingMode, customTextures, builtInFloorIds, builtInWallIds, isEvening]);

  const anyDarkFloor = roomVisuals.some((rv) => rv.floor2DIsDark);
  const gridMinorColor = snapToGrid
    ? (anyDarkFloor ? '#9ec0f5' : '#8ab6f2')
    : (anyDarkFloor ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.12)');
  const gridMajorColor = snapToGrid
    ? (anyDarkFloor ? '#c9ddff' : '#4a85e0')
    : (anyDarkFloor ? 'rgba(255,255,255,0.38)' : 'rgba(0,0,0,0.24)');

  const svgRef = useRef(null);

  const roomsBounds = useMemo(() => getRoomsBounds(rooms), [rooms]);
  const bounds = useMemo(
    () => getWorkspaceBounds2D(roomsBounds, underlay, underlayDataUrl),
    [roomsBounds, underlay, underlayDataUrl]
  );
  const sharedDividingWalls = useMemo(
    () => buildRoomWallSegments(rooms, openings, furniture).filter((s) => s.isShared),
    [rooms, openings, furniture]
  );

  // Overlap warnings for the item(s) being dragged on the 2D plan.
  const collisions = useMemo(
    () => findDragCollisions(furniture, draggingIds),
    [furniture, draggingIds]
  );
  const dragRef = useRef({ isDragging: false, itemId: null, offsetX: 0, offsetY: 0 });
  const dragCleanupRef = useRef(null);
  const openingDragCleanupRef = useRef(null);
  const underlayMoveCleanupRef = useRef(null);
  const traceCleanupRef = useRef(null);

  // Measure tool state: ruler being dragged and the first picked item.
  const [rulerDraft, setRulerDraft] = useState(null);
  const [pendingItemId, setPendingItemId] = useState(null);
  const [calHover, setCalHover] = useState(null);
  const [traceDraft, setTraceDraft] = useState(null);
  const rulerCleanupRef = useRef(null);

  const pendingItem = pendingItemId != null
    ? furniture.find(item => item.id === pendingItemId) || null
    : null;

  // Convert client coordinates into SVG user units (respects viewBox scaling)
  const getSvgCoordinates = (e) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const loc = pt.matrixTransform(ctm.inverse());
    return { x: loc.x, y: loc.y };
  };

  const cancelRuler = () => {
    if (rulerCleanupRef.current) {
      rulerCleanupRef.current();
      rulerCleanupRef.current = null;
    }
    setRulerDraft(null);
  };

  // Stop any in-progress ruler / pending pick when leaving measure mode or unmounting.
  useEffect(() => {
    if (!measureMode) {
      cancelRuler();
      setPendingItemId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measureMode]);

  useEffect(() => {
    if (!measureMode) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        cancelRuler();
        setPendingItemId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measureMode]);

  useEffect(() => {
    if (underlayTool !== 'calibrate') setCalHover(null);
    if (underlayTool !== 'trace-room') {
      if (traceCleanupRef.current) traceCleanupRef.current();
      setTraceDraft(null);
    }
    if (underlayTool !== 'move' && underlayMoveCleanupRef.current) {
      underlayMoveCleanupRef.current();
    }
  }, [underlayTool]);

  useEffect(() => {
    if (underlayTool === 'none') return undefined;
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (traceCleanupRef.current) {
        traceCleanupRef.current();
        setTraceDraft(null);
        return;
      }
      if (underlayTool === 'calibrate' && underlayCalibrationPoints?.p1) {
        setUnderlayCalibrationPoints(null);
        setCalHover(null);
        return;
      }
      setUnderlayTool('none');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [underlayTool, underlayCalibrationPoints, setUnderlayCalibrationPoints, setUnderlayTool]);

  useEffect(() => () => {
    if (rulerCleanupRef.current) rulerCleanupRef.current();
    // Finish an in-progress 2D drag so its history entry is committed.
    if (dragCleanupRef.current) dragCleanupRef.current();
    if (openingDragCleanupRef.current) openingDragCleanupRef.current();
    if (underlayMoveCleanupRef.current) underlayMoveCleanupRef.current();
    if (traceCleanupRef.current) traceCleanupRef.current();
  }, []);

  // Drop a pending pick if its item disappears (removed, cleared or imported over).
  useEffect(() => {
    if (pendingItemId != null && !furniture.some(item => item.id === pendingItemId)) {
      setPendingItemId(null);
    }
  }, [furniture, pendingItemId]);

  // ---- Furniture dragging (2D, not in measure mode) ----
  // All live moves of one drag are grouped into a single history entry.
  const handleItemDragStart = (e, item) => {
    e.stopPropagation();
    e.preventDefault();

    const multiSelect = e.shiftKey || e.ctrlKey || e.metaKey;
    if (multiSelect) {
      toggleSelectFurniture(item.id);
      return;
    }

    if (dragCleanupRef.current) dragCleanupRef.current();

    const { x, y } = getSvgCoordinates(e);
    dragRef.current = {
      isDragging: true,
      itemId: item.id,
      offsetX: x - item.x,
      offsetY: y - item.y,
    };

    selectFurniture(item.id);
    beginMove(item.id);

    const onMove = (ev) => {
      const drag = dragRef.current;
      if (!drag.isDragging || drag.itemId == null) return;
      ev.preventDefault?.();
      const point = getSvgCoordinates(ev);
      const state = useStore.getState();
      let nextX = point.x - drag.offsetX;
      let nextY = point.y - drag.offsetY;
      if (state.snapToGrid && state.gridSize > 0) {
        nextX = Math.round(nextX / state.gridSize) * state.gridSize;
        nextY = Math.round(nextY / state.gridSize) * state.gridSize;
      }
      state.moveFurniture(drag.itemId, nextX, nextY);
    };

    const finishDrag = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', finishDrag);
      window.removeEventListener('blur', finishDrag);
      if (dragCleanupRef.current === finishDrag) dragCleanupRef.current = null;
      if (!dragRef.current.isDragging) return;
      dragRef.current = { isDragging: false, itemId: null, offsetX: 0, offsetY: 0 };
      endMove();
    };

    dragCleanupRef.current = finishDrag;
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', finishDrag);
    window.addEventListener('blur', finishDrag);
  };

  // ---- Opening dragging along walls/partitions (2D) ----
  const handleOpeningMouseDown = (e, opening) => {
    e.stopPropagation();
    e.preventDefault();
    if (measureMode) return;

    if (openingDragCleanupRef.current) openingDragCleanupRef.current();
    selectOpening(opening.id);
    beginOpeningMove(opening.id);

    let dragging = true;
    const onMove = (ev) => {
      if (!dragging) return;
      ev.preventDefault?.();
      const pt = getSvgCoordinates(ev);
      useStore.getState().moveOpening(opening.id, { x: pt.x, y: pt.y });
    };

    const finishOpeningDrag = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', finishOpeningDrag);
      window.removeEventListener('blur', finishOpeningDrag);
      if (openingDragCleanupRef.current === finishOpeningDrag) {
        openingDragCleanupRef.current = null;
      }
      if (!dragging) return;
      dragging = false;
      endOpeningMove();
    };

    openingDragCleanupRef.current = finishOpeningDrag;
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', finishOpeningDrag);
    window.addEventListener('blur', finishOpeningDrag);
  };

  const handleItemClick = (e, item) => {
    e.stopPropagation();
    if (measureMode) return; // picking is handled on mousedown
    // Shift/Ctrl+click selection is toggled on mousedown already.
    if (e.shiftKey || e.ctrlKey || e.metaKey) return;
    selectFurniture(item.id);
  };

  // ---- Measure tools (2D) ----
  // Click one item, then another: creates a live gap measurement between them.
  const handleMeasurePick = (e, item) => {
    e.stopPropagation();
    e.preventDefault();

    if (pendingItemId == null) {
      setPendingItemId(item.id);
      return;
    }
    if (pendingItemId === item.id) {
      setPendingItemId(null);
      return;
    }
    addMeasurement({
      type: 'furniture',
      itemA: pendingItemId,
      itemB: item.id,
    });
    setPendingItemId(null);
  };

  const handleItemMouseDown = (e, item) => {
    if (measureMode) {
      handleMeasurePick(e, item);
    } else {
      handleItemDragStart(e, item);
    }
  };

  // Drag on empty floor to draw a ruler. Endpoints snap to furniture anchors
  // (corners / edge midpoints / centers) and room corners, otherwise to 1 cm.
  const startRuler = (e) => {
    cancelRuler();
    setPendingItemId(null);

    const raw = getSvgCoordinates(e);
    const snappedStart = snapPoint(raw.x, raw.y, furniture, rooms);
    const start = { x: snappedStart.x, y: snappedStart.y };
    setRulerDraft({ start, end: start, snapActive: false });

    const computeEnd = (ev) => {
      const rawEnd = getSvgCoordinates(ev);
      const snapped = snapPoint(rawEnd.x, rawEnd.y, furniture, rooms);
      let point = { x: snapped.x, y: snapped.y };
      if (ev.shiftKey) {
        point = applyAngleLock(start, point, 45);
        point = clampPointToRooms(point.x, point.y, rooms);
      }
      return { end: point, snapActive: snapped.snapped && !ev.shiftKey };
    };

    let cleanup;
    const onMove = (ev) => {
      const { end, snapActive } = computeEnd(ev);
      setRulerDraft({ start, end, snapActive });
    };

    const onUp = (ev) => {
      const { end } = computeEnd(ev);
      cleanup();
      setRulerDraft(null);
      if (distanceBetween(start, end) >= 1) {
        addMeasurement({
          type: 'ruler',
          x1: start.x,
          y1: start.y,
          x2: end.x,
          y2: end.y,
        });
      }
    };

    const onBlur = () => {
      cleanup();
      setRulerDraft(null);
    };

    cleanup = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('blur', onBlur);
      if (rulerCleanupRef.current === cleanup) {
        rulerCleanupRef.current = null;
      }
    };

    rulerCleanupRef.current = cleanup;
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('blur', onBlur);
  };

  const handleUnderlayDragStart = (e) => {
    if (e.button !== 0 || underlayTool !== 'move' || !underlay || underlay.locked) return;
    e.stopPropagation();
    e.preventDefault();
    if (underlayMoveCleanupRef.current) underlayMoveCleanupRef.current();

    const startPt = getSvgCoordinates(e);
    const originX = underlay.x;
    const originY = underlay.y;

    const onMove = (ev) => {
      const cur = getSvgCoordinates(ev);
      updateUnderlay({
        x: Math.round((originX + (cur.x - startPt.x)) * 10) / 10,
        y: Math.round((originY + (cur.y - startPt.y)) * 10) / 10,
      });
    };

    const cleanup = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', cleanup);
      window.removeEventListener('blur', cleanup);
      if (underlayMoveCleanupRef.current === cleanup) underlayMoveCleanupRef.current = null;
    };

    underlayMoveCleanupRef.current = cleanup;
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', cleanup);
    window.addEventListener('blur', cleanup);
  };

  const startTraceRoom = (e) => {
    if (traceCleanupRef.current) traceCleanupRef.current();
    const startPt = getSvgCoordinates(e);
    const initial = snapTracedRoomRect(
      { x1: startPt.x, y1: startPt.y, x2: startPt.x, y2: startPt.y },
      rooms,
      snapToGrid,
      gridSize
    );
    setTraceDraft(initial);

    let cleanup;
    const computeTrace = (ev) => {
      const curPt = getSvgCoordinates(ev);
      const state = useStore.getState();
      return snapTracedRoomRect(
        { x1: startPt.x, y1: startPt.y, x2: curPt.x, y2: curPt.y },
        state.rooms,
        state.snapToGrid,
        state.gridSize
      );
    };

    const onMove = (ev) => {
      setTraceDraft(computeTrace(ev));
    };

    const onUp = (ev) => {
      const snapped = computeTrace(ev);
      cleanup();
      setTraceDraft(null);
      if (!snapped.tooSmall && !snapped.overlapsExisting) {
        useStore.getState().addTracedRoom(snapped.rect);
      }
    };

    const onBlur = () => {
      cleanup();
      setTraceDraft(null);
    };

    cleanup = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('blur', onBlur);
      if (traceCleanupRef.current === cleanup) traceCleanupRef.current = null;
    };

    traceCleanupRef.current = cleanup;
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('blur', onBlur);
  };

  const handleSvgMouseMove = (e) => {
    if (underlayTool === 'calibrate' && underlayCalibrationPoints?.p1 && !underlayCalibrationPoints?.p2) {
      setCalHover(getSvgCoordinates(e));
    }
  };

  const handleSvgMouseDown = (e) => {
    if (e.button !== 0) return;

    if (underlayTool === 'calibrate') {
      e.preventDefault();
      e.stopPropagation();
      const pt = getSvgCoordinates(e);
      const cur = underlayCalibrationPoints;
      if (!cur?.p1 || cur?.p2) {
        setUnderlayCalibrationPoints({ p1: pt, p2: null });
        setCalHover(pt);
      } else {
        if (Math.hypot(pt.x - cur.p1.x, pt.y - cur.p1.y) >= 1) {
          setUnderlayCalibrationPoints({ p1: cur.p1, p2: pt });
          setCalHover(null);
        }
      }
      return;
    }

    if (underlayTool === 'trace-room') {
      e.preventDefault();
      e.stopPropagation();
      startTraceRoom(e);
      return;
    }

    if (!measureMode) return;
    e.preventDefault();
    startRuler(e);
  };

  // ---- Drag & drop from the catalog ----
  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();

    const data = e.dataTransfer.getData('application/json');
    if (!data) return;

    try {
      const draggedItem = JSON.parse(data);
      const { x, y } = getSvgCoordinates(e);

      if (draggedItem.isOpening) {
        const anchor = findNearestWallAnchor(x, y, rooms, furniture, draggedItem.width);
        if (anchor) {
          let snappedOffset = anchor.offset;
          if (snapToGrid && gridSize > 0) {
            snappedOffset = Math.round(snappedOffset / gridSize) * gridSize;
          }
          addOpening({
            ...draggedItem,
            hostType: anchor.hostType,
            roomId: anchor.hostType === 'room' ? anchor.roomId : null,
            wall: anchor.hostType === 'room' ? anchor.wall : null,
            partitionId: anchor.hostType === 'partition' ? anchor.partitionId : null,
            offset: snappedOffset,
          });
        } else {
          addOpeningToActiveRoom(draggedItem);
        }
        return;
      }

      let targetX = x - draggedItem.width / 2;
      let targetY = y - draggedItem.depth / 2;
      if (snapToGrid && gridSize > 0) {
        targetX = Math.round(targetX / gridSize) * gridSize;
        targetY = Math.round(targetY / gridSize) * gridSize;
      }

      addFurniture({
        ...draggedItem,
        x: targetX,
        y: targetY,
        rotation: { x: 0, y: 0, z: 0 },
      });
    } catch (err) {
      console.error('Failed to parse dropped item:', err);
    }
  };

  const draftResult = rulerDraft
    ? {
        type: 'ruler',
        a: rulerDraft.start,
        b: rulerDraft.end,
        distance: distanceBetween(rulerDraft.start, rulerDraft.end),
        overlap: false,
      }
    : null;

  const resolvedMeasurements = measurements
    .map(measurement => ({
      measurement,
      result: getMeasurementResult(measurement, furniture),
    }))
    .filter(entry => entry.result);

  return (
    <>
      {measureMode && (
        <div className="measure-hint">
          {pendingItem ? (
            <>
              First item: <strong>{pendingItem.name}</strong> — click a second item to measure the gap
              <span className="measure-hint-muted"> · Esc to cancel</span>
            </>
          ) : (
            <>
              📏 Drag on empty floor for a ruler · Click two items for the gap between them
              <span className="measure-hint-muted"> · Shift locks 45° · Esc cancels</span>
            </>
          )}
        </div>
      )}

      <svg
        ref={svgRef}
        className="room-grid"
        viewBox={`${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.depth}`}
        style={{
          background: isEvening ? '#242c3d' : '#eef1f4',
          cursor: underlayTool === 'move' ? 'grab' : 'crosshair',
          display: 'block',
        }}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={() => {
          if (underlayTool === 'none') clearSelection();
        }}
        onMouseMove={handleSvgMouseMove}
        onMouseDown={handleSvgMouseDown}
      >
        {/* Grid pattern (aligned to world coordinates, shared by all rooms) */}
        <defs>
          <pattern id="grid" width={gridSize} height={gridSize} patternUnits="userSpaceOnUse">
            <path
              d={`M ${gridSize} 0 L 0 0 0 ${gridSize}`}
              fill="none"
              stroke={gridMinorColor}
              strokeWidth={snapToGrid ? 0.75 : 0.5}
            />
          </pattern>
          <pattern id="gridLarge" width={gridSize * 5} height={gridSize * 5} patternUnits="userSpaceOnUse">
            <rect width={gridSize * 5} height={gridSize * 5} fill="url(#grid)" />
            <path
              d={`M ${gridSize * 5} 0 L 0 0 0 ${gridSize * 5}`}
              fill="none"
              stroke={gridMajorColor}
              strokeWidth={snapToGrid ? 1.2 : 1}
            />
          </pattern>
          <radialGradient id="eveningRoomGlow" cx="50%" cy="50%" r="65%">
            <stop offset="0%" stopColor="#ffdfa8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#1b2436" stopOpacity="0.18" />
          </radialGradient>
          <filter id="furnitureShadowDay" x="-40%" y="-40%" width="190%" height="190%">
            <feDropShadow dx={shadowDx} dy={shadowDy} stdDeviation={shadowBlur} floodColor="#2f2a22" floodOpacity={shadowAlphaDay} />
          </filter>
          <filter id="furnitureShadowEvening" x="-45%" y="-45%" width="200%" height="200%">
            <feDropShadow dx={shadowDx} dy={shadowDy} stdDeviation={shadowBlur} floodColor="#101829" floodOpacity={shadowAlphaEvening} />
          </filter>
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
        </defs>

        {/* Optional calibrated BTI/PNG floorplan underlay */}
        {underlayVisible && (() => {
          const ucx = underlay.x + underlay.widthCm / 2;
          const ucy = underlay.y + underlay.heightCm / 2;
          const rotTransform = underlay.rotationDeg
            ? `rotate(${underlay.rotationDeg} ${ucx} ${ucy})`
            : undefined;
          const canMoveUnderlay = underlayTool === 'move' && !underlay.locked;
          return (
            <g
              className="underlay-layer"
              transform={rotTransform}
              onMouseDown={handleUnderlayDragStart}
              style={{
                cursor: canMoveUnderlay ? 'grab' : 'inherit',
                pointerEvents: canMoveUnderlay ? 'all' : 'none',
              }}
            >
              <image
                href={underlayDataUrl}
                x={underlay.x}
                y={underlay.y}
                width={underlay.widthCm}
                height={underlay.heightCm}
                opacity={underlay.opacity ?? 0.48}
                preserveAspectRatio="none"
              />
              {canMoveUnderlay && (
                <rect
                  x={underlay.x}
                  y={underlay.y}
                  width={underlay.widthCm}
                  height={underlay.heightCm}
                  fill="none"
                  stroke="#0d6efd"
                  strokeWidth={2 * getLabelScale(bounds)}
                  strokeDasharray="10 6"
                />
              )}
            </g>
          );
        })()}

        {/* Rooms: floor, grid, border and a label in the top-left corner */}
        <g
          className="rooms-layer"
          pointerEvents={underlayTool !== 'none' ? 'none' : undefined}
        >
          {roomVisuals.map(({ room, customFloorEntry, builtInFloorDataUrl, floor2D, wallBorderColor }) => {
            const isActive = room.id === activeRoomId;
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
                    setActiveRoom(room.id);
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
                {isActive && rooms.length > 1 && (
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
                  stroke={isActive && rooms.length > 1 ? '#0d6efd' : wallBorderColor}
                  strokeWidth={3.5}
                  pointerEvents="none"
                  data-room-border={room.id}
                />
                {(() => {
                  const labelScale = getLabelScale(bounds);
                  const labelText = rooms.length > 1
                    ? `${room.name} · ${room.width}×${room.depth}`
                    : room.name;
                  const pad = 7 * labelScale;
                  const pillHeight = 20 * labelScale;
                  const pillWidth = Math.min(
                    Math.max(40 * labelScale, room.width - pad * 2),
                    labelText.length * 6.2 * labelScale + pad * 2
                  );
                  return (
                    <g pointerEvents="none" className="room-label" data-room-label={room.id}>
                      <rect
                        x={room.x + pad}
                        y={room.y + pad}
                        width={pillWidth}
                        height={pillHeight}
                        rx={5 * labelScale}
                        fill="#ffffff"
                        fillOpacity="0.88"
                        stroke={isActive && rooms.length > 1 ? '#0d6efd' : '#c8cdd3'}
                        strokeWidth={labelScale}
                      />
                      <text
                        x={room.x + pad * 2}
                        y={room.y + pad + 10.5 * labelScale}
                        fill={isActive && rooms.length > 1 ? '#0d6efd' : '#495057'}
                        fontSize={11 * labelScale}
                        fontWeight="700"
                        fontFamily={SVG_FONT}
                      >
                        {labelText}
                      </text>
                    </g>
                  );
                })()}
              </g>
            );
          })}

          {/* Shared interior seams that contain a door, window, or archway */}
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

        {/* Furniture & partitions */}
        <g pointerEvents={underlayTool !== 'none' ? 'none' : undefined}>
        {furniture.map((item) => {
          const yaw = normalizeRotation(item.rotation).y;
          const isSelected = selectedIds.includes(item.id) || item.id === selectedId;
          const isPending = measureMode && pendingItemId === item.id;
          const isColliding = collisions.collidingIds.has(item.id);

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

          const isGlassPart = item.type === 'glass-partition';
          const isSlatPart = item.type === 'slat-partition';
          const isNarrowPart = isPartitionItem(item);
          const isCustomModel = item.type === 'custom-model';
          const textColor = isGlassPart ? '#1e293b' : getContrastColor(itemFill);

          return (
            <g
              key={item.id}
              data-furniture-id={item.id}
              data-colliding={isColliding ? 'true' : undefined}
              className={isColliding ? 'room-item is-colliding' : 'room-item'}
              transform={`translate(${item.x}, ${item.y}) rotate(${yaw}, ${item.width / 2}, ${item.depth / 2})`}
              onClick={(e) => handleItemClick(e, item)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x="0"
                y="0"
                width={item.width}
                height={item.depth}
                fill={isGlassPart ? '#d4ecf9' : itemFill}
                fillOpacity={isGlassPart ? 0.72 : 1}
                stroke={isColliding ? '#dc3545' : isPending ? '#fd7e14' : isSelected ? '#0d6efd' : (isGlassPart ? (item.color || '#2b3036') : '#334155')}
                strokeWidth={isColliding ? 4 : isPending ? 4 : isSelected ? 3 : (isGlassPart ? 2.2 : 1.2)}
                strokeDasharray={isColliding ? '7 3' : isPending ? '8 4' : undefined}
                strokeLinejoin="round"
                rx={isNarrowPart ? 1.5 : 4}
                filter={shadowsEnabled && !isNarrowPart ? (isEvening ? 'url(#furnitureShadowEvening)' : 'url(#furnitureShadowDay)') : undefined}
                onMouseDown={(e) => handleItemMouseDown(e, item)}
              />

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

              {/* Red tint marks an item that currently overlaps another one */}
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
                const fmt = (v) => `${Math.round(v)} cm`;
                const wText = `W ${fmt(item.width)}`;
                const dText = `D ${fmt(item.depth)}`;
                const hText = `H ${fmt(item.height)}`;
                const badgeH = 15;
                const wBadgeW = Math.max(44, wText.length * 6.2 + 10);
                const dBadgeW = Math.max(44, dText.length * 6.2 + 10);
                const hBadgeW = Math.max(44, hText.length * 6.2 + 10);

                return (
                  <g className="item-dimensions-2d" pointerEvents="none">
                    {/* Width callout (bottom edge) */}
                    <line x1={0} y1={item.depth + 2} x2={0} y2={item.depth + offset + tick} stroke="#0d6efd" strokeWidth="1" strokeOpacity="0.65" />
                    <line x1={item.width} y1={item.depth + 2} x2={item.width} y2={item.depth + offset + tick} stroke="#0d6efd" strokeWidth="1" strokeOpacity="0.65" />
                    <line x1={0} y1={item.depth + offset} x2={item.width} y2={item.depth + offset} stroke="#0d6efd" strokeWidth="1.5" />
                    <line x1={0} y1={item.depth + offset - tick} x2={0} y2={item.depth + offset + tick} stroke="#0d6efd" strokeWidth="1.5" />
                    <line x1={item.width} y1={item.depth + offset - tick} x2={item.width} y2={item.depth + offset + tick} stroke="#0d6efd" strokeWidth="1.5" />
                    <rect x={item.width / 2 - wBadgeW / 2} y={item.depth + offset - badgeH / 2} width={wBadgeW} height={badgeH} rx="4" fill="#0d6efd" />
                    <text x={item.width / 2} y={item.depth + offset + 0.5} textAnchor="middle" dominantBaseline="central" fill="#ffffff" fontSize="9.5" fontWeight="700" fontFamily={SVG_FONT}>
                      {wText}
                    </text>

                    {/* Depth callout (right edge) */}
                    <line x1={item.width + 2} y1={0} x2={item.width + offset + tick} y2={0} stroke="#0d6efd" strokeWidth="1" strokeOpacity="0.65" />
                    <line x1={item.width + 2} y1={item.depth} x2={item.width + offset + tick} y2={item.depth} stroke="#0d6efd" strokeWidth="1" strokeOpacity="0.65" />
                    <line x1={item.width + offset} y1={0} x2={item.width + offset} y2={item.depth} stroke="#0d6efd" strokeWidth="1.5" />
                    <line x1={item.width + offset - tick} y1={0} x2={item.width + offset + tick} y2={0} stroke="#0d6efd" strokeWidth="1.5" />
                    <line x1={item.width + offset - tick} y1={item.depth} x2={item.width + offset + tick} y2={item.depth} stroke="#0d6efd" strokeWidth="1.5" />
                    <rect x={item.width + offset - dBadgeW / 2} y={item.depth / 2 - badgeH / 2} width={dBadgeW} height={badgeH} rx="4" fill="#0d6efd" />
                    <text x={item.width + offset} y={item.depth / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fill="#ffffff" fontSize="9.5" fontWeight="700" fontFamily={SVG_FONT}>
                      {dText}
                    </text>

                    {/* Height tag (top edge) */}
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

        {/* Architectural openings (doors, windows, archways) */}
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

            const renderLeaf2D = (hx, radius, hingeLeft) => {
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
                onMouseDown={(e) => handleOpeningMouseDown(e, op)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!measureMode) selectOpening(op.id);
                }}
                style={{ cursor: measureMode ? 'default' : 'grab' }}
              >
                {/* Invisible hit box covering wall opening */}
                <rect
                  x={-w / 2 - 4}
                  y={-Math.max(14, maskD)}
                  width={w + 8}
                  height={Math.max(28, maskD * 2)}
                  fill="transparent"
                />

                {/* Clean break mask over wall border */}
                <rect
                  x={-w / 2}
                  y={-maskD / 2 + 1}
                  width={w}
                  height={maskD - 2}
                  fill="#ffffff"
                  fillOpacity={0.92}
                  stroke="none"
                />

                {/* Wall jamb end-caps */}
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

        {/* Intersection areas of items colliding during a drag */}
        {collisions.pairs.length > 0 && (
          <g className="collision-layer" pointerEvents="none">
            {collisions.pairs.map((pair) => (
              <polygon
                key={`${pair.movingId}-${pair.otherId}`}
                className="collision-area"
                data-moving-id={pair.movingId}
                data-other-id={pair.otherId}
                points={pair.polygon
                  .map(point => `${point.x.toFixed(2)},${point.y.toFixed(2)}`)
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

        {/* Saved measurements (always visible on the 2D plan) */}
        <g className="measurements-layer">
          {resolvedMeasurements.map(({ measurement, result }) => (
            <MeasurementGraphic
              key={measurement.id}
              result={result}
              bounds={bounds}
            />
          ))}
        </g>

        {/* Live ruler preview */}
        {draftResult && (
          <g className="measurement-draft">
            <MeasurementGraphic result={draftResult} bounds={bounds} />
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

        {/* Interactive 2-point scale calibration preview */}
        {underlayTool === 'calibrate' && underlayCalibrationPoints?.p1 && (() => {
          const p1 = underlayCalibrationPoints.p1;
          const p2 = underlayCalibrationPoints.p2 || calHover;
          const scale = getLabelScale(bounds);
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

        {/* Interactive room-tracing drag rectangle + shared-wall snap guides */}
        {underlayTool === 'trace-room' && traceDraft && (() => {
          const { rect, tooSmall, overlapsExisting, guides } = traceDraft;
          const scale = getLabelScale(bounds);
          const invalid = tooSmall || overlapsExisting;
          const stroke = invalid ? '#dc2626' : '#059669';
          const fill = invalid ? '#ef4444' : '#10b981';
          const dimsLabel = overlapsExisting
            ? 'Overlaps existing room'
            : tooSmall
              ? `${rect.width}×${rect.depth} cm (min 40)`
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
      </svg>
    </>
  );
}

export default Room2D;
