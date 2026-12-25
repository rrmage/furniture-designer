import { type ChangeEvent, type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileImage,
  Loader2,
  Lock,
  Move,
  RotateCcw,
  RotateCw,
  Ruler,
  SquarePlus,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import { processUnderlayFile } from '../utils/underlay';
import { StudioAlert, StudioButton, StudioInput, StudioSwitch } from './ui/StudioPrimitives';

function UnderlayControls() {
  const {
    rooms,
    activeRoomId,
    removeRoom,
    underlay,
    underlayDataUrl,
    underlayTool,
    underlayCalibrationPoints,
    setUnderlayPanelOpen,
    setUnderlayTool,
    setUnderlayCalibrationPoints,
    setUnderlayImage,
    setUnderlayPdfPage,
    updateUnderlay,
    calibrateUnderlayScale,
    clearUnderlay,
  } = useStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [calValue, setCalValue] = useState('300');
  const [calUnit, setCalUnit] = useState<'cm' | 'm'>('cm');

  const p1 = underlayCalibrationPoints?.p1 || null;
  const p2 = underlayCalibrationPoints?.p2 || null;

  const currentSpanCm = useMemo(() => {
    if (!p1 || !p2) return 0;
    return Math.hypot(p2.x - p1.x, p2.y - p1.y);
  }, [p1, p2]);

  const hasBothCalPoints = Boolean(p1 && p2);

  useEffect(() => {
    if (hasBothCalPoints && currentSpanCm > 0) {
      const roundedCm = Math.max(10, Math.round(currentSpanCm));
      setCalValue(calUnit === 'm' ? (roundedCm / 100).toFixed(2) : String(roundedCm));
    }
    // Only prefill when user finishes picking A & B
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasBothCalPoints]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      const parsed = await processUnderlayFile(file, 1);
      setUnderlayImage(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load floor plan file.');
    } finally {
      setBusy(false);
    }
  };

  const handlePageSwitch = async (nextPage: number) => {
    if (!underlay || underlay.fileType !== 'pdf' || busy) return;
    setError('');
    setBusy(true);
    try {
      await setUnderlayPdfPage(nextPage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not switch PDF page.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyCalibration = (e?: FormEvent<HTMLFormElement>) => {
    e?.preventDefault?.();
    const numeric = Number(String(calValue).replace(',', '.'));
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError('Enter a valid positive distance.');
      return;
    }
    const cm = calUnit === 'm' ? numeric * 100 : numeric;
    if (cm < 10 || cm > 20000) {
      setError('Real-world distance must be between 10 cm and 200 m.');
      return;
    }
    setError('');
    calibrateUnderlayScale(cm);
  };

  const handleUnitToggle = (nextUnit: 'cm' | 'm') => {
    if (nextUnit === calUnit) return;
    const numeric = Number(String(calValue).replace(',', '.'));
    if (Number.isFinite(numeric) && numeric > 0) {
      setCalValue(
        nextUnit === 'm'
          ? (numeric / 100).toFixed(2)
          : String(Math.round(numeric * 100))
      );
    }
    setCalUnit(nextUnit);
  };

  const activeRoom = rooms.find((r) => r.id === activeRoomId) || rooms[0];
  const activeUnderlay = underlay && underlayDataUrl ? underlay : null;

  return (
    <aside
      className="absolute left-3 top-3 z-20 flex max-h-[calc(100%-24px)] w-[312px] max-w-[calc(100%-24px)] flex-col rounded-xl border border-slate-200 bg-white/95 shadow-[0_12px_32px_rgba(15,23,42,0.14)] backdrop-blur-md"
      aria-label="Floorplan underlay controls"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <FileImage className="h-4 w-4 shrink-0 text-blue-700" />
          <div className="min-w-0">
            <h3 className="truncate text-xs font-semibold text-slate-900">
              Floorplan Underlay
            </h3>
            {activeUnderlay ? (
              <p className="truncate text-[10px] text-slate-500">
                {activeUnderlay.fileName} ·{' '}
                <span className={activeUnderlay.calibrated ? 'font-medium text-emerald-700' : 'text-amber-700'}>
                  {activeUnderlay.calibrated ? 'Calibrated' : 'Not calibrated'}
                </span>
              </p>
            ) : (
              <p className="text-[10px] text-slate-500">PNG, JPG, SVG, or BTI PDF</p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setUnderlayPanelOpen(false)}
          className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close underlay panel"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="studio-scroll flex-1 space-y-3 overflow-y-auto p-3 text-xs">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,application/pdf,.png,.jpg,.jpeg,.webp,.svg,.pdf"
          className="hidden"
          onChange={handleFileChange}
        />

        {error && (
          <StudioAlert variant="danger" onClose={() => setError('')}>
            {error}
          </StudioAlert>
        )}

        <div className="flex items-center gap-1.5">
          <StudioButton
            variant={activeUnderlay ? 'secondary' : 'primary'}
            className="flex-1"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            <span>{activeUnderlay ? 'Replace Plan' : 'Upload Plan (PNG / PDF)'}</span>
          </StudioButton>

          {activeUnderlay && (
            <StudioButton
              variant="outline-danger"
              size="sm"
              disabled={busy}
              onClick={clearUnderlay}
              title="Remove floorplan underlay"
              aria-label="Remove floorplan underlay"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </StudioButton>
          )}
        </div>

        {activeUnderlay && activeUnderlay.fileType === 'pdf' && activeUnderlay.pageCount > 1 && (
          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
            <span className="text-[11px] font-medium text-slate-600">
              PDF Page {activeUnderlay.pageNumber} / {activeUnderlay.pageCount}
            </span>
            <div className="flex items-center gap-1">
              <StudioButton
                size="xs"
                disabled={busy || activeUnderlay.pageNumber <= 1}
                onClick={() => handlePageSwitch(activeUnderlay.pageNumber - 1)}
                aria-label="Previous PDF page"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </StudioButton>
              <StudioButton
                size="xs"
                disabled={busy || activeUnderlay.pageNumber >= activeUnderlay.pageCount}
                onClick={() => handlePageSwitch(activeUnderlay.pageNumber + 1)}
                aria-label="Next PDF page"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </StudioButton>
            </div>
          </div>
        )}

        {activeUnderlay && (
          <>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-slate-500">
                <span>Plan Tools</span>
                {underlayTool !== 'none' && (
                  <button
                    type="button"
                    onClick={() => setUnderlayTool('none')}
                    className="text-[10px] font-medium text-blue-700 hover:underline"
                  >
                    Done
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <StudioButton
                  active={underlayTool === 'calibrate'}
                  onClick={() => setUnderlayTool(underlayTool === 'calibrate' ? 'none' : 'calibrate')}
                  title="Pick 2 points on a known wall dimension to calibrate scale"
                >
                  <Ruler className="h-3.5 w-3.5" />
                  <span>Calibrate</span>
                </StudioButton>
                <StudioButton
                  active={underlayTool === 'trace-room'}
                  onClick={() => setUnderlayTool(underlayTool === 'trace-room' ? 'none' : 'trace-room')}
                  title="Drag rectangles on the plan to trace rooms"
                >
                  <SquarePlus className="h-3.5 w-3.5" />
                  <span>Trace</span>
                </StudioButton>
                <StudioButton
                  active={underlayTool === 'move'}
                  disabled={activeUnderlay.locked}
                  onClick={() => setUnderlayTool(underlayTool === 'move' ? 'none' : 'move')}
                  title={activeUnderlay.locked ? 'Unlock plan to move' : 'Drag underlay position on canvas'}
                >
                  <Move className="h-3.5 w-3.5" />
                  <span>Move</span>
                </StudioButton>
              </div>
            </div>

            {underlayTool === 'calibrate' && (
              <div className="space-y-2 rounded-lg border border-blue-200 bg-blue-50/70 p-2.5">
                {!p1 ? (
                  <p className="text-[11px] leading-relaxed text-blue-900">
                    <strong>Step 1:</strong> Click point <strong>A</strong> on one end of a known wall or dimension line.
                  </p>
                ) : !p2 ? (
                  <div className="space-y-1.5">
                    <p className="text-[11px] leading-relaxed text-blue-900">
                      <strong>Step 2:</strong> Click point <strong>B</strong> at the other end of the same span.
                    </p>
                    <StudioButton
                      size="xs"
                      onClick={() => setUnderlayCalibrationPoints(null)}
                    >
                      Repick A
                    </StudioButton>
                  </div>
                ) : (
                  <form onSubmit={handleApplyCalibration} className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-blue-900">
                      <span>Current span:</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {Math.round(currentSpanCm)} cm
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StudioInput
                        type="number"
                        step="any"
                        min="0.1"
                        value={calValue}
                        onChange={(e) => setCalValue(e.target.value)}
                        aria-label="Real-world span distance"
                        className="font-mono"
                      />
                      <div className="inline-flex shrink-0 rounded-md border border-slate-200 bg-white p-0.5">
                        <button
                          type="button"
                          onClick={() => handleUnitToggle('cm')}
                          className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                            calUnit === 'cm' ? 'bg-slate-900 text-white' : 'text-slate-600'
                          }`}
                        >
                          cm
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUnitToggle('m')}
                          className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                            calUnit === 'm' ? 'bg-slate-900 text-white' : 'text-slate-600'
                          }`}
                        >
                          m
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StudioButton
                        type="submit"
                        variant="accent"
                        className="flex-1"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Apply Scale</span>
                      </StudioButton>
                      <StudioButton
                        onClick={() => setUnderlayCalibrationPoints(null)}
                      >
                        Repick
                      </StudioButton>
                    </div>
                  </form>
                )}
              </div>
            )}

            {underlayTool === 'trace-room' && (
              <div className="space-y-1.5 rounded-lg border border-emerald-200 bg-emerald-50/75 p-2.5 text-[11px] leading-relaxed text-emerald-950">
                <p>
                  Drag across any room outline on the underlay to create it. Adjacent room edges snap automatically.
                </p>
                {rooms.length > 1 && activeRoom && (
                  <div className="flex items-center justify-between pt-0.5">
                    <span className="truncate text-[10px] text-emerald-800">
                      Active: {activeRoom.name} ({activeRoom.width}×{activeRoom.depth})
                    </span>
                    <button
                      type="button"
                      onClick={() => removeRoom(activeRoom.id)}
                      className="shrink-0 text-[10px] font-semibold text-red-700 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2.5 border-t border-slate-100 pt-2.5">
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] text-slate-600">
                  <span>Opacity</span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {Math.round((activeUnderlay.opacity || 0.48) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={2}
                  value={Math.round((activeUnderlay.opacity || 0.48) * 100)}
                  onChange={(e) => updateUnderlay({ opacity: Number(e.target.value) / 100 })}
                  aria-label="Underlay opacity"
                  className="h-1.5 w-full cursor-pointer accent-slate-900"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-600">Rotation</span>
                <div className="flex items-center gap-1">
                  <StudioButton
                    size="xs"
                    onClick={() => updateUnderlay({ rotationDeg: (activeUnderlay.rotationDeg || 0) - 90 })}
                    title="Rotate 90° counter-clockwise"
                    aria-label="Rotate 90 degrees counter-clockwise"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </StudioButton>
                  <StudioButton
                    size="xs"
                    onClick={() => updateUnderlay({ rotationDeg: 0 })}
                    className="min-w-[44px] font-mono tabular-nums"
                    title="Reset rotation to 0°"
                  >
                    {Math.round(activeUnderlay.rotationDeg || 0)}°
                  </StudioButton>
                  <StudioButton
                    size="xs"
                    onClick={() => updateUnderlay({ rotationDeg: (activeUnderlay.rotationDeg || 0) + 90 })}
                    title="Rotate 90° clockwise"
                    aria-label="Rotate 90 degrees clockwise"
                  >
                    <RotateCw className="h-3 w-3" />
                  </StudioButton>
                </div>
              </div>

              <div className="space-y-1.5 pt-0.5">
                <StudioSwitch
                  id="underlay-visible-switch"
                  className="w-full"
                  checked={activeUnderlay.visible}
                  onChange={(val) => updateUnderlay({ visible: val })}
                  label={(
                    <span className="inline-flex items-center gap-1.5">
                      {activeUnderlay.visible ? <Eye className="h-3.5 w-3.5 text-slate-500" /> : <EyeOff className="h-3.5 w-3.5 text-slate-400" />}
                      <span>Show underlay in 2D</span>
                    </span>
                  )}
                />
                <StudioSwitch
                  id="underlay-3d-switch"
                  className="w-full"
                  checked={activeUnderlay.showIn3D}
                  onChange={(val) => updateUnderlay({ showIn3D: val })}
                  label="Show underlay on 3D floor"
                />
                <StudioSwitch
                  id="underlay-lock-switch"
                  className="w-full"
                  checked={activeUnderlay.locked}
                  onChange={(val) => {
                    updateUnderlay({ locked: val });
                    if (val && underlayTool === 'move') setUnderlayTool('none');
                  }}
                  label={(
                    <span className="inline-flex items-center gap-1.5">
                      {activeUnderlay.locked ? <Lock className="h-3.5 w-3.5 text-amber-600" /> : <Unlock className="h-3.5 w-3.5 text-slate-400" />}
                      <span>Lock plan position</span>
                    </span>
                  )}
                />
              </div>

              <div className="flex items-center justify-between rounded-md bg-slate-50 px-2.5 py-1.5 text-[10px] text-slate-500">
                <span>World footprint</span>
                <span className="font-mono font-medium tabular-nums text-slate-700">
                  {Math.round(activeUnderlay.widthCm)} × {Math.round(activeUnderlay.heightCm)} cm
                </span>
              </div>
            </div>
          </>
        )}

        {!activeUnderlay && (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-3 text-[11px] leading-relaxed text-slate-500">
            Upload a scanned BTI floorplan image or PDF, set scale between two known points, then drag rectangles to trace rooms directly over the drawing.
          </div>
        )}
      </div>
    </aside>
  );
}

export default UnderlayControls;
