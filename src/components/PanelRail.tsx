import type { ReactNode } from 'react';
import { ChevronsLeft, ChevronsRight } from 'lucide-react';

interface PanelRailProps {
  side: 'left' | 'right';
  icon: ReactNode;
  label: string;
  onExpand: () => void;
}

function PanelRail({ side, icon, label, onExpand }: PanelRailProps) {
  const isLeft = side === 'left';
  return (
    <div
      className={`flex w-9 shrink-0 flex-col items-center bg-white ${
        isLeft ? 'border-r border-slate-200' : 'border-l border-slate-200'
      }`}
    >
      <button
        type="button"
        onClick={onExpand}
        title={`Show ${label.toLowerCase()}`}
        aria-label={`Show ${label.toLowerCase()}`}
        className="flex h-full w-full flex-col items-center justify-start gap-3 py-3 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900"
      >
        <span aria-hidden="true">
          {isLeft ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
        </span>
        <span aria-hidden="true" className="text-slate-600">
          {icon}
        </span>
        <span
          className="text-[11px] font-medium tracking-wide text-slate-500"
          style={{ writingMode: 'vertical-rl', transform: isLeft ? 'rotate(180deg)' : undefined }}
        >
          {label}
        </span>
      </button>
    </div>
  );
}

export default PanelRail;
