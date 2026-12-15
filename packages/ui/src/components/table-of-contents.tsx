import { useLandmarkMessages } from "../i18n/landmarks";
import * as React from "react";
import { createFrameChannel, observeVisibility } from "../lib/timing";
import { cn } from "../lib/utils";
import { useMessages } from "../i18n/context";

/**
 * TableOfContents — the "On this page" right-rail nav that lists in-page
 * anchor headings. Pass `activeId` to control the highlighted item directly
 * (e.g. from route state); omit it and the component scroll-spies the
 * targets itself on scroll. Tours track the bounds of whole sections.
 */
export interface TocItem {
  id: string;
  label: string;
  /** Nesting level for sub-headings (h3 under h2, etc). Defaults to 0. */
  depth?: number;
  /** Secondary text in a release rail, such as "Release story" or a version range. */
  detail?: string;
  /** Localized display date and corresponding ISO date for a release. */
  date?: { label: string; dateTime: string };
}

export interface TableOfContentsProps extends Omit<React.ComponentProps<"nav">, "onSelect"> {
  items: TocItem[];
  /** Controlled active item id. When omitted, the component scroll-spies. */
  activeId?: string | null;
  /** `mono` renders labels in JetBrains Mono, for API method listings. */
  variant?: "default" | "mono" | "release" | "tour";
  /** Section mode requires anchors on the sections themselves. Tours always use it. */
  activation?: "heading" | "section";
  title?: string;
  onSelect?: (id: string) => void;
  /**
   * Pixels from the viewport top to the activation line: the active item is
   * the last heading whose top has scrolled above it. Defaults to 96.
   */
  activationOffset?: number;
}

export function TableOfContents({
  items,
  activeId,
  variant = "default",
  title,
  onSelect,
  activationOffset = 96,
  activation = "heading",
  className,
  ref,
  ...props
}: TableOfContentsProps) {
  const m = useMessages();
  const landmarks = useLandmarkMessages();
  const [spiedId, setSpiedId] = React.useState<string | undefined>(undefined);

  const bounded = variant === "tour" || activation === "section";
  const rail = variant === "tour" || variant === "release";
  const initial = React.useRef(true);
  const nav = React.useRef<HTMLElement>(null);
  React.useImperativeHandle(ref, () => nav.current!, []);

  React.useEffect(() => {
    // Controlled from outside — don't fight the caller with our own spy.
    const mounted = initial.current;
    initial.current = false;
    if (activeId !== undefined) return;

    // A client-rendered section may have arrived after native fragment navigation.
    if (mounted && rail && window.location.hash) {
      const target = items.find(item => "#" + encodeURIComponent(item.id) === window.location.hash);
      if (target) {
        const el = document.getElementById(target.id);
        const rect = el?.getBoundingClientRect();
        if (rect && (rect.top > activationOffset || rect.bottom <= 0)) el?.scrollIntoView?.();
      }
    }

    const measure = () => {
      const atBottom =
        (!rail || window.scrollY > 0) && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      // At the bottom the last headings may never reach the activation line,
      // so the lowest heading on screen wins instead.
      const line = atBottom && !bounded ? window.innerHeight : activationOffset;
      // On a short page several links can land at the same scroll position.
      // Prefer the requested, visible section when scrolling is clamped.
      let fragment: string | undefined;
      let first: string | undefined;
      let next: string | undefined;
      let nextTop = -Infinity;
      for (const item of items) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        first ??= item.id;
        const { top, bottom } = el.getBoundingClientRect();
        if (rail && (atBottom || document.documentElement.scrollHeight <= window.innerHeight) &&
          window.location.hash === "#" + encodeURIComponent(item.id) && top < window.innerHeight && bottom > (bounded ? line : 0)) {
          fragment = item.id;
        }
        // A short final section can reach the page end before its top reaches the offset.
        const lastAtEnd = bounded && atBottom && window.scrollY > 0 &&
          item === items[items.length - 1] && top < window.innerHeight && bottom > line;
        const contains = top <= line && (!bounded || line < bottom);
        if ((contains || lastAtEnd) && top >= nextTop) {
          nextTop = top;
          next = item.id;
        }
      }
      return fragment ?? (bounded ? next : next ?? first);
    };

    const update = createFrameChannel<string | undefined>(id => setSpiedId(id));
    const read = createFrameChannel<void>(() => update.push(measure()), "read");
    const schedule = () => read.push();

    setSpiedId(measure());
    const stopObserving = observeVisibility(nav.current, {
      setVisible(visible) {
        read.setVisible(visible);
        if (!visible) {
          // Discard stale geometry and request a fresh measurement on return,
          // even if layout changed without a scroll or resize event.
          update.cancel();
          schedule();
        }
      },
    });
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("hashchange", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("hashchange", schedule);
      stopObserving();
      read.cancel();
      update.cancel();
    };
  }, [items, activeId, activationOffset, bounded, rail]);

  const currentId = activeId === undefined ? spiedId : activeId;

  return (
    <nav
      ref={nav}
      data-eld-landmark="table-of-contents"
      aria-label={landmarks.tableOfContents.navLabel}
      className={cn("flex flex-col gap-[11px]", rail && "gap-0", className)}
      {...props}
    >
      <div className={cn("font-mono text-[11px] font-semibold tracking-normal text-subtle-foreground", rail && "mb-3 font-sans text-sm text-foreground")}>
        {title ?? m.tableOfContents.title}
      </div>
      {items.map((item) => {
        const isActive = item.id === currentId;
        return (
          <a
            key={item.id}
            href={`#${item.id}`}
            aria-current={isActive ? "location" : undefined}
            onClick={onSelect ? () => onSelect(item.id) : undefined}
            style={{ paddingInlineStart: (rail ? 18 : 11) + (item.depth ?? 0) * 12 }}
            className={cn(
              // Keep text metrics stable when the active section changes;
              // varying the font weight can rewrap the rail during scrolling.
              "border-s-2 text-[13px] font-medium no-underline transition-colors duration-[var(--eld-motion-hover)] ease-[var(--eld-motion-ease-out)] motion-reduce:transition-none",
              variant === "mono" && "font-mono",
              rail && "relative rounded-e-md py-2.5 pe-2 wrap-anywhere sm:ms-1 sm:before:absolute sm:before:start-[-5px] sm:before:top-4 sm:before:size-2 sm:before:rounded-full sm:before:border sm:before:border-current",
              rail && (isActive ? "bg-primary-soft before:bg-current" : "border-transparent sm:border-border sm:before:bg-background"),
              isActive
                ? "border-[var(--primary)] text-[var(--primary-emphasis)]"
                : "text-muted-foreground hover:text-foreground",
              !rail && !isActive && "border-transparent",
            )}
          >
            {item.label}
            {variant === "release" && item.detail && (
              <span className="block text-xs font-normal">{item.detail}</span>
            )}
            {variant === "release" && item.date && (
              <time className="ms-2 font-mono text-xs sm:ms-0 sm:block" dateTime={item.date.dateTime}>
                {item.date.label}
              </time>
            )}
          </a>
        );
      })}
    </nav>
  );
}
