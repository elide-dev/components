import * as React from "react";
import { useMessages } from "../i18n/context";
import { loadersClasses as css } from "../lib/styles/loaders";
import { cn } from "../lib/utils";

/** A fraction from 0 to 1, clamped; undefined stays undefined. */
function fraction(value: number | undefined, max = 1): number | undefined {
  if (value === undefined || !Number.isFinite(value) || !(max > 0)) return undefined;
  return Math.min(1, Math.max(0, value / max));
}

export type LoadingBarState = "idle" | "loading" | "done";

export interface LoadingBarProps extends Omit<React.ComponentProps<"div">, "children" | "role"> {
  /**
   * `load` (default) shows `state`; `scroll` burns along with how far the document has scrolled, driven by CSS
   * alone (hidden where scroll timelines are unsupported, or with reduced motion).
   */
  mode?: "load" | "scroll";
  /** For `load`: idle shows nothing, loading burns towards done, done finishes the bar and fades it. */
  state?: LoadingBarState;
  /** Known progress from 0 to 1 while loading. Without it the bar eases towards the end and never claims done. */
  value?: number | undefined;
  /** `viewport` (default) pins the bar to the top of the window; `container` to its positioned parent. */
  placement?: "viewport" | "container";
  /** The accessible name while loading; defaults to the localized "Loading". */
  label?: string;
}

/**
 * LoadingBar — the "burn" along the top edge: a thin gradient trail with a glowing head. In `load` mode it shows
 * navigation or data loading (an ARIA progressbar while loading); in `scroll` mode it is a decorative reading
 * position, like ReadingProgress with the burn's look.
 */
export function LoadingBar({ mode = "load", state = "idle", value, placement = "viewport", label, className, style, ...props }: LoadingBarProps) {
  const m = useMessages();
  const known = fraction(value);
  const busy = mode === "load" && state === "loading";
  return (
    <div
      {...props}
      data-slot="loading-bar"
      data-mode={mode}
      data-state={mode === "load" ? state : undefined}
      data-placement={placement}
      data-value={busy && known !== undefined ? "" : undefined}
      {...(busy
        ? { role: "progressbar", "aria-label": label ?? m.loaders.loading, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": known === undefined ? undefined : Math.round(known * 100) }
        : { "aria-hidden": true })}
      className={cn(css.burn, className)}
      style={known === undefined ? style : { ...style, ["--eld-burn-value" as string]: known }}
    >
      <div className={css.trail} />
    </div>
  );
}

export interface SpinnerProps extends Omit<React.ComponentProps<"span">, "children" | "role"> {
  size?: "sm" | "md" | "lg";
  /** `current` (default) takes the text colour around it; `brand` uses the primary colour. */
  tone?: "current" | "brand";
  /** What is loading, for assistive technology; defaults to the localized "Loading". Pass "" inside a control that already says so. */
  label?: string;
}

/** Spinner — an indeterminate wait, sized to sit in a line of text or a button. With reduced motion it breathes instead of turning. */
export function Spinner({ size = "md", tone = "current", label, className, ...props }: SpinnerProps) {
  const m = useMessages();
  const name = label ?? m.loaders.loading;
  return (
    <span {...props} data-slot="spinner" data-size={size} data-tone={tone} {...(name ? { role: "status" } : { "aria-hidden": true })} className={cn(css.spinner, className)}>
      <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <circle className={css.ring} cx="8" cy="8" r="6.5" strokeWidth="2" />
        <circle className={css.arc} cx="8" cy="8" r="6.5" strokeWidth="2" strokeDasharray="12 40.84" />
      </svg>
      {name && <span className={css.hidden}>{name}</span>}
    </span>
  );
}

export interface ProgressBarProps extends Omit<React.ComponentProps<"div">, "children" | "role"> {
  /** Progress so far; omit for an indeterminate bar. */
  value?: number | undefined;
  /** The value that means done (default 1). */
  max?: number;
  /** `brand` (default) gradient; `good` vivid green; `warn` amber; `neutral` for progress that says nothing about outcome. */
  tone?: "brand" | "good" | "warn" | "neutral";
  size?: "thin" | "md" | "lg";
  /** The accessible name; defaults to the localized "Progress". */
  label?: string;
  /** The value as words, such as "3 of 8 files", when a percentage says less. */
  valueText?: string;
}

/** ProgressBar — determinate (with `value`) or indeterminate progress, as an ARIA progressbar. */
export function ProgressBar({ value, max = 1, tone = "brand", size = "md", label, valueText, className, style, ...props }: ProgressBarProps) {
  const m = useMessages();
  const known = fraction(value, max);
  return (
    <div
      {...props}
      role="progressbar"
      aria-label={label ?? m.loaders.progress}
      aria-valuemin={known === undefined ? undefined : 0}
      aria-valuemax={known === undefined ? undefined : 100}
      aria-valuenow={known === undefined ? undefined : Math.round(known * 100)}
      aria-valuetext={known === undefined ? undefined : valueText}
      data-slot="progress-bar"
      data-tone={tone}
      data-size={size}
      className={cn(css.progress, className)}
      style={known === undefined ? style : { ...style, ["--eld-progress" as string]: known }}
    >
      <div className={css.fill} />
    </div>
  );
}

export interface SkeletonProps extends Omit<React.ComponentProps<"span">, "children"> {
  /** `line` of text (default), `block` (a card or image), `circle` (an avatar or glyph), `pill` (a badge or button). */
  shape?: "line" | "block" | "circle" | "pill";
  /** Inline size, as a CSS length or a number of pixels. A circle uses it for both sides. */
  width?: string | number;
  /** Block size, as a CSS length or a number of pixels. */
  height?: string | number;
}

const length = (value: string | number | undefined) => (typeof value === "number" ? `${value}px` : value);

/**
 * Skeleton — a placeholder in the shape of content still to come. Decorative: mark the region that is loading
 * `aria-busy` (Loadable does), so assistive technology waits for the content rather than reading shapes.
 */
export function Skeleton({ shape = "line", width, height, className, style, ...props }: SkeletonProps) {
  const sizes: React.CSSProperties = shape === "circle"
    ? (width === undefined ? {} : { ["--eld-skeleton-size" as string]: length(width) })
    : { ...(width === undefined ? {} : { inlineSize: length(width) }), ...(height === undefined ? {} : { blockSize: length(height) }) };
  return <span {...props} aria-hidden="true" data-slot="skeleton" data-shape={shape} className={cn(css.skeleton, className)} style={{ ...sizes, ...style }} />;
}

export interface SkeletonTextProps extends Omit<React.ComponentProps<"span">, "children"> {
  /** How many lines (default 3); the last is shorter. */
  lines?: number;
}

/** SkeletonText — a paragraph's worth of line skeletons. */
export function SkeletonText({ lines = 3, className, ...props }: SkeletonTextProps) {
  return (
    <span {...props} aria-hidden="true" data-slot="skeleton-text" className={cn(css.lines, className)}>
      {Array.from({ length: Math.max(1, Math.floor(lines)) }, (_, i) => <Skeleton key={i} />)}
    </span>
  );
}

export interface FadeInProps extends React.ComponentProps<"div"> {
  /** `fade` (default) changes opacity only; `rise` also moves up a few pixels; `scale` grows from just under full size. With reduced motion every effect is a fade. */
  effect?: "fade" | "rise" | "scale";
  /** Milliseconds before it starts, for staggering siblings. */
  delay?: number;
}

/** FadeIn — content that arrives with a short transition when it mounts, by CSS (@starting-style); no script runs. */
export function FadeIn({ effect = "fade", delay, className, style, ...props }: FadeInProps) {
  return (
    <div
      {...props}
      data-slot="fade-in"
      data-effect={effect}
      className={cn(css.fade, className)}
      style={delay ? { ...style, ["--eld-fade-delay" as string]: `${delay}ms` } : style}
    />
  );
}

export interface LoadableProps extends Omit<React.ComponentProps<"div">, "aria-busy"> {
  /** While true, shows `fallback` and marks the region busy. */
  loading: boolean;
  /** What stands in while loading: skeletons, usually (default: three lines of SkeletonText). */
  fallback?: React.ReactNode;
  /** How the content arrives (default `fade`). */
  effect?: FadeInProps["effect"];
}

/** Loadable — a region that shows skeletons while loading, then its content with a transition, busy to assistive technology until then. */
export function Loadable({ loading, fallback, effect = "fade", children, ...props }: LoadableProps) {
  return (
    <div {...props} data-slot="loadable" aria-busy={loading || undefined}>
      {loading ? (fallback ?? <SkeletonText />) : <FadeIn effect={effect}>{children}</FadeIn>}
    </div>
  );
}
