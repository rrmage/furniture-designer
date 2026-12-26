import type { ReactNode } from 'react';

interface InspectorSectionProps {
  icon: ReactNode;
  title: string;
  right?: ReactNode;
  children: ReactNode;
}

export function InspectorSection({ icon, title, right, children }: InspectorSectionProps) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-slate-500 shrink-0">{icon}</span>
          <h3 className="truncate text-xs font-semibold text-slate-900">{title}</h3>
        </div>
        {right}
      </div>
      <div className="p-3 space-y-2.5">{children}</div>
    </section>
  );
}
