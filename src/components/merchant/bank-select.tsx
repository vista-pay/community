'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/format';
import type { BankOption } from '@/types';

/**
 * The provider's bank list, keyed on code *and* name rather than code alone:
 * five codes are shared by two entries each, and three of those pairs are
 * different banks (Stellas MFB / YCT MFB, Goodnews / Prospa Capital,
 * Kolomoni / KONGAPAY). Keyed on code alone, picking either one selects the
 * first — so the officer records a bank they did not choose.
 *
 * A searchable combobox rather than a native `<select>`: with several hundred
 * banks the native popup renders as a full-height, unstyled OS menu with no
 * way to search, which is unusable on desktop and worse on mobile.
 */
export function bankKeyOf(option: BankOption): string {
  return `${option.bankCode}::${option.bankName}`;
}

export function BankSelect({
  banks,
  value,
  onChange,
  placeholder = 'Choose a bank',
  invalid,
  disabled,
}: {
  /** Null while the list is still loading. */
  banks: BankOption[] | null;
  /** Composite key from `bankKeyOf`, or '' for none chosen. */
  value: string;
  onChange: (key: string) => void;
  placeholder?: string;
  invalid?: boolean;
  disabled?: boolean;
}) {
  const autoId = useId();
  const listId = `${autoId}-banks`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);

  const selected = useMemo(
    () => (banks ?? []).find((option) => bankKeyOf(option) === value) ?? null,
    [banks, value],
  );
  const filtered = useMemo(() => {
    const all = banks ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (option) =>
        option.bankName.toLowerCase().includes(q) || option.bankCode.toLowerCase().includes(q),
    );
  }, [banks, query]);

  const displayValue = open ? query : (selected?.bankName ?? '');

  function openMenu() {
    if (disabled || !banks) return;
    setQuery(selected?.bankName ?? '');
    const q = (selected?.bankName ?? '').trim().toLowerCase();
    const matches = q
      ? banks.filter((option) => option.bankName.toLowerCase().includes(q))
      : banks;
    const at = selected ? matches.findIndex((option) => bankKeyOf(option) === value) : -1;
    setHighlight(at >= 0 ? at : 0);
    setOpen(true);
  }

  function pick(option: BankOption) {
    onChange(bankKeyOf(option));
    setOpen(false);
    setQuery('');
    inputRef.current?.focus();
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape') {
      setOpen(false);
      setQuery('');
      return;
    }
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'Enter') {
        event.preventDefault();
        openMenu();
      }
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlight((at) => Math.min(at + 1, filtered.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlight((at) => Math.max(at - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const option = filtered[highlight];
      if (option) pick(option);
    }
  }

  return (
    <div
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
          setQuery('');
        }
      }}
    >
      <input
        ref={inputRef}
        id={autoId}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-invalid={invalid || undefined}
        autoComplete="off"
        className={cn('input pr-9', invalid && 'input-error')}
        value={displayValue}
        placeholder={banks ? placeholder : 'Loading banks…'}
        disabled={disabled || !banks}
        onFocus={openMenu}
        onChange={(event) => {
          setQuery(event.target.value);
          setHighlight(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
      />
      <ChevronDown
        className={cn(
          'pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 transition-transform',
          open && 'rotate-180',
        )}
        aria-hidden
      />
      {open && banks && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-2 text-sm text-slate-500">
              No banks match “{query.trim()}”.
            </li>
          ) : (
            filtered.map((option, index) => {
              const key = bankKeyOf(option);
              const isSelected = key === value;
              return (
                <li key={key} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    className={cn(
                      'flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm',
                      index === highlight ? 'bg-brand-50' : 'hover:bg-slate-50',
                      isSelected && 'font-semibold text-navy-900',
                      !isSelected && 'text-slate-700',
                    )}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      pick(option);
                    }}
                    onMouseEnter={() => setHighlight(index)}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Check
                        className={cn('h-4 w-4 shrink-0 text-brand-600', !isSelected && 'invisible')}
                        aria-hidden
                      />
                      <span className="truncate">{option.bankName}</span>
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
