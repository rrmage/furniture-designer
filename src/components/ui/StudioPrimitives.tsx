import {
  useEffect,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useI18n } from '../../i18n';

const BUTTON_VARIANTS = {
  primary:
    'bg-slate-900 text-white hover:bg-slate-800 border border-slate-900 shadow-[0_1px_2px_rgba(16,24,40,0.08)]',
  accent:
    'bg-blue-700 text-white hover:bg-blue-800 border border-blue-700 shadow-[0_1px_2px_rgba(29,78,216,0.18)]',
  secondary:
    'bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 border border-slate-200',
  ghost:
    'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent',
  danger:
    'bg-red-600 text-white hover:bg-red-700 border border-red-600',
  'outline-danger':
    'bg-white text-red-600 hover:bg-red-50 border border-red-200 hover:border-red-300',
  active:
    'bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100/80',
} as const;

const BUTTON_SIZES = {
  xs: 'h-6 px-2 text-[11px] gap-1 rounded',
  sm: 'h-7 px-2.5 text-xs gap-1.5 rounded-md',
  md: 'h-8 px-3 text-xs gap-1.5 rounded-md',
  lg: 'h-9 px-4 text-sm gap-2 rounded-lg',
} as const;

export type StudioButtonVariant = keyof typeof BUTTON_VARIANTS;
export type StudioButtonSize = keyof typeof BUTTON_SIZES;

export interface StudioButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: StudioButtonVariant;
  size?: StudioButtonSize;
  active?: boolean;
}

export function StudioButton({
  variant = 'secondary',
  size = 'sm',
  active = false,
  className = '',
  type = 'button',
  children,
  ...rest
}: StudioButtonProps) {
  const resolvedVariant: StudioButtonVariant = active && variant === 'secondary' ? 'active' : variant;
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/35 disabled:opacity-45 disabled:pointer-events-none ${BUTTON_VARIANTS[resolvedVariant] || BUTTON_VARIANTS.secondary} ${BUTTON_SIZES[size] || BUTTON_SIZES.sm} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

const ALERT_VARIANTS = {
  info: 'bg-slate-50 text-slate-700 border-slate-200',
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-red-50 text-red-700 border-red-200',
} as const;

export interface StudioAlertProps {
  variant?: keyof typeof ALERT_VARIANTS;
  className?: string;
  onClose?: () => void;
  children: ReactNode;
}

export function StudioAlert({ variant = 'info', className = '', onClose, children }: StudioAlertProps) {
  return (
    <div
      role="alert"
      className={`flex items-start justify-between gap-2 rounded-md border px-3 py-2 text-xs leading-relaxed ${ALERT_VARIANTS[variant] || ALERT_VARIANTS.info} ${className}`}
    >
      <div className="min-w-0 flex-1">{children}</div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 opacity-60 hover:opacity-100 transition-opacity p-0.5 rounded"
          aria-label={useI18n.getState().t('common.close')}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export interface StudioSwitchProps {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  label?: ReactNode;
  id?: string;
  className?: string;
  disabled?: boolean;
}

export function StudioSwitch({
  checked,
  onChange,
  label,
  id,
  className = '',
  disabled = false,
}: StudioSwitchProps) {
  return (
    <label
      htmlFor={id}
      className={`inline-flex items-center justify-between gap-3 select-none ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} ${className}`}
    >
      {label && <span className="text-xs text-slate-700">{label}</span>}
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={`relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/35 ${
          checked
            ? 'bg-slate-900 border-slate-900'
            : 'bg-slate-200 border-slate-300'
        }`}
      >
        <span
          className={`inline-block h-3 w-3 rounded-full bg-white shadow-sm transition-transform duration-150 ${
            checked ? 'translate-x-[15px]' : 'translate-x-[2px]'
          }`}
        />
      </button>
    </label>
  );
}

export function StudioInput({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 disabled:bg-slate-50 disabled:text-slate-400 ${className}`}
      {...rest}
    />
  );
}

export function StudioSelect({ className = '', children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`w-full h-8 rounded-md border border-slate-200 bg-white px-2.5 pr-7 text-xs text-slate-900 transition-colors focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 disabled:bg-slate-50 disabled:text-slate-400 ${className}`}
      {...rest}
    >
      {children}
    </select>
  );
}

export function StudioTextarea({ className = '', ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`w-full rounded-md border border-slate-200 bg-white p-2.5 text-xs text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 ${className}`}
      {...rest}
    />
  );
}

const MODAL_SIZE_CLASSES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl',
} as const;

export interface StudioModalProps {
  show: boolean;
  onHide?: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  size?: keyof typeof MODAL_SIZE_CLASSES;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function StudioModal({
  show,
  onHide,
  title,
  subtitle,
  size = 'md',
  footer,
  children,
  className = '',
}: StudioModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!show) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onHide?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [show, onHide]);

  if (!show) return null;

  return createPortal(
    <div
      className="studio-modal-portal fixed inset-0 z-[1050] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="absolute inset-0 bg-slate-950/35 backdrop-blur-[2px]"
        onClick={() => onHide?.()}
      />
      <div
        ref={panelRef}
        className={`relative z-10 flex max-h-[92dvh] sm:max-h-[88vh] w-full flex-col rounded-t-2xl sm:rounded-xl border border-slate-200 bg-white shadow-[0_20px_50px_rgba(15,23,42,0.18)] ${MODAL_SIZE_CLASSES[size] || MODAL_SIZE_CLASSES.md} ${className}`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 sm:px-5 py-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 truncate flex items-center gap-2">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onHide?.()}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            aria-label={useI18n.getState().t('common.close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="studio-scroll flex-1 overflow-y-auto px-4 sm:px-5 py-4">
          {children}
        </div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/70 px-4 sm:px-5 py-3 pb-safe sm:pb-3 rounded-b-none sm:rounded-b-xl shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
