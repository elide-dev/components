import { SummaryNumber } from "./summary-number";
import { statStripClasses as css } from "../lib/styles/stat-strip";
import { useMessages } from "../i18n/context";
import * as React from "react";
import { cn } from "../lib/utils";

/**
 * StatStrip — composite. The bordered row of headline figures at the top of
 * API landing pages (module count, Test262 pass rate, WinterTC coverage). A
 * single stat may be `emphasis`-ed to draw the eye to a standout figure.
 */
export interface Stat {
  /** Numbers are summarized automatically. Supply a string or a node to keep your own formatting. */
  value: React.ReactNode;
  label: string;
  /** Render the value in the primary accent color instead of the default foreground. */
  emphasis?: boolean;
  /** What stands behind the value, as a hint the cell shows on hover, tap and keyboard focus. */
  hint?: string | undefined;
}

export interface StatStripProps extends React.ComponentProps<"dl"> {
  stats: Stat[];
  /** Maximum number of columns; narrower containers wrap the cells. */
  columns?: number;
}

export function StatStrip({
  stats,
  columns,
  className,
  style,
  "aria-label": ariaLabel,
  ...props
}: StatStripProps) {
  const m = useMessages();
  const cols = Math.max(1, Math.floor(columns ?? stats.length));
  return (
    <dl
      aria-label={ariaLabel ?? m.statStrip.label}
      className={cn(css.root, className)}
      style={{ "--eld-stat-columns": cols, ...style } as React.CSSProperties}
      {...props}
    >
      {stats.map((stat) => {
        return (
          <div
            key={stat.label}
            data-slot="stat-cell"
            className={css.cell}
            {...(stat.hint ? { title: stat.hint, tabIndex: 0 } : {})}
          >
            <dt className={css.label}>{stat.label}</dt>
            <dd
              className={cn(
                css.value,
                stat.emphasis ? css.emphasis : css.foreground,
              )}
            >
              {typeof stat.value === "number" ? <SummaryNumber value={stat.value} /> : stat.value}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
