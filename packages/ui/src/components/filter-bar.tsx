import { useState, type ReactNode } from "react";
import { filterBarClasses as css } from "../lib/styles/filter-bar";
import { cn } from "../lib/utils";

export interface FilterBarOptions {
  label: string;
  controls: ReactNode;
  /** Active secondary filters. A nonzero initial count opens the disclosure. */
  activeCount?: number;
}

export interface FilterBarProps {
  label: string;
  query: string;
  onQueryChange: (query: string) => void;
  placeholder?: string;
  /** Always-visible filters, such as a repository selector. */
  children?: ReactNode;
  options?: FilterBarOptions | undefined;
  /** Host actions such as resetting filters or saving a view. */
  actions?: ReactNode;
  className?: string;
}

/** Controlled search with native disclosure. Hosts decide when to request or filter rows. */
export function FilterBar({ label, query, onQueryChange, placeholder, children, options, actions, className }: FilterBarProps) {
  const [open, setOpen] = useState((options?.activeCount ?? 0) > 0);
  return (
    <search aria-label={label} className={cn(css.root, className)}>
      <input type="search" aria-label={label} placeholder={placeholder ?? label} value={query}
        onChange={event => onQueryChange(event.currentTarget.value)} className={css.input} />
      {children}
      {actions}
      {options && (
        <details className={css.disclosure} open={open} onToggle={event => setOpen(event.currentTarget.open)}>
          <summary className={css.summary}>
            {options.label}
            {!!options.activeCount && <span className={css.count}>{options.activeCount}</span>}
          </summary>
          <div className={css.controls}>{options.controls}</div>
        </details>
      )}
    </search>
  );
}
