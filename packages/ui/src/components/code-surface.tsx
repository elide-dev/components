import { codeSurfaceClasses as css } from "../lib/styles/code-surface";
import * as React from "react";
import { CodeGroupTabsContext, type CodeGroupTabs } from "../lib/code-panel";
import { cn } from "../lib/utils";
import { codeSurfaceElevStyle, codeSurfaceStyle, type CodeChrome } from "./code-surface-styles";

export type { CodeChrome } from "./code-surface-styles";

/**
 * Shared chrome for every code surface (editor blocks, terminals, recordings):
 * the always-dark panel, the title bar with window controls, and controls.
 */

export interface CodeSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Drop shadow used by the editor block; terminals sit flatter by default. */
  raised?: boolean;
  chrome?: CodeChrome;
  /**
   * `adaptive` (editor blocks) follows the theme: soft warm white in light, the
   * dark panel in dark. `dark` (terminals) is always dark.
   */
  tone?: "adaptive" | "dark";
}

export function CodeSurface({ raised = false, chrome = "auto", tone = "dark", className, style, ...props }: CodeSurfaceProps) {
  return (
    <div
      {...props}
      data-chrome={chrome}
      data-code-tone={tone === "adaptive" ? "adaptive" : undefined}
      className={cn(
        css.layout,
        raised && css.layoutShadowVarCodeShadow,
        className,
      )}
      style={{ ...codeSurfaceStyle, ...style }}
    />
  );
}

// Shared immutable native markup: no IDs, hooks, refs or handlers to isolate.
/** macOS traffic lights. Decorative. */
const macControls = (
  <span aria-hidden className={css.chromeMac}>
    <span className={css.label} />
    <span className={css.labelBlockSize06875rem} />
    <span className={css.labelBlockSize06875rem2} />
  </span>
);

/** Windows minimize / maximize / close. Decorative. */
const windowsControls = (
  <span aria-hidden className={css.chromeWindows}>
    <svg viewBox="0 0 10 10" className={css.svg} fill="none" stroke="currentColor" strokeWidth="1">
      <path d="M0 5.5h10" />
    </svg>
    <svg viewBox="0 0 10 10" className={css.svg} fill="none" stroke="currentColor" strokeWidth="1">
      <rect x="0.5" y="0.5" width="9" height="9" />
    </svg>
    <svg viewBox="0 0 10 10" className={css.svg} fill="none" stroke="currentColor" strokeWidth="1">
      <path d="M0.5 0.5l9 9M9.5 0.5l-9 9" />
    </svg>
  </span>
);

/** GNOME (Adwaita) close button. Decorative. */
const linuxControls = (
  <span aria-hidden className={css.chromeLinux}>
    <span className={css.labelFlexSize1125rem}>
      <svg viewBox="0 0 10 10" className={css.size2} fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M1.5 1.5l7 7M8.5 1.5l-7 7" />
      </svg>
    </span>
  </span>
);

/** A CodeGroup's choices as tabs in the title bar (roving focus; arrow keys, Home, End). */
function GroupTabs({ id, labels, index, select }: CodeGroupTabs) {
  function onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, at: number) {
    const last = labels.length - 1;
    const moves: Record<string, number> = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(next);
  }
  return (
    <div role="tablist" className={css.groupTabs}>
      {labels.map((label, at) => (
        <button key={label} type="button" role="tab" id={`${id}-tab-${at}`} aria-selected={at === index} aria-controls={`${id}-panel-${at}`}
          tabIndex={at === index ? 0 : -1} onClick={() => select(at)} onKeyDown={(event) => onKeyDown(event, at)} className={css.groupTab}>
          <bdi>{label}</bdi>
        </button>
      ))}
    </div>
  );
}

export interface CodeSurfaceTitleBarProps {
  /** Centered label (filename, `user@host: cwd`, …). */
  title?: React.ReactNode;
  /** Controls next to the title (language badge, copy, …). */
  actions?: React.ReactNode;
  chrome?: CodeChrome;
  className?: string;
}

/**
 * Equal side tracks keep the title centered when space permits. Each reserves
 * its controls’ intrinsic width before the title gets space. Window controls and
 * actions take opposite sides, chosen in CSS so `auto` needs no script to lay out. Pinned LTR: window chrome does not mirror in
 * RTL locales (macOS keeps traffic lights on the left).
 */
export function CodeSurfaceTitleBar({ title, actions, chrome = "auto", className }: CodeSurfaceTitleBarProps) {
  const mac = chrome === "auto" || chrome === "mac";
  const group = React.useContext(CodeGroupTabsContext);
  return (
    <div
      dir="ltr"
      data-slot="code-surface-title"
      className={cn(
        css.title,
        className,
      )}
      style={codeSurfaceElevStyle}
    >
      {mac ? macControls : null}
      <div className={css.titleText}>
        {/* In a CodeGroup the tabs are the title: they name this surface, so a plain title is not repeated. */}
        {/* One choice is no choice: it is a plain label. */}
        {group && group.labels.length > 1 ? <GroupTabs {...group} /> : null}
        {group ? (group.labels.length > 1 ? null : <bdi>{group.labels[0]}</bdi>) : typeof title === "string" ? <bdi>{title}</bdi> : null}
        {typeof title === "string" ? null : title}
      </div>
      {/* Actions sit opposite the window controls: at the end beside macOS dots, at the start on Windows and Linux. CSS places them. */}
      {actions ? <div className={css.titleGroup}>{actions}</div> : null}
      {chrome === "auto" || chrome === "windows" ? windowsControls : null}
      {chrome === "auto" || chrome === "linux" ? linuxControls : null}
    </div>
  );
}

/** Small monospace label for the language/shell in a title bar. */
export function CodeSurfaceBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className={css.codeSurfaceBadgeLabel}>
      {children}
    </span>
  );
}
