import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import type { Account } from '../types/accounting';

interface AccountSearchSelectProps {
  accounts: Account[];
  value: string;
  onChange: (code: string) => void;
  ariaLabel?: string;
  placeholder?: string;
  filterCodes?: string[];
  disabled?: boolean;
}

export function AccountSearchSelect({
  accounts,
  value,
  onChange,
  ariaLabel = 'Pilih akun',
  placeholder = 'Pilih kode akun...',
  filterCodes,
  disabled = false,
}: AccountSearchSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const sortedAccounts = useMemo(() => {
    const base = filterCodes
      ? accounts.filter((a) => filterCodes.includes(a.code))
      : accounts;
    return [...base].sort((a, b) => a.code.localeCompare(b.code));
  }, [accounts, filterCodes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sortedAccounts;
    return sortedAccounts.filter(
      (a) =>
        a.code.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q)
    );
  }, [sortedAccounts, query]);

  const selected = useMemo(
    () => accounts.find((a) => a.code === value),
    [accounts, value]
  );

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 10);
    } else {
      setQuery('');
    }
  }, [open]);

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-left text-sm text-slate-900 hover:border-slate-400 focus:border-[#1F4E78] focus:outline-none focus:ring-2 focus:ring-[#1F4E78]/20 disabled:cursor-not-allowed disabled:bg-slate-100"
      >
        <span className="truncate">
          {selected ? (
            <>
              <span className="font-mono font-semibold text-[#1F4E78]">{selected.code}</span>
              <span className="text-slate-600"> - {selected.name}</span>
            </>
          ) : (
            <span className="text-slate-400">{placeholder}</span>
          )}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute left-0 z-40 mt-1 w-full min-w-[260px] rounded-md border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center gap-2 border-b border-slate-200 px-2.5 py-2">
            <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kode atau nama akun..."
              aria-label="Cari kode atau nama akun"
              className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <ul className="max-h-56 overflow-y-auto py-1" role="listbox">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-xs text-slate-500">Akun tidak ditemukan.</li>
            ) : (
              filtered.map((acc) => {
                const isSelected = acc.code === value;
                return (
                  <li key={acc.code}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(acc.code);
                        setOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors ${
                        isSelected
                          ? 'bg-[#EBF2F8] font-medium text-[#1F4E78]'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate">
                        <span className="font-mono font-semibold">{acc.code}</span> - {acc.name}
                      </span>
                      <span className="shrink-0 text-xs text-slate-400">{acc.group}</span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
