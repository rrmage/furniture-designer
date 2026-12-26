import { AlertTriangle } from 'lucide-react';
import { useI18n } from '../i18n';
import type { DragCollisionsResult } from '../utils/collisions';

const MAX_NAMES = 3;

interface CollisionWarningProps {
  collisions?: DragCollisionsResult | null;
}

function CollisionWarning({ collisions }: CollisionWarningProps) {
  const t = useI18n((s) => s.t);
  const names = collisions?.names || [];
  if (!collisions || collisions.pairs.length === 0 || names.length === 0) return null;

  const shown = names.slice(0, MAX_NAMES);
  const hidden = names.length - shown.length;

  return (
    <div
      className="pointer-events-none absolute left-1/2 top-2.5 sm:top-3 z-20 flex max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-300 bg-amber-50/95 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs text-amber-900 shadow-md"
      role="status"
      aria-live="polite"
      data-collision-count={names.length}
    >
      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
      <span>
        <strong className="font-semibold">
          {t('collision.overlap', { names: shown.join(', ') })}
          {hidden > 0 ? ` ${t('collision.more', { count: hidden })}` : ''}
        </strong>
        <span className="text-amber-700"> {t('collision.moveApart')}</span>
      </span>
    </div>
  );
}

export default CollisionWarning;
