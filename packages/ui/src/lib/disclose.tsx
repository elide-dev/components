import * as React from "react";
import { discloseClasses as css } from "./styles/disclose";
import { cn } from "./utils";

// One observer for every line. Attributes are written to the element directly,
// so measuring a long list never schedules a render.
function measure(element: Element) {
  if (!(element instanceof HTMLElement) || element.matches(":hover, :focus-visible")) return;
  const truncated = element.scrollWidth > element.clientWidth;
  element.toggleAttribute("data-truncated", truncated);
  if (truncated) element.tabIndex = 0;
  else element.removeAttribute("tabindex");
}

let observer: ResizeObserver | undefined;
function observe(element: HTMLElement) {
  if (typeof ResizeObserver === "undefined") return;
  observer ??= new ResizeObserver(entries => { for (const entry of entries) measure(entry.target); });
  observer.observe(element);
  return () => observer?.unobserve(element);
}

export interface DiscloseProps extends React.HTMLAttributes<HTMLElement> {
  /** Use `bdi` for names and messages whose direction is unknown. */
  as?: "span" | "bdi" | "div";
}

/**
 * A single line that truncates. When it does not fit, hover or keyboard focus
 * shows the full text over the line itself. Lines that fit stay out of the tab
 * order.
 */
export function Disclose({ as: Tag = "span", className, children, ...props }: DiscloseProps) {
  const ref = React.useRef<HTMLElement>(null);
  React.useEffect(() => (ref.current ? observe(ref.current) : undefined), []);
  return (
    <Tag ref={ref as React.Ref<never>} className={cn(css.root, className)} {...props}>
      <span className={css.text}>{children}</span>
    </Tag>
  );
}
