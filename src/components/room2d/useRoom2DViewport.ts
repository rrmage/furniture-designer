import { type PointerEvent as ReactPointerEvent, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Point2D, RoomBounds } from '../../types/domain';
import { MAX_ZOOM_2D, MIN_ZOOM_2D, type Viewport2DState } from './room2dHelpers';

interface UseRoom2DViewportOptions {
  svgRef: RefObject<SVGSVGElement | null>;
  bounds: RoomBounds;
  onPinchStart?: () => void;
}

export function useRoom2DViewport({ svgRef, bounds, onPinchStart }: UseRoom2DViewportOptions) {
  const [viewport, setViewport] = useState<Viewport2DState>({
    zoom: 1,
    panX: 0,
    panY: 0,
  });
  const [isPanning, setIsPanning] = useState(false);

  const viewBounds = useMemo<RoomBounds>(() => {
    const vbW = bounds.width / viewport.zoom;
    const vbD = bounds.depth / viewport.zoom;
    const cx = bounds.minX + bounds.width / 2 + viewport.panX;
    const cy = bounds.minY + bounds.depth / 2 + viewport.panY;
    const minX = cx - vbW / 2;
    const minY = cy - vbD / 2;
    return {
      ...bounds,
      minX,
      maxX: minX + vbW,
      minY,
      maxY: minY + vbD,
      width: vbW,
      depth: vbD,
      centerX: cx,
      centerY: cy,
    };
  }, [bounds, viewport]);

  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const boundsRef = useRef(bounds);
  boundsRef.current = bounds;
  const onPinchStartRef = useRef(onPinchStart);
  onPinchStartRef.current = onPinchStart;

  const panCleanupRef = useRef<(() => void) | null>(null);
  const pinchCleanupRef = useRef<(() => void) | null>(null);
  const activeTouchesRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const suppressClickRef = useRef(false);
  const spaceHeldRef = useRef(false);

  const getSvgCoordinates = useCallback((e: { clientX: number; clientY: number }): Point2D => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const loc = pt.matrixTransform(ctm.inverse());
    return { x: loc.x, y: loc.y };
  }, [svgRef]);

  const clampPan = useCallback((panX: number, panY: number, b: RoomBounds) => {
    const maxPanX = Math.max(150, b.width * 0.75);
    const maxPanY = Math.max(150, b.depth * 0.75);
    return {
      panX: Math.max(-maxPanX, Math.min(maxPanX, panX)),
      panY: Math.max(-maxPanY, Math.min(maxPanY, panY)),
    };
  }, []);

  const zoomAtPoint = useCallback((nextZoomRaw: number, clientX?: number, clientY?: number) => {
    const svg = svgRef.current;
    const b = boundsRef.current;
    const nextZoom = Math.max(MIN_ZOOM_2D, Math.min(MAX_ZOOM_2D, nextZoomRaw));

    if (!svg || clientX == null || clientY == null) {
      setViewport((prev) => ({ ...prev, zoom: nextZoom }));
      return;
    }

    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0 || b.width <= 0 || b.depth <= 0) {
      setViewport((prev) => ({ ...prev, zoom: nextZoom }));
      return;
    }

    const anchor = getSvgCoordinates({ clientX, clientY });
    const fitPxPerUnit = Math.min(rect.width / b.width, rect.height / b.depth);
    const nextPxPerUnit = fitPxPerUnit * nextZoom;
    if (!Number.isFinite(nextPxPerUnit) || nextPxPerUnit <= 0) {
      setViewport((prev) => ({ ...prev, zoom: nextZoom }));
      return;
    }

    const dxPx = clientX - (rect.left + rect.width / 2);
    const dyPx = clientY - (rect.top + rect.height / 2);
    const nextCenterX = anchor.x - dxPx / nextPxPerUnit;
    const nextCenterY = anchor.y - dyPx / nextPxPerUnit;
    const baseCenterX = b.minX + b.width / 2;
    const baseCenterY = b.minY + b.depth / 2;
    const clamped = clampPan(nextCenterX - baseCenterX, nextCenterY - baseCenterY, b);

    setViewport({ zoom: nextZoom, panX: clamped.panX, panY: clamped.panY });
  }, [clampPan, getSvgCoordinates, svgRef]);

  const resetViewport = useCallback(() => {
    setViewport({ zoom: 1, panX: 0, panY: 0 });
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return undefined;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018));
      zoomAtPoint(viewportRef.current.zoom * factor, e.clientX, e.clientY);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [svgRef, zoomAtPoint]);

  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isTypingTarget(e.target)) {
        spaceHeldRef.current = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spaceHeldRef.current = false;
      }
    };
    const onBlur = () => {
      spaceHeldRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => () => {
    if (panCleanupRef.current) panCleanupRef.current();
    if (pinchCleanupRef.current) pinchCleanupRef.current();
  }, []);

  const startPan = useCallback((e: ReactPointerEvent<SVGSVGElement>) => {
    if (panCleanupRef.current) panCleanupRef.current();
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const b = boundsRef.current;
    const startZoom = viewportRef.current.zoom;
    const pxPerUnit = Math.min(rect.width / b.width, rect.height / b.depth) * startZoom;
    if (!Number.isFinite(pxPerUnit) || pxPerUnit <= 0) return;

    const activePointerId = e.pointerId;
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const startPanX = viewportRef.current.panX;
    const startPanY = viewportRef.current.panY;
    let didPan = false;

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
      const dxPx = ev.clientX - startClientX;
      const dyPx = ev.clientY - startClientY;
      if (!didPan) {
        if (Math.hypot(dxPx, dyPx) < 4) return;
        didPan = true;
        suppressClickRef.current = true;
        setIsPanning(true);
      }
      ev.preventDefault?.();
      const clamped = clampPan(
        startPanX - dxPx / pxPerUnit,
        startPanY - dyPx / pxPerUnit,
        boundsRef.current
      );
      setViewport((prev) => ({ ...prev, panX: clamped.panX, panY: clamped.panY }));
    };

    const finish = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', finish);
      if (panCleanupRef.current === finish) panCleanupRef.current = null;
      setIsPanning(false);
      if (didPan) {
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
      finish();
    };

    panCleanupRef.current = finish;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', finish);
  }, [clampPan, svgRef]);

  const handleSvgPointerDownCapture = useCallback((e: ReactPointerEvent<SVGSVGElement>) => {
    suppressClickRef.current = false;
    if (e.button === 1 || (spaceHeldRef.current && e.button === 0)) {
      e.preventDefault();
      e.stopPropagation();
      startPan(e);
      return;
    }

    if (e.pointerType !== 'touch') return;
    activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activeTouchesRef.current.size !== 2) return;

    onPinchStartRef.current?.();
    if (panCleanupRef.current) panCleanupRef.current();
    if (pinchCleanupRef.current) pinchCleanupRef.current();

    suppressClickRef.current = true;
    const pts = Array.from(activeTouchesRef.current.values());
    const startDist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
    const startMid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    const startZoom = viewportRef.current.zoom;
    const anchorSvg = getSvgCoordinates({ clientX: startMid.x, clientY: startMid.y });

    const onMove = (ev: PointerEvent) => {
      if (!activeTouchesRef.current.has(ev.pointerId)) return;
      activeTouchesRef.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (activeTouchesRef.current.size < 2) return;

      const curPts = Array.from(activeTouchesRef.current.values());
      const curDist = Math.max(10, Math.hypot(curPts[1].x - curPts[0].x, curPts[1].y - curPts[0].y));
      const curMid = { x: (curPts[0].x + curPts[1].x) / 2, y: (curPts[0].y + curPts[1].y) / 2 };

      const svg = svgRef.current;
      const b = boundsRef.current;
      if (!svg || b.width <= 0 || b.depth <= 0) return;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const nextZoom = Math.max(MIN_ZOOM_2D, Math.min(MAX_ZOOM_2D, startZoom * (curDist / startDist)));
      const fitPxPerUnit = Math.min(rect.width / b.width, rect.height / b.depth);
      const nextPxPerUnit = fitPxPerUnit * nextZoom;
      const dxPx = curMid.x - (rect.left + rect.width / 2);
      const dyPx = curMid.y - (rect.top + rect.height / 2);
      const nextCenterX = anchorSvg.x - dxPx / nextPxPerUnit;
      const nextCenterY = anchorSvg.y - dyPx / nextPxPerUnit;
      const clamped = clampPan(
        nextCenterX - (b.minX + b.width / 2),
        nextCenterY - (b.minY + b.depth / 2),
        b
      );
      setViewport({ zoom: nextZoom, panX: clamped.panX, panY: clamped.panY });
    };

    const finishPinch = (ev?: PointerEvent) => {
      if (ev) {
        activeTouchesRef.current.delete(ev.pointerId);
        if (activeTouchesRef.current.size >= 2) return;
      } else {
        activeTouchesRef.current.clear();
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onTouchEnd);
      window.removeEventListener('pointercancel', onTouchEnd);
      window.removeEventListener('blur', onBlur);
      if (pinchCleanupRef.current === cleanup) pinchCleanupRef.current = null;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    };

    const onTouchEnd = (ev: PointerEvent) => finishPinch(ev);
    const onBlur = () => finishPinch();
    const cleanup = () => finishPinch();

    pinchCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onTouchEnd);
    window.addEventListener('pointercancel', onTouchEnd);
    window.addEventListener('blur', onBlur);
  }, [clampPan, getSvgCoordinates, startPan, svgRef]);

  return {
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
  };
}
