'use client';

import { useState, type ReactNode } from 'react';

/** One collapsible box on the Admin page. Closed boxes keep their content out of the way. */
export function AdminSection({
  title,
  badge,
  defaultOpen = false,
  children,
}: {
  title: string;
  badge?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="rounded-lg border bg-white">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 rounded-lg px-4 py-3 text-left hover:bg-gray-50"
      >
        <span className="text-xl font-bold">{title}</span>
        <span className="flex shrink-0 items-center gap-2">
          {badge !== undefined && <span className="text-sm text-gray-600">{badge}</span>}
          <span aria-hidden className={`inline-block text-gray-500 transition-transform ${open ? 'rotate-180' : ''}`}>
            ▾
          </span>
        </span>
      </button>
      {open && <div className="border-t px-4 py-4">{children}</div>}
    </section>
  );
}
