import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { LOCALE_LIST, useI18n } from '../i18n';

function LanguageSwitcher() {
  const locale = useI18n((s) => s.locale);
  const setLocale = useI18n((s) => s.setLocale);
  const t = useI18n((s) => s.t);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const current = LOCALE_LIST.find((l) => l.code === locale) || LOCALE_LIST[0];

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

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('app.selectLanguage')}
        title={`${t('app.language')}: ${current.nativeName}`}
        className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
      >
        <Globe className="h-3.5 w-3.5 text-slate-500" />
        <span className="font-mono text-[11px] font-semibold tracking-tight">{current.shortLabel}</span>
        <ChevronDown className="h-3 w-3 text-slate-400" />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t('app.selectLanguage')}
          className="studio-scroll absolute right-0 top-[calc(100%+6px)] z-50 w-56 max-h-80 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-[0_12px_30px_rgba(15,23,42,0.14)]"
        >
          <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            {t('app.language')}
          </div>
          {LOCALE_LIST.map((item) => {
            const isSelected = item.code === locale;
            return (
              <button
                key={item.code}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  setLocale(item.code);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left transition-colors ${
                  isSelected
                    ? 'bg-blue-50 text-blue-900'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span
                  className={`inline-flex h-5 w-7 shrink-0 items-center justify-center rounded font-mono text-[10px] font-semibold ${
                    isSelected
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {item.shortLabel}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium leading-tight">
                    {item.nativeName}
                  </span>
                  <span className="block truncate text-[10px] text-slate-400 leading-tight">
                    {item.englishName} · {item.regionHint}
                  </span>
                </span>
                {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-blue-600" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default LanguageSwitcher;
