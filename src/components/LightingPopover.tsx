import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { type LucideIcon, Moon, RotateCcw, SlidersHorizontal, Sun, Sunrise, Sunset } from 'lucide-react';
import { type LightingPresetInput, useStore } from '../store/useStore';
import { StudioButton, StudioSwitch } from './ui/StudioPrimitives';

interface LightingPresetConfig extends LightingPresetInput {
  id: string;
  label: string;
  Icon: LucideIcon;
}

const LIGHTING_PRESETS: LightingPresetConfig[] = [
  {
    id: 'morning',
    label: 'Morning',
    Icon: Sunrise,
    lightingMode: 'day',
    sunIntensity: 1.05,
    ambientIntensity: 0.95,
    sunAzimuth: -58,
    sunElevation: 32,
    shadowSoftness: 3.5,
    shadowIntensity: 0.95,
  },
  {
    id: 'noon',
    label: 'Noon',
    Icon: Sun,
    lightingMode: 'day',
    sunIntensity: 1.3,
    ambientIntensity: 1.05,
    sunAzimuth: 22,
    sunElevation: 72,
    shadowSoftness: 2,
    shadowIntensity: 1.05,
  },
  {
    id: 'golden',
    label: 'Golden',
    Icon: Sunset,
    lightingMode: 'day',
    sunIntensity: 1.35,
    ambientIntensity: 0.72,
    sunAzimuth: 68,
    sunElevation: 20,
    shadowSoftness: 4,
    shadowIntensity: 1.2,
  },
  {
    id: 'evening',
    label: 'Evening',
    Icon: Moon,
    lightingMode: 'evening',
    sunIntensity: 0.9,
    ambientIntensity: 0.85,
    sunAzimuth: -38,
    sunElevation: 42,
    shadowSoftness: 5,
    shadowIntensity: 1.0,
  },
];

interface SliderRowProps {
  id: string;
  label: string;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
}

function SliderRow({ id, label, valueText, min, max, step, value, onChange, disabled = false }: SliderRowProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <label htmlFor={id} className={disabled ? 'text-slate-400' : 'text-slate-600'}>
          {label}
        </label>
        <span className={`font-mono tabular-nums ${disabled ? 'text-slate-300' : 'text-slate-800 font-medium'}`}>
          {valueText}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={value}
        onChange={onChange}
        className="w-full disabled:opacity-45"
      />
    </div>
  );
}

function LightingPopover() {
  const {
    lightingMode,
    shadowsEnabled,
    setShadowsEnabled,
    sunIntensity,
    setSunIntensity,
    ambientIntensity,
    setAmbientIntensity,
    sunAzimuth,
    setSunAzimuth,
    sunElevation,
    setSunElevation,
    shadowSoftness,
    setShadowSoftness,
    shadowIntensity,
    setShadowIntensity,
    applyLightingPreset,
    resetLightingSettings,
  } = useStore();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && e.target instanceof Node && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const isModified =
    sunIntensity !== 1 ||
    ambientIntensity !== 1 ||
    shadowSoftness !== 3 ||
    shadowIntensity !== 1 ||
    sunAzimuth !== 38 ||
    sunElevation !== 52;

  return (
    <div ref={rootRef} className="relative">
      <StudioButton
        variant="secondary"
        active={open || isModified}
        size="sm"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        title="Adjust sun intensity, angle, ambient fill, and shadow softness"
      >
        <SlidersHorizontal className="h-3.5 w-3.5" />
        <span>Lighting</span>
      </StudioButton>

      {open && (
        <div
          id="lighting-controls-popover"
          role="dialog"
          aria-label="Sun and ambient lighting"
          className="absolute right-0 top-[calc(100%+6px)] z-40 w-[272px] rounded-xl border border-slate-200 bg-white shadow-[0_14px_34px_rgba(15,23,42,0.14)]"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5">
            <span className="text-xs font-semibold text-slate-900">Sun &amp; Ambient Lighting</span>
            <button
              type="button"
              onClick={resetLightingSettings}
              title="Reset lighting and shadow sliders"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:text-blue-800"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>

          <div className="p-3.5 space-y-3">
            <div className="grid grid-cols-4 gap-1" role="group" aria-label="Lighting presets">
              {LIGHTING_PRESETS.map((preset) => {
                const Icon = preset.Icon;
                const isActive =
                  lightingMode === preset.lightingMode &&
                  preset.sunElevation !== undefined &&
                  preset.sunAzimuth !== undefined &&
                  Math.abs(sunElevation - preset.sunElevation) < 4 &&
                  Math.abs(sunAzimuth - preset.sunAzimuth) < 4;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyLightingPreset(preset)}
                    className={`flex flex-col items-center gap-1 rounded-md border px-1 py-1.5 text-[10px] font-medium transition-colors ${
                      isActive
                        ? 'border-blue-600 bg-blue-50 text-blue-800'
                        : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              <SliderRow
                id="sun-intensity-slider"
                label="Sun Intensity"
                valueText={`${Math.round(sunIntensity * 100)}%`}
                min={0}
                max={2.5}
                step={0.05}
                value={sunIntensity}
                onChange={(e) => setSunIntensity(parseFloat(e.target.value))}
              />
              <SliderRow
                id="ambient-intensity-slider"
                label="Ambient Fill"
                valueText={`${Math.round(ambientIntensity * 100)}%`}
                min={0.2}
                max={2}
                step={0.05}
                value={ambientIntensity}
                onChange={(e) => setAmbientIntensity(parseFloat(e.target.value))}
              />
              <SliderRow
                id="sun-azimuth-slider"
                label="Sun Direction"
                valueText={`${Math.round(sunAzimuth)}°`}
                min={-180}
                max={180}
                step={1}
                value={sunAzimuth}
                onChange={(e) => setSunAzimuth(parseFloat(e.target.value))}
              />
              <SliderRow
                id="sun-elevation-slider"
                label="Sun Height"
                valueText={`${Math.round(sunElevation)}°`}
                min={15}
                max={85}
                step={1}
                value={sunElevation}
                onChange={(e) => setSunElevation(parseFloat(e.target.value))}
              />
            </div>

            <div className="space-y-2.5 border-t border-slate-100 pt-2.5">
              <StudioSwitch
                id="lighting-shadows-switch"
                label={<span className="font-semibold text-slate-900">Shadows</span>}
                checked={shadowsEnabled}
                onChange={setShadowsEnabled}
                className="w-full"
              />
              <SliderRow
                id="shadow-strength-slider"
                label="Shadow Contrast"
                valueText={`${Math.round(shadowIntensity * 100)}%`}
                min={0.25}
                max={1.5}
                step={0.05}
                disabled={!shadowsEnabled}
                value={shadowIntensity}
                onChange={(e) => setShadowIntensity(parseFloat(e.target.value))}
              />
              <SliderRow
                id="shadow-softness-slider"
                label="Shadow Softness"
                valueText={shadowSoftness.toFixed(1)}
                min={0}
                max={8}
                step={0.5}
                disabled={!shadowsEnabled}
                value={shadowSoftness}
                onChange={(e) => setShadowSoftness(parseFloat(e.target.value))}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default LightingPopover;
