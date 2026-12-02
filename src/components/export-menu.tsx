'use client';

import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui';
import { downloadCsv } from '@/lib/csv';
import { downloadTxt, printPdf, type ExportRow } from '@/lib/export';

/**
 * The shared page export used by every register/history surface.
 *
 * Callers provide the rows after their current filters have been applied, so
 * "this page" always means exactly what the officer can see on screen.
 */
export function ExportMenu({
  title,
  filename,
  rows,
  size,
}: {
  title: string;
  filename: string;
  rows: ExportRow[];
  size?: 'sm' | 'md';
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const run = (format: 'pdf' | 'txt' | 'csv') => {
    setOpen(false);
    if (format === 'pdf') return printPdf(title, rows);
    if (format === 'txt') return downloadTxt(`${filename}.txt`, rows);
    return downloadCsv(`${filename}.csv`, rows);
  };

  return (
    <div ref={root} className="relative">
      <Button
        size={size}
        variant="secondary"
        disabled={rows.length === 0}
        aria-haspopup="menu"
        aria-expanded={open}
        icon={<Download className="h-4 w-4" />}
        onClick={() => setOpen((current) => !current)}
      >
        Export this page
      </Button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl"
        >
          {(['pdf', 'txt', 'csv'] as const).map((format) => (
            <button
              key={format}
              type="button"
              role="menuitem"
              onClick={() => run(format)}
              className="block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Export as {format.toUpperCase()}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
