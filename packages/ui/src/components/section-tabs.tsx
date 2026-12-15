import { sectionTabsClasses as css } from "../lib/styles/section-tabs";
import { useLandmarkMessages } from "../i18n/landmarks";
import * as React from "react";
import { cn } from "../lib/utils";

/**
 * SectionTabs — the 46px top-level section bar under the main nav (Start ·
 * Runtime · Toolchain · API Reference · Resources), with a right-aligned
 * version indicator. These are plain section links, not ARIA tabs — there is
 * no associated tabpanel, so we render a `<nav>` of anchors rather than
 * `role="tablist"`.
 */
export interface SectionTabItem {
  label: string;
  href: string;
  active?: boolean;
}

export interface SectionTabsVersion {
  label: string;
  status?: "ok" | "beta" | "warn";
}

export interface SectionTabsProps extends Omit<React.ComponentProps<"nav">, "onSelect"> {
  items: SectionTabItem[];
  version?: SectionTabsVersion;
  onSelect?: (href: string) => void;
}

const dotColor: Record<NonNullable<SectionTabsVersion["status"]>, string> = {
  ok: "var(--success-emphasis)",
  beta: "var(--info-emphasis)",
  warn: "var(--warning-emphasis)",
};

export function SectionTabs({ items, version, onSelect, className, ...props }: SectionTabsProps) {
  const landmarks = useLandmarkMessages();
  return (
    <nav
      data-eld-landmark="section-tabs"
      aria-label={landmarks.sectionTabs.navLabel}
      className={cn(
        css.root,
        className,
      )}
      {...props}
    >
      {items.map((item) => (
        <a
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          onClick={
            onSelect
              ? (e) => {
                  // Controlled selection: the consumer handles routing, so
                  // suppress the anchor's own in-page hash navigation.
                  e.preventDefault();
                  onSelect(item.href);
                }
              : undefined
          }
          className={cn(
            css.link,
            item.active ? css.activeLink : css.inactiveLink,
          )}
        >
          {item.label}
          {item.active ? (
            <span
              aria-hidden
              className={css.indicator}
            />
          ) : null}
        </a>
      ))}
      <span className={css.spacer} />
      {version ? (
        <span className={css.status}>
          <span
            aria-hidden
            className={css.dot}
            style={{ background: dotColor[version.status ?? "ok"] }}
          />
          {version.label}
        </span>
      ) : null}
    </nav>
  );
}
