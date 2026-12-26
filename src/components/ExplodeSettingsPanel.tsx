import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { type TranslationKey, useI18n } from '../i18n';
import {
  DEFAULT_EXPLODE_SETTINGS,
  EXPLODE_PRESETS,
  type ExplodeEasing,
  type ExplodeSettings,
} from '../utils/customFurniture';

interface ExplodeSettingsPanelProps {
  settings: ExplodeSettings;
  onChange: (patch: Partial<ExplodeSettings>) => void;
  onReset: () => void;
  onClose?: () => void;
  variant?: 'floating' | 'inline';
}

interface AxisSliderRowProps {
  label: string;
  axisTag?: string;
  accentClass: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  onChange: (val: number) => void;
}

function AxisSliderRow({
  label,
  axisTag,
  accentClass,
  value,
  min,
  max,
  step,
  displayValue,
  onChange,
}: AxisSliderRowProps) {
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[10.5px]">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
          {axisTag && (
            <span className={`inline-flex h-4 w-4 items-center justify-center rounded text-[9px] font-bold text-white ${accentClass}`}>
              {axisTag}
            </span>
          )}
          <span>{label}</span>
        </span>
        <span className="font-mono text-[10px] font-semibold tabular-nums text-slate-600">
          {displayValue}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-blue-600"
      />
    </div>
  );
}

const EASING_KEYS: Record<ExplodeEasing, TranslationKey> = {
  smooth: 'explode.easingSmooth',
  snappy: 'explode.easingSnappy',
  linear: 'explode.easingLinear',
};

const PRESET_KEYS: Record<string, TranslationKey> = {
  balanced: 'explode.presetBalanced',
  'sides-x': 'explode.presetSidesX',
  'stack-y': 'explode.presetStackY',
  'front-z': 'explode.presetFrontZ',
};

const EASING_IDS: readonly ExplodeEasing[] = ['smooth', 'snappy', 'linear'];

function ExplodeSettingsPanel({
  settings,
  onChange,
  onReset,
  onClose,
  variant = 'floating',
}: ExplodeSettingsPanelProps) {
  const t = useI18n((s) => s.t);
  const isFloating = variant === 'floating';
  const isDefault =
    settings.distance === DEFAULT_EXPLODE_SETTINGS.distance &&
    settings.speedX === DEFAULT_EXPLODE_SETTINGS.speedX &&
    settings.speedY === DEFAULT_EXPLODE_SETTINGS.speedY &&
    settings.speedZ === DEFAULT_EXPLODE_SETTINGS.speedZ &&
    settings.animSpeed === DEFAULT_EXPLODE_SETTINGS.animSpeed &&
    settings.easing === DEFAULT_EXPLODE_SETTINGS.easing;

  return (
    <div
      className={
        isFloating
          ? 'w-[264px] rounded-xl border border-slate-200 bg-white/95 p-3 shadow-[0_12px_30px_rgba(15,23,42,0.16)] backdrop-blur-md space-y-2.5'
          : 'rounded-lg border border-slate-200 bg-slate-50/80 p-2.5 space-y-2'
      }
      role="region"
      aria-label={t('explode.ariaLabel')}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-900">
          <SlidersHorizontal className="h-3.5 w-3.5 text-blue-600" />
          <span>{t('explode.title')}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onReset}
            disabled={isDefault}
            title={t('explode.resetTitle')}
            className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-800 disabled:opacity-40 disabled:hover:bg-transparent"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            <span>{t('common.reset')}</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t('explode.closeAria')}
              className="rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Quick Axis Presets */}
      <div className="grid grid-cols-4 gap-1">
        {EXPLODE_PRESETS.map((preset) => {
          const active =
            Math.abs(settings.speedX - (preset.settings.speedX ?? 0)) < 0.02 &&
            Math.abs(settings.speedY - (preset.settings.speedY ?? 0)) < 0.02 &&
            Math.abs(settings.speedZ - (preset.settings.speedZ ?? 0)) < 0.02;
          const presetKey = PRESET_KEYS[preset.id];
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange(preset.settings)}
              className={`rounded border px-1 py-1 text-[9.5px] font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
              }`}
            >
              {presetKey ? t(presetKey) : preset.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-2 border-t border-slate-200/70 pt-2">
        <AxisSliderRow
          label={t('explode.overallDistance')}
          accentClass="bg-slate-700"
          value={settings.distance}
          min={0.2}
          max={2.5}
          step={0.05}
          displayValue={`${settings.distance.toFixed(2)}×`}
          onChange={(val) => onChange({ distance: val })}
        />

        <div className="space-y-1.5 border-t border-slate-200/70 pt-2">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            {t('explode.axisHeading')}
          </div>
          <AxisSliderRow
            label={t('explode.axisX')}
            axisTag="X"
            accentClass="bg-rose-500"
            value={settings.speedX}
            min={0}
            max={2}
            step={0.04}
            displayValue={`${settings.speedX.toFixed(2)}×`}
            onChange={(val) => onChange({ speedX: val })}
          />
          <AxisSliderRow
            label={t('explode.axisY')}
            axisTag="Y"
            accentClass="bg-emerald-600"
            value={settings.speedY}
            min={0}
            max={2}
            step={0.04}
            displayValue={`${settings.speedY.toFixed(2)}×`}
            onChange={(val) => onChange({ speedY: val })}
          />
          <AxisSliderRow
            label={t('explode.axisZ')}
            axisTag="Z"
            accentClass="bg-blue-600"
            value={settings.speedZ}
            min={0}
            max={2}
            step={0.04}
            displayValue={`${settings.speedZ.toFixed(2)}×`}
            onChange={(val) => onChange({ speedZ: val })}
          />
        </div>

        <div className="space-y-1.5 border-t border-slate-200/70 pt-2">
          <AxisSliderRow
            label={t('explode.playbackSpeed')}
            accentClass="bg-slate-700"
            value={settings.animSpeed}
            min={0.25}
            max={2.5}
            step={0.05}
            displayValue={`${settings.animSpeed.toFixed(2)}×`}
            onChange={(val) => onChange({ animSpeed: val })}
          />
          <div className="flex items-center justify-between gap-1 pt-0.5">
            <span className="text-[10px] font-medium text-slate-600">{t('explode.easing')}</span>
            <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
              {EASING_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChange({ easing: id })}
                  className={`rounded px-1.5 py-0.5 text-[9.5px] font-semibold transition-colors ${
                    settings.easing === id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t(EASING_KEYS[id])}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ExplodeSettingsPanel;
