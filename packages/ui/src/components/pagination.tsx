import type { ReactNode } from "react";
import { paginationClasses as css } from "../lib/styles/pagination";
import { cn } from "../lib/utils";
import { Button } from "./button";

export interface PaginationProps {
  offset: number;
  limit: number;
  total: number;
  label: string;
  previous: string;
  next: string;
  /** The host formats the range, totals and units for its locale. */
  summary: ReactNode;
  onOffsetChange: (offset: number) => void;
  className?: string;
}

/** Controlled navigation for zero-based offsets, including partial final pages. */
export function Pagination({ offset, limit, total, label, previous, next, summary, onOffsetChange, className }: PaginationProps) {
  const valid = Number.isSafeInteger(limit) && limit > 0 && Number.isSafeInteger(offset) && offset >= 0
    && Number.isSafeInteger(total) && total >= 0;
  return (
    <nav className={cn(css.root, className)} aria-label={label}>
      <span aria-live="polite">{summary}</span>
      <Button type="button" variant="outline" size="sm" disabled={!valid || offset === 0}
        onClick={() => onOffsetChange(Math.max(0, offset - limit))}>{previous}</Button>
      <Button type="button" variant="outline" size="sm" disabled={!valid || offset + limit >= total}
        onClick={() => onOffsetChange(offset + limit)}>{next}</Button>
    </nav>
  );
}
