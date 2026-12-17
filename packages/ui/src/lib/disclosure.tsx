import * as React from "react";
import { disclosureClasses as css } from "./styles/disclosure";
import { cn } from "./utils";

export interface DisclosureProps extends Omit<React.ComponentProps<"details">, "summary"> {
  /** The line that stays visible and toggles the area. */
  summary: React.ReactNode;
  summaryClassName?: string | undefined;
  bodyClassName?: string | undefined;
}

/** A native details element with a soft rim and a drawn chevron in place of the browser's marker. */
export function Disclosure({ summary, summaryClassName, bodyClassName, className, children, ...props }: DisclosureProps) {
  return (
    <details className={cn(css.root, className)} {...props}>
      <summary className={summaryClassName}>{summary}</summary>
      <div className={cn(css.body, bodyClassName)}>{children}</div>
    </details>
  );
}
