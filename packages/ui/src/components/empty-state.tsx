import type { ReactNode } from "react";
import { useMessages } from "../i18n/context";
import { emptyStateClasses as css } from "../lib/styles/empty-state";
import { cn } from "../lib/utils";

/** The one quiet line every evidence view shows when it has nothing to draw. */
export function EmptyState({ children, className }: { children?: ReactNode; className?: string | undefined }) {
  const { common } = useMessages();
  return <p role="status" className={cn(css.empty, className)}>{children ?? common.noData}</p>;
}

/** An empty value inside a row, where a line of text would break the layout. */
export function EmptyValue({ label }: { label?: string }) {
  const { common } = useMessages();
  return <span role="img" aria-label={label ?? common.noData} className={css.inline}>—</span>;
}
