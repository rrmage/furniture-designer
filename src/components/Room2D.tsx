import { type DragEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useI18n } from '../i18n';
import { useStore } from '../store/useStore';
import {
  applyAngleLock,
  clampPointToRooms,
  distanceBetween,
  getMeasurementResult,
  snapPoint,
} from '../utils/measure';
import { findDragCollisions } from '../utils/collisions';
import { computeSmartSnap } from '../utils/snapping';
import { analyzeErgonomics } from '../utils/ergonomics';
import { getRoomsBounds } from '../utils/rooms';
import { getWorkspaceBounds2D, snapTracedRoomRect } from '../utils/underlay';
import { FLOOR_TEXTURES, WALL_TEXTURES } from '../utils/primitives';
import { getColorLuminance, mixHexColors, resolveRoomSurface } from '../utils/palettes';
import { getSurfaceTextureDataUrl } from '../utils/texturePainters';
import { buildRoomWallSegments, findNearestWallAnchor } from '../utils/architecture';
import type {
  ArchitecturalOpening,
  FurnitureItem,
  OpeningKind,
  Point2D,
  SnapTraceResult,
} from '../types/domain';
import {
  getLabelScale,
  type MeasurementGraphicData,
  type RoomVisual2D,
  type RulerDraft,
} from './room2d/room2dHelpers';
import { RoomFloorPatterns2D, RoomShellLayer2D } from './room2d/RoomShellLayer2D';
import { FurnitureLayer2D } from './room2d/FurnitureLayer2D';
import { OpeningsLayer2D } from './room2d/OpeningsLayer2D';
import {
  CollisionsAndGuidesLayer2D,
  ErgonomicsLayer2D,
  MeasurementsAndRulerLayer2D,
  UnderlayOverlaysLayer2D,
} from './room2d/OverlaysLayer2D';
import { ZoomControls2D } from './room2d/ZoomControls2D';
import { useRoom2DViewport } from './room2d/useRoom2DViewport';

function Room2D() {
  const {
    rooms, activeRoomId, setActiveRoom, furniture, openings,
    selectFurniture, toggleSelectFurniture, selectOpening, clearSelection,
    selectedId, selectedIds, selectedOpeningId, addFurniture,
    addOpening, addOpeningToActiveRoom, beginOpeningMove, endOpeningMove,
    measureMode, measurements, addMeasurement, beginMove, endMove,
    draggingIds, lightingMode, shadowsEnabled, snapToGrid, gridSize,
    sunIntensity, sunAzimuth, sunElevation, shadowSoftness, shadowIntensity,
    roomPaletteId, customWallColor, customFloorColor,
    floorTextureId, wallTextureId, floorTextureRepeat, wallTextureRepeat,
    customTextures, showDimensions, showErgonomics, activeSnapGuides, setActiveSnapGuides,
    underlay, underlayDataUrl, underlayTool, underlayCalibrationPoints,
    setUnderlayCalibrationPoints, setUnderlayTool, updateUnderlay,
  } = useStore(
    useShallow((s) => ({
      rooms: s.rooms,
      activeRoomId: s.activeRoomId,
      setActiveRoom: s.setActiveRoom,
      furniture: s.furniture,
      openings: s.openings,
      selectFurniture: s.selectFurniture,
      toggleSelectFurniture: s.toggleSelectFurniture,
      selectOpening: s.selectOpening,
      clearSelection: s.clearSelection,
      selectedId: s.selectedId,
      selectedIds: s.selectedIds,
      selectedOpeningId: s.selectedOpeningId,
      addFurniture: s.addFurniture,
      addOpening: s.addOpening,
      addOpeningToActiveRoom: s.addOpeningToActiveRoom,
      beginOpeningMove: s.beginOpeningMove,
      endOpeningMove: s.endOpeningMove,
      measureMode: s.measureMode,
      measurements: s.measurements,
      addMeasurement: s.addMeasurement,
      beginMove: s.beginMove,
      endMove: s.endMove,
      draggingIds: s.draggingIds,
      lightingMode: s.lightingMode,
      shadowsEnabled: s.shadowsEnabled,
      snapToGrid: s.snapToGrid,
      gridSize: s.gridSize,
      sunIntensity: s.sunIntensity,
      sunAzimuth: s.sunAzimuth,
      sunElevation: s.sunElevation,
      shadowSoftness: s.shadowSoftness,
      shadowIntensity: s.shadowIntensity,
      roomPaletteId: s.roomPaletteId,
      customWallColor: s.customWallColor,
      customFloorColor: s.customFloorColor,
      floorTextureId: s.floorTextureId,
      wallTextureId: s.wallTextureId,
      floorTextureRepeat: s.floorTextureRepeat,
      wallTextureRepeat: s.wallTextureRepeat,
      customTextures: s.customTextures,
      showDimensions: s.showDimensions,
      showErgonomics: s.showErgonomics,
      activeSnapGuides: s.activeSnapGuides,
      setActiveSnapGuides: s.setActiveSnapGuides,
      underlay: s.underlay,
      underlayDataUrl: s.underlayDataUrl,
      underlayTool: s.underlayTool,
      underlayCalibrationPoints: s.underlayCalibrationPoints,
      setUnderlayCalibrationPoints: s.setUnderlayCalibrationPoints,
      setUnderlayTool: s.setUnderlayTool,
      updateUnderlay: s.updateUnderlay,
    }))
  );

  const t = useI18n((s) => s.t);
  const activeUnderlay = underlay?.visible && underlayDataUrl ? underlay : null;
  const underlayVisible = Boolean(activeUnderlay);
  const isEvening = lightingMode === 'evening';
  const azRad = (sunAzimuth * Math.PI) / 180;
  const elRad = (sunElevation * Math.PI) / 180;
  const shadowLen = Math.max(1.5, Math.min(14, Math.cos(elRad) * 11));
  const shadowDx = (-Math.sin(azRad) * shadowLen).toFixed(2);
  const shadowDy = (-Math.cos(azRad) * shadowLen).toFixed(2);
  const shadowBlur = (0.5 + shadowSoftness * 0.9).toFixed(2);
  const shadowAlphaDay = Math.min(0.7, (0.12 + 0.16 * sunIntensity) * shadowIntensity).toFixed(2);
  const shadowAlphaEvening = Math.min(0.8, (0.2 + 0.24 * sunIntensity) * shadowIntensity).toFixed(2);

  const builtInFloorIds = useMemo(() => new Set(FLOOR_TEXTURES.map((tex) => tex.id)), []);
  const builtInWallIds = useMemo(() => new Set(WALL_TEXTURES.map((tex) => tex.id)), []);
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

  const roomVisuals = useMemo<RoomVisual2D[]>(() => rooms.map((room) => {
    const surface = resolveRoomSurface(
      room,
      surfaceDefaults,
      lightingMode,
      customTextures,
      builtInFloorIds,
      builtInWallIds
    );
    const customFloorEntry = surface.floorTextureId?.startsWith('custom:')
      ? customTextures.find((tex) => `custom:${tex.id}` === surface.floorTextureId) || null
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

  const svgRef = useRef<SVGSVGElement>(null);

  const roomsBounds = useMemo(() => getRoomsBounds(rooms), [rooms]);
  const bounds = useMemo(
    () => getWorkspaceBounds2D(roomsBounds, underlay, underlayDataUrl),
    [roomsBounds, underlay, underlayDataUrl]
  );

  const sharedDividingWalls = useMemo(
    () => buildRoomWallSegments(rooms, openings, furniture).filter((s) => s.isShared),
    [rooms, openings, furniture]
  );

  const collisions = useMemo(
    () => findDragCollisions(furniture, draggingIds),
    [furniture, draggingIds]
  );
  const ergonomics = useMemo(
    () => (showErgonomics ? analyzeErgonomics(rooms, furniture, openings) : null),
    [showErgonomics, rooms, furniture, openings]
  );

  const dragRef = useRef<{
    isDragging: boolean;
    itemId: string | number | null;
    offsetX: number;
    offsetY: number;
  }>({ isDragging: false, itemId: null, offsetX: 0, offsetY: 0 });
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const openingDragCleanupRef = useRef<(() => void) | null>(null);
  const underlayMoveCleanupRef = useRef<(() => void) | null>(null);
  const traceCleanupRef = useRef<(() => void) | null>(null);
  const rulerCleanupRef = useRef<(() => void) | null>(null);

  const [rulerDraft, setRulerDraft] = useState<RulerDraft | null>(null);
  const [pendingItemId, setPendingItemId] = useState<string | number | null>(null);
  const [calHover, setCalHover] = useState<Point2D | null>(null);
  const [traceDraft, setTraceDraft] = useState<SnapTraceResult | null>(null);

  const cancelActiveToolDrags = useCallback(() => {
    if (dragCleanupRef.current) dragCleanupRef.current();
    if (openingDragCleanupRef.current) openingDragCleanupRef.current();
    if (underlayMoveCleanupRef.current) underlayMoveCleanupRef.current();
    if (rulerCleanupRef.current) {
      rulerCleanupRef.current();
      setRulerDraft(null);
    }
    if (traceCleanupRef.current) {
      traceCleanupRef.current();
      setTraceDraft(null);
    }
  }, []);

  const {
    viewport,
    viewBounds,
    isPanning,
    activeTouchesRef,
    suppressClickRef,
    getSvgCoordinates,
    zoomAtPoint,
    resetViewport,
    startPan,
    handleSvgPointerDownCapture,
  } = useRoom2DViewport({
    svgRef,
    bounds,
    onPinchStart: cancelActiveToolDrags,
  });

  const pendingItem = pendingItemId != null
    ? furniture.find((item) => item.id === pendingItemId) || null
    : null;

  const cancelRuler = () => {
    if (rulerCleanupRef.current) {
      rulerCleanupRef.current();
      rulerCleanupRef.current = null;
    }
    setRulerDraft(null);
  };

  useEffect(() => {
    if (!measureMode) {
      cancelRuler();
      setPendingItemId(null);
    }
  }, [measureMode]);

  useEffect(() => {
    if (!measureMode) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        cancelRuler();
        setPendingItemId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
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
    const onKeyDown = (e: KeyboardEvent) => {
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
    if (dragCleanupRef.current) dragCleanupRef.current();
    if (openingDragCleanupRef.current) openingDragCleanupRef.current();
    if (underlayMoveCleanupRef.current) underlayMoveCleanupRef.current();
    if (traceCleanupRef.current) traceCleanupRef.current();
  }, []);

  useEffect(() => {
    if (pendingItemId != null && !furniture.some((item) => item.id === pendingItemId)) {
      setPendingItemId(null);
    }
  }, [furniture, pendingItemId]);

  const handleItemDragStart = (e: ReactPointerEvent<SVGElement>, item: FurnitureItem) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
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

    const activePointerId = e.pointerId;
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
      const drag = dragRef.current;
      if (!drag.isDragging || drag.itemId == null) return;
      ev.preventDefault?.();
      const point = getSvgCoordinates(ev);
      const state = useStore.getState();
      const rawX = point.x - drag.offsetX;
      const rawY = point.y - drag.offsetY;
      const movingItem = state.furniture.find((f) => f.id === drag.itemId);
      if (movingItem && (state.smartSnap || state.snapToGrid)) {
        const result = computeSmartSnap({
          item: movingItem,
          rawX,
          rawY,
          rooms: state.rooms,
          furniture: state.furniture,
          excludeIds: state.draggingIds,
          gridSize: state.gridSize,
          snapToGrid: state.snapToGrid,
          smartSnap: state.smartSnap,
          bypassSnap: ev.altKey,
        });
        state.setActiveSnapGuides(result.guides);
        state.moveFurniture(drag.itemId, result.x, result.y);
      } else {
        if (state.activeSnapGuides.length > 0) state.setActiveSnapGuides([]);
        state.moveFurniture(drag.itemId, rawX, rawY);
      }
    };

    const finishDrag = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', finishDrag);
      if (dragCleanupRef.current === finishDrag) dragCleanupRef.current = null;
      if (!dragRef.current.isDragging) return;
      dragRef.current = { isDragging: false, itemId: null, offsetX: 0, offsetY: 0 };
      setActiveSnapGuides([]);
      endMove();
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
      finishDrag();
    };

    dragCleanupRef.current = finishDrag;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', finishDrag);
  };

  const handleOpeningPointerDown = (e: ReactPointerEvent<SVGElement>, opening: ArchitecturalOpening) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    if (measureMode) return;

    if (openingDragCleanupRef.current) openingDragCleanupRef.current();
    selectOpening(opening.id);
    beginOpeningMove(opening.id);

    const activePointerId = e.pointerId;
    let dragging = true;
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId || !dragging) return;
      ev.preventDefault?.();
      const pt = getSvgCoordinates(ev);
      useStore.getState().moveOpening(opening.id, { x: pt.x, y: pt.y });
    };

    const finishOpeningDrag = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', finishOpeningDrag);
      if (openingDragCleanupRef.current === finishOpeningDrag) {
        openingDragCleanupRef.current = null;
      }
      if (!dragging) return;
      dragging = false;
      endOpeningMove();
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
      finishOpeningDrag();
    };

    openingDragCleanupRef.current = finishOpeningDrag;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', finishOpeningDrag);
  };

  const handleItemClick = (e: ReactMouseEvent<SVGElement>, item: FurnitureItem) => {
    e.stopPropagation();
    if (measureMode) return;
    if (e.shiftKey || e.ctrlKey || e.metaKey) return;
    selectFurniture(item.id);
  };

  const handleMeasurePick = (e: ReactPointerEvent<SVGElement>, item: FurnitureItem) => {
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

  const handleItemPointerDown = (e: ReactPointerEvent<SVGElement>, item: FurnitureItem) => {
    if (measureMode) {
      handleMeasurePick(e, item);
    } else {
      handleItemDragStart(e, item);
    }
  };

  const startRuler = (e: ReactPointerEvent<SVGSVGElement>) => {
    cancelRuler();
    setPendingItemId(null);

    const activePointerId = e.pointerId;
    const raw = getSvgCoordinates(e);
    const snappedStart = snapPoint(raw.x, raw.y, furniture, rooms);
    const start: Point2D = { x: snappedStart.x, y: snappedStart.y };
    setRulerDraft({ start, end: start, snapActive: false });

    const computeEnd = (ev: PointerEvent) => {
      const rawEnd = getSvgCoordinates(ev);
      const snapped = snapPoint(rawEnd.x, rawEnd.y, furniture, rooms);
      let point: Point2D = { x: snapped.x, y: snapped.y };
      if (ev.shiftKey) {
        point = applyAngleLock(start, point, 45);
        point = clampPointToRooms(point.x, point.y, rooms);
      }
      return { end: point, snapActive: snapped.snapped && !ev.shiftKey };
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('blur', onCancel);
      if (rulerCleanupRef.current === cleanup) {
        rulerCleanupRef.current = null;
      }
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
      const { end, snapActive } = computeEnd(ev);
      setRulerDraft({ start, end, snapActive });
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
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

    const onCancel = () => {
      cleanup();
      setRulerDraft(null);
    };

    rulerCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('blur', onCancel);
  };

  const handleUnderlayDragStart = (e: ReactPointerEvent<SVGGElement>) => {
    if ((e.pointerType === 'mouse' && e.button !== 0) || underlayTool !== 'move' || !underlay || underlay.locked) return;
    e.stopPropagation();
    e.preventDefault();
    if (underlayMoveCleanupRef.current) underlayMoveCleanupRef.current();

    const activePointerId = e.pointerId;
    const startPt = getSvgCoordinates(e);
    const originX = underlay.x;
    const originY = underlay.y;

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
      const cur = getSvgCoordinates(ev);
      updateUnderlay({
        x: Math.round((originX + (cur.x - startPt.x)) * 10) / 10,
        y: Math.round((originY + (cur.y - startPt.y)) * 10) / 10,
      });
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', cleanup);
      if (underlayMoveCleanupRef.current === cleanup) underlayMoveCleanupRef.current = null;
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
      cleanup();
    };

    underlayMoveCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', cleanup);
  };

  const startTraceRoom = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (traceCleanupRef.current) traceCleanupRef.current();
    const activePointerId = e.pointerId;
    const startPt = getSvgCoordinates(e);
    const initial = snapTracedRoomRect(
      { x1: startPt.x, y1: startPt.y, x2: startPt.x, y2: startPt.y },
      rooms,
      snapToGrid,
      gridSize
    );
    setTraceDraft(initial);

    const computeTrace = (ev: PointerEvent) => {
      const curPt = getSvgCoordinates(ev);
      const state = useStore.getState();
      return snapTracedRoomRect(
        { x1: startPt.x, y1: startPt.y, x2: curPt.x, y2: curPt.y },
        state.rooms,
        state.snapToGrid,
        state.gridSize
      );
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('blur', onCancel);
      if (traceCleanupRef.current === cleanup) traceCleanupRef.current = null;
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
      setTraceDraft(computeTrace(ev));
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
      const snapped = computeTrace(ev);
      cleanup();
      setTraceDraft(null);
      if (!snapped.tooSmall && !snapped.overlapsExisting) {
        useStore.getState().addTracedRoom(snapped.rect);
      }
    };

    const onCancel = () => {
      cleanup();
      setTraceDraft(null);
    };

    traceCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('blur', onCancel);
  };

  const handleSvgPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (underlayTool === 'calibrate' && underlayCalibrationPoints?.p1 && !underlayCalibrationPoints?.p2) {
      setCalHover(getSvgCoordinates(e));
    }
  };

  const handleSvgPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    if (underlayTool === 'calibrate') {
      e.preventDefault();
      e.stopPropagation();
      const pt = getSvgCoordinates(e);
      const cur = underlayCalibrationPoints;
      if (!cur?.p1 || cur?.p2) {
        setUnderlayCalibrationPoints({ p1: pt, p2: null });
        setCalHover(pt);
      } else if (Math.hypot(pt.x - cur.p1.x, pt.y - cur.p1.y) >= 1) {
        setUnderlayCalibrationPoints({ p1: cur.p1, p2: pt });
        setCalHover(null);
      }
      return;
    }

    if (underlayTool === 'trace-room') {
      e.preventDefault();
      e.stopPropagation();
      startTraceRoom(e);
      return;
    }

    if (measureMode) {
      e.preventDefault();
      startRuler(e);
      return;
    }

    if (e.pointerType !== 'touch' || activeTouchesRef.current.size <= 1) {
      startPan(e);
    }
  };

  const handleDragOver = (e: DragEvent<SVGSVGElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDrop = (e: DragEvent<SVGSVGElement>) => {
    e.preventDefault();
    e.stopPropagation();

    const data = e.dataTransfer.getData('application/json');
    if (!data) return;

    try {
      const draggedItem = JSON.parse(data) as Partial<FurnitureItem> & {
        isOpening?: boolean;
        kind?: OpeningKind;
      };
      const { x, y } = getSvgCoordinates(e);

      if (draggedItem.isOpening) {
        const openingWidth = Number(draggedItem.width) || 90;
        const anchor = findNearestWallAnchor(x, y, rooms, furniture, openingWidth);
        if (anchor) {
          let snappedOffset = anchor.offset;
          if (snapToGrid && gridSize > 0) {
            snappedOffset = Math.round(snappedOffset / gridSize) * gridSize;
          }
          addOpening({
            ...draggedItem,
            kind: draggedItem.kind || (draggedItem.type as OpeningKind),
            hostType: anchor.hostType,
            roomId: anchor.hostType === 'room' ? (anchor.roomId ?? null) : null,
            wall: anchor.hostType === 'room' ? (anchor.wall ?? null) : null,
            partitionId: anchor.hostType === 'partition' ? (anchor.partitionId ?? null) : null,
            offset: snappedOffset,
          });
        } else {
          addOpeningToActiveRoom({
            ...draggedItem,
            kind: draggedItem.kind || (draggedItem.type as OpeningKind),
          });
        }
        return;
      }

      const itemW = Number(draggedItem.width) || 60;
      const itemD = Number(draggedItem.depth) || 60;
      let targetX = x - itemW / 2;
      let targetY = y - itemD / 2;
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

  const draftResult: MeasurementGraphicData | null = rulerDraft
    ? {
        type: 'ruler',
        a: rulerDraft.start,
        b: rulerDraft.end,
        distance: distanceBetween(rulerDraft.start, rulerDraft.end),
        overlap: false,
      }
    : null;

  const resolvedMeasurements = measurements
    .map((measurement) => ({
      id: measurement.id,
      result: getMeasurementResult(measurement, furniture),
    }))
    .filter((entry): entry is { id: string | number; result: NonNullable<typeof entry.result> } =>
      Boolean(entry.result)
    );

  return (
    <>
      {measureMode && (
        <div className="measure-hint">
          {pendingItem ? (
            <>
              {t('plan2d.measurePending', { name: pendingItem.name })}
              <span className="measure-hint-muted"> · {t('plan2d.measurePendingMuted')}</span>
            </>
          ) : (
            <>
              📏 {t('plan2d.measureIdle')}
              <span className="measure-hint-muted"> · {t('plan2d.measureIdleMuted')}</span>
            </>
          )}
        </div>
      )}

      <svg
        ref={svgRef}
        className="room-grid"
        data-full-viewbox={`${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.depth}`}
        viewBox={`${viewBounds.minX} ${viewBounds.minY} ${viewBounds.width} ${viewBounds.depth}`}
        style={{
          background: isEvening ? '#242c3d' : '#eef1f4',
          cursor: isPanning
            ? 'grabbing'
            : underlayTool === 'calibrate' || underlayTool === 'trace-room' || measureMode
              ? 'crosshair'
              : 'grab',
          display: 'block',
        }}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={() => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false;
            return;
          }
          if (underlayTool === 'none') clearSelection();
        }}
        onPointerDownCapture={handleSvgPointerDownCapture}
        onPointerMove={handleSvgPointerMove}
        onPointerDown={handleSvgPointerDown}
      >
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
          <RoomFloorPatterns2D roomVisuals={roomVisuals} />
        </defs>

        {activeUnderlay && underlayDataUrl && (() => {
          const ucx = activeUnderlay.x + activeUnderlay.widthCm / 2;
          const ucy = activeUnderlay.y + activeUnderlay.heightCm / 2;
          const rotTransform = activeUnderlay.rotationDeg
            ? `rotate(${activeUnderlay.rotationDeg} ${ucx} ${ucy})`
            : undefined;
          const canMoveUnderlay = underlayTool === 'move' && !activeUnderlay.locked;
          return (
            <g
              className="underlay-layer"
              transform={rotTransform}
              onPointerDown={handleUnderlayDragStart}
              style={{
                cursor: canMoveUnderlay ? 'grab' : 'inherit',
                pointerEvents: canMoveUnderlay ? 'all' : 'none',
              }}
            >
              <image
                href={underlayDataUrl}
                x={activeUnderlay.x}
                y={activeUnderlay.y}
                width={activeUnderlay.widthCm}
                height={activeUnderlay.heightCm}
                opacity={activeUnderlay.opacity ?? 0.48}
                preserveAspectRatio="none"
              />
              {canMoveUnderlay && (
                <rect
                  x={activeUnderlay.x}
                  y={activeUnderlay.y}
                  width={activeUnderlay.widthCm}
                  height={activeUnderlay.heightCm}
                  fill="none"
                  stroke="#0d6efd"
                  strokeWidth={2 * getLabelScale(viewBounds)}
                  strokeDasharray="10 6"
                />
              )}
            </g>
          );
        })()}

        <RoomShellLayer2D
          roomVisuals={roomVisuals}
          sharedDividingWalls={sharedDividingWalls}
          activeRoomId={activeRoomId}
          viewBounds={viewBounds}
          isEvening={isEvening}
          underlayVisible={underlayVisible}
          underlayTool={underlayTool}
          measureMode={measureMode}
          suppressClickRef={suppressClickRef}
          onSelectRoom={setActiveRoom}
        />

        <FurnitureLayer2D
          furniture={furniture}
          roomVisuals={roomVisuals}
          selectedId={selectedId}
          selectedIds={selectedIds}
          measureMode={measureMode}
          pendingItemId={pendingItemId}
          collidingIds={collisions.collidingIds}
          shadowsEnabled={shadowsEnabled}
          isEvening={isEvening}
          showDimensions={showDimensions}
          underlayTool={underlayTool}
          onItemClick={handleItemClick}
          onItemPointerDown={handleItemPointerDown}
        />

        <OpeningsLayer2D
          openings={openings}
          rooms={rooms}
          furniture={furniture}
          selectedOpeningId={selectedOpeningId}
          measureMode={measureMode}
          showDimensions={showDimensions}
          underlayTool={underlayTool}
          onSelectOpening={selectOpening}
          onOpeningPointerDown={handleOpeningPointerDown}
        />

        <CollisionsAndGuidesLayer2D
          collisions={collisions}
          activeSnapGuides={activeSnapGuides}
          viewBounds={viewBounds}
        />

        <ErgonomicsLayer2D
          ergonomics={ergonomics}
          viewBounds={viewBounds}
          blockedLabel={t('plan2d.blocked')}
        />

        <MeasurementsAndRulerLayer2D
          resolvedMeasurements={resolvedMeasurements}
          draftResult={draftResult}
          rulerDraft={rulerDraft}
          viewBounds={viewBounds}
        />

        <UnderlayOverlaysLayer2D
          underlayTool={underlayTool}
          underlayCalibrationPoints={underlayCalibrationPoints}
          calHover={calHover}
          traceDraft={traceDraft}
          viewBounds={viewBounds}
          bounds={bounds}
          traceOverlapLabel={t('plan2d.traceOverlap')}
          traceMinSizeLabel={(w, d) => t('plan2d.traceMinSize', { w, d })}
        />
      </svg>

      <ZoomControls2D
        viewport={viewport}
        showErgonomics={showErgonomics}
        onZoomIn={() => zoomAtPoint(viewport.zoom * 1.25)}
        onZoomOut={() => zoomAtPoint(viewport.zoom / 1.25)}
        onReset={resetViewport}
        zoomOutLabel={t('plan2d.zoomOut')}
        zoomInLabel={t('plan2d.zoomIn')}
        fitViewLabel={t('plan2d.fitView')}
      />
    </>
  );
}

export default Room2D;
