'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
}

export function Pagination({
  currentPage,
  totalItems,
  pageSize = 24,
  onPageChange,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalPages <= 1) return null;

  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, currentPage * pageSize);

  const pages: number[] = [];
  const windowStart = Math.max(1, currentPage - 2);
  const windowEnd = Math.min(totalPages, currentPage + 2);
  for (let p = windowStart; p <= windowEnd; p++) {
    pages.push(p);
  }

  const goTo = (p: number) => {
    const clamped = Math.max(1, Math.min(totalPages, p));
    onPageChange(clamped);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-border/70 pt-5">
      <p className="text-xs text-gray-500 font-medium">
        Showing <span className="font-bold text-navy">{startItem}</span>&ndash;
        <span className="font-bold text-navy">{endItem}</span> of{' '}
        <span className="font-bold text-navy">{totalItems}</span> items
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => goTo(currentPage - 1)}
          disabled={currentPage <= 1}
          className="inline-flex h-9 items-center gap-1 rounded-xl border border-border bg-white px-3 text-xs font-bold text-navy hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Prev</span>
        </button>

        {windowStart > 1 && (
          <>
            <button
              type="button"
              onClick={() => goTo(1)}
              className="h-9 w-9 rounded-xl border border-border bg-white text-xs font-bold text-navy hover:bg-slate-50 cursor-pointer"
            >
              1
            </button>
            {windowStart > 2 && <span className="px-1 text-xs text-gray-400">&hellip;</span>}
          </>
        )}

        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => goTo(p)}
            className={`h-9 w-9 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              p === currentPage
                ? 'bg-primary text-white shadow-xs'
                : 'border border-border bg-white text-navy hover:bg-slate-50'
            }`}
          >
            {p}
          </button>
        ))}

        {windowEnd < totalPages && (
          <>
            {windowEnd < totalPages - 1 && <span className="px-1 text-xs text-gray-400">&hellip;</span>}
            <button
              type="button"
              onClick={() => goTo(totalPages)}
              className="h-9 w-9 rounded-xl border border-border bg-white text-xs font-bold text-navy hover:bg-slate-50 cursor-pointer"
            >
              {totalPages}
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => goTo(currentPage + 1)}
          disabled={currentPage >= totalPages}
          className="inline-flex h-9 items-center gap-1 rounded-xl border border-border bg-white px-3 text-xs font-bold text-navy hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <span>Next</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
