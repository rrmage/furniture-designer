import { type ChangeEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { type LucideIcon, Moon, RotateCcw, SlidersHorizontal, Sun, Sunrise, Sunset, X } from 'lucide-react';
import { useIsMobile } from '../hooks/useMediaQuery';
import { useI18n, type TranslationKey } from '../i18n';
import { useShallow } from 'zustand/react/shallow';
import { type LightingPresetInput, useStore } from '../store/useStore';
import { StudioButton, StudioSwitch } from './ui/StudioPrimitives';

interface LightingPresetConfig extends LightingPresetInput {
  id: string;
  labelKey: TranslationKey;
  Icon: LucideIcon;
}

const LIGHTING_PRESETS: LightingPresetConfig[] = [
  {
    id: 'morning',
    labelKey: 'lighting.morning',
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
    labelKey: 'lighting.noon',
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
    labelKey: 'lighting.golden',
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
    labelKey: 'lighting.evening',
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
  } = useStore(
    useShallow((s) => ({
      lightingMode: s.lightingMode,
      shadowsEnabled: s.shadowsEnabled,
      setShadowsEnabled: s.setShadowsEnabled,
      sunIntensity: s.sunIntensity,
      setSunIntensity: s.setSunIntensity,
      ambientIntensity: s.ambientIntensity,
      setAmbientIntensity: s.setAmbientIntensity,
      sunAzimuth: s.sunAzimuth,
      setSunAzimuth: s.setSunAzimuth,
      sunElevation: s.sunElevation,
      setSunElevation: s.setSunElevation,
      shadowSoftness: s.shadowSoftness,
      setShadowSoftness: s.setShadowSoftness,
      shadowIntensity: s.shadowIntensity,
      setShadowIntensity: s.setShadowIntensity,
      applyLightingPreset: s.applyLightingPreset,
      resetLightingSettings: s.resetLightingSettings,
    }))
  );
  const t = useI18n((s) => s.t);
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [anchorPos, setAnchorPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  useLayoutEffect(() => {
    if (!open || isMobile || !rootRef.current) return;
    const rect = rootRef.current.getBoundingClientRect();
    const popWidth = 272;
    const left = Math.max(8, Math.min(window.innerWidth - popWidth - 8, rect.right - popWidth));
    const top = Math.min(window.innerHeight - 16, rect.bottom + 6);
    setAnchorPos({ top, left });
  }, [open, isMobile]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e: PointerEvent) => {
      if (!(e.target instanceof Node)) return;
      if (rootRef.current?.contains(e.target)) return;
      if (popoverRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onResize = () => {
      if (!rootRef.current || isMobile) return;
      const rect = rootRef.current.getBoundingClientRect();
      const popWidth = 272;
      setAnchorPos({
        top: Math.min(window.innerHeight - 16, rect.bottom + 6),
        left: Math.max(8, Math.min(window.innerWidth - popWidth - 8, rect.right - popWidth)),
      });
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [open, isMobile]);

  const isModified =
    sunIntensity !== 1 ||
    ambientIntensity !== 1 ||
    shadowSoftness !== 3 ||
    shadowIntensity !== 1 ||
    sunAzimuth !== 38 ||
    sunElevation !== 52;

  return (
    <div ref={rootRef} className="relative shrink-0">
      <StudioButton
        variant="secondary"
        active={open || isModified}
        size="sm"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        title={t('lighting.buttonTitle')}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" />
        <span>{t('lighting.button')}</span>
      </StudioButton>

      {open && createPortal(
        isMobile ? (
          <div className="fixed inset-0 z-[1040] flex items-end">
            <div
              className="absolute inset-0 bg-slate-950/35"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <div
              ref={popoverRef}
              id="lighting-controls-popover"
              role="dialog"
              aria-label={t('lighting.title')}
              className="animate-drawer-bottom relative z-10 w-full max-h-[80dvh] overflow-y-auto studio-scroll rounded-t-2xl border-t border-slate-200 bg-white shadow-2xl pb-safe"
            >
              <div className="flex justify-center pt-2 pb-1">
                <span className="h-1 w-10 rounded-full bg-slate-300" aria-hidden="true" />
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                <span className="text-xs font-semibold text-slate-900">{t('lighting.title')}</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={resetLightingSettings}
                    title={t('common.reset')}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:text-blue-800"
                  >
                    <RotateCcw className="h-3 w-3" />
                    {t('common.reset')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label={t('common.close')}
                    className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="p-4 space-y-3">
                <div className="grid grid-cols-4 gap-1.5" role="group" aria-label={t('lighting.title')}>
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
                        className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[11px] font-medium transition-colors ${
                          isActive
                            ? 'border-blue-600 bg-blue-50 text-blue-800'
                            : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-white hover:text-slate-900'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{t(preset.labelKey)}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-3">
                  <SliderRow
                    id="sun-intensity-slider"
                    label={t('lighting.sunIntensity')}
                    valueText={`${Math.round(sunIntensity * 100)}%`}
                    min={0}
                    max={2.5}
                    step={0.05}
                    value={sunIntensity}
                    onChange={(e) => setSunIntensity(parseFloat(e.target.value))}
                  />
                  <SliderRow
                    id="ambient-intensity-slider"
                    label={t('lighting.ambientFill')}
                    valueText={`${Math.round(ambientIntensity * 100)}%`}
                    min={0.2}
                    max={2}
                    step={0.05}
                    value={ambientIntensity}
                    onChange={(e) => setAmbientIntensity(parseFloat(e.target.value))}
                  />
                  <SliderRow
                    id="sun-azimuth-slider"
                    label={t('lighting.sunDirection')}
                    valueText={`${Math.round(sunAzimuth)}°`}
                    min={-180}
                    max={180}
                    step={1}
                    value={sunAzimuth}
                    onChange={(e) => setSunAzimuth(parseFloat(e.target.value))}
                  />
                  <SliderRow
                    id="sun-elevation-slider"
                    label={t('lighting.sunHeight')}
                    valueText={`${Math.round(sunElevation)}°`}
                    min={15}
                    max={85}
                    step={1}
                    value={sunElevation}
                    onChange={(e) => setSunElevation(parseFloat(e.target.value))}
                  />
                </div>

                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <StudioSwitch
                    id="lighting-shadows-switch"
                    label={<span className="font-semibold text-slate-900">{t('lighting.shadows')}</span>}
                    checked={shadowsEnabled}
                    onChange={setShadowsEnabled}
                    className="w-full"
                  />
                  <SliderRow
                    id="shadow-strength-slider"
                    label={t('lighting.shadowContrast')}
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
                    label={t('lighting.shadowSoftness')}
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
          </div>
        ) : (
        <div
          ref={popoverRef}
          id="lighting-controls-popover"
          role="dialog"
          aria-label={t('lighting.title')}
          style={{ top: anchorPos.top, left: anchorPos.left }}
          className="fixed z-[1040] w-[272px] rounded-xl border border-slate-200 bg-white shadow-[0_14px_34px_rgba(15,23,42,0.14)]"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5">
            <span className="text-xs font-semibold text-slate-900">{t('lighting.title')}</span>
            <button
              type="button"
              onClick={resetLightingSettings}
              title={t('common.reset')}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:text-blue-800"
            >
              <RotateCcw className="h-3 w-3" />
              {t('common.reset')}
            </button>
          </div>

          <div className="p-3.5 space-y-3">
            <div className="grid grid-cols-4 gap-1" role="group" aria-label={t('lighting.title')}>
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
                    <span>{t(preset.labelKey)}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              <SliderRow
                id="sun-intensity-slider"
                label={t('lighting.sunIntensity')}
                valueText={`${Math.round(sunIntensity * 100)}%`}
                min={0}
                max={2.5}
                step={0.05}
                value={sunIntensity}
                onChange={(e) => setSunIntensity(parseFloat(e.target.value))}
              />
              <SliderRow
                id="ambient-intensity-slider"
                label={t('lighting.ambientFill')}
                valueText={`${Math.round(ambientIntensity * 100)}%`}
                min={0.2}
                max={2}
                step={0.05}
                value={ambientIntensity}
                onChange={(e) => setAmbientIntensity(parseFloat(e.target.value))}
              />
              <SliderRow
                id="sun-azimuth-slider"
                label={t('lighting.sunDirection')}
                valueText={`${Math.round(sunAzimuth)}°`}
                min={-180}
                max={180}
                step={1}
                value={sunAzimuth}
                onChange={(e) => setSunAzimuth(parseFloat(e.target.value))}
              />
              <SliderRow
                id="sun-elevation-slider"
                label={t('lighting.sunHeight')}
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
                label={<span className="font-semibold text-slate-900">{t('lighting.shadows')}</span>}
                checked={shadowsEnabled}
                onChange={setShadowsEnabled}
                className="w-full"
              />
              <SliderRow
                id="shadow-strength-slider"
                label={t('lighting.shadowContrast')}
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
                label={t('lighting.shadowSoftness')}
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
        ),
        document.body
      )}
    </div>
  );
}

export default LightingPopover;
