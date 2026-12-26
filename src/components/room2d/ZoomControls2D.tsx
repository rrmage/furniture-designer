import { Maximize2, Minus, Plus } from 'lucide-react';
import { MAX_ZOOM_2D, MIN_ZOOM_2D, type Viewport2DState } from './room2dHelpers';

interface ZoomControls2DProps {
  viewport: Viewport2DState;
  showErgonomics: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  zoomOutLabel: string;
  zoomInLabel: string;
  fitViewLabel: string;
}

export function ZoomControls2D({
  viewport,
  showErgonomics,
  onZoomIn,
  onZoomOut,
  onReset,
  zoomOutLabel,
  zoomInLabel,
  fitViewLabel,
}: ZoomControls2DProps) {
  const isModified = viewport.zoom !== 1 || Math.abs(viewport.panX) > 1 || Math.abs(viewport.panY) > 1;

  return (
    <div
      className={`absolute z-10 flex items-center gap-0.5 rounded-xl border border-slate-200 bg-white/95 p-1 shadow-md ${
        showErgonomics
          ? 'right-2.5 top-2.5 sm:right-auto sm:top-auto sm:left-3 sm:bottom-3'
          : 'left-2.5 bottom-2.5 sm:left-3 sm:bottom-3'
      }`}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={onZoomOut}
        disabled={viewport.zoom <= MIN_ZOOM_2D + 0.01}
        title={zoomOutLabel}
        aria-label={zoomOutLabel}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-35 sm:h-7 sm:w-7"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onReset}
        title={fitViewLabel}
        aria-label={fitViewLabel}
        className="min-w-[46px] rounded-lg px-1.5 py-1 text-center font-mono text-[11px] font-semibold tabular-nums text-slate-700 transition-colors hover:bg-slate-100"
      >
        {Math.round(viewport.zoom * 100)}%
      </button>
      <button
        type="button"
        onClick={onZoomIn}
        disabled={viewport.zoom >= MAX_ZOOM_2D - 0.01}
        title={zoomInLabel}
        aria-label={zoomInLabel}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-35 sm:h-7 sm:w-7"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
      {isModified && (
        <>
          <span className="mx-0.5 h-4 w-px bg-slate-200" aria-hidden="true" />
          <button
            type="button"
            onClick={onReset}
            title={fitViewLabel}
            aria-label={fitViewLabel}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-blue-700 transition-colors hover:bg-blue-50 sm:h-7 sm:w-7"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </>
      )}
    </div>
  );
}
