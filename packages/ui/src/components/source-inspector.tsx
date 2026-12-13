import { formatMessage } from "../i18n/format";
import { ArrowLeft, ChevronLeft, ChevronRight, GitCommitHorizontal } from "lucide-react";
import { cn } from "../lib/utils";
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { useMessages } from "../i18n/context";
import type { CodeInsights, LineRange } from "../lib/code-model";
import { CodeBlock } from "./code-block";

export interface SourceMark extends LineRange {
  /** Stable within the snapshot, even when several findings share a range. */
  id: string;
  /** Localized description including relevant quantities and units. */
  label: string;
  severity?: "warning" | "error";
}

export interface SourceInspection {
  /** Pinned result summary, independent of the selected mark. */
  origin: ReactNode;
  path: string;
  /** Immutable revision. An unresolved revision must not fall through to latest. */
  revision: string | null;
  code: string | null;
  lang?: string;
  /** One-based first line of the supplied excerpt. Marks use absolute inclusive lines. */
  startLine?: number;
  insights?: CodeInsights;
  marks: readonly SourceMark[];
  activeId: string;
}

export interface SourceInspectorProps {
  /** Pass null to show the originating report again. */
  inspection: SourceInspection | null;
  onSelect: (markId: string) => void;
  onBack: () => void;
  backLabel?: string;
  /** Keep the originating report beside the excerpt when its container has room. */
  split?: boolean;
  /** Unique prefix for stable line links. Defaults to an instance-scoped ID. */
  id?: string;
  children?: ReactNode;
}

const control = "inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center gap-2 rounded-md text-sm font-medium enabled:hover:bg-muted disabled:cursor-default disabled:opacity-40";

function Excerpt({ source, id, onSelect }: {
  source: SourceInspection;
  id: string;
  onSelect: SourceInspectorProps["onSelect"];
}) {
  const m = useMessages();
  const { path, revision, code, lang, startLine = 1, marks, activeId, insights } = source;
  const index = marks.findIndex(mark => mark.id === activeId);
  const mark = marks[index];
  const lines = code?.split(/\r?\n/);
  if (!revision?.trim() || !code || !lines || !mark || !Number.isSafeInteger(startLine) || startLine < 1 ||
    !Number.isSafeInteger(mark.start) || !Number.isSafeInteger(mark.end) ||
    mark.start < startLine || mark.end < mark.start || mark.end >= startLine + lines.length) {
    return <p role="status">{m.sourceInspector.unavailable} · <bdi>{path}</bdi></p>;
  }
  const line = mark.start === mark.end ? insights?.coverage?.[mark.start] : undefined;
  const partial = line?.branches && line.branches.covered < line.branches.total;
  const first = Math.max(startLine, mark.start - 4);
  const last = mark.end + 4;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="flex min-w-0 items-center gap-2 text-sm font-medium wrap-anywhere">
          <bdi className={cn("shrink-0 rounded px-2 py-1 font-mono text-xs",
            mark.severity === "error" || (!mark.severity && line?.hits === 0) ? "bg-danger-soft text-danger-emphasis" :
            mark.severity === "warning" || partial ? "bg-warning-soft text-warning-emphasis" :
            line && line.hits > 0 ? "bg-success-soft text-success-emphasis" : "bg-muted")}>
            {formatMessage(m.codeBlock.line, { n: mark.start === mark.end ? mark.start : `${mark.start}–${mark.end}` })}
          </bdi>
          {mark.label}
        </p>
        {marks.length > 1 && (
          <div className="ms-auto flex items-center gap-1 rounded-lg border border-border">
            <button type="button" className={control} disabled={index === 0}
              onClick={() => onSelect(marks[index - 1].id)}>
              <ChevronLeft size={16} aria-hidden className="rtl:rotate-180" />
              <span className="sr-only">{m.pageFooterNav.previous}</span>
            </button>
            <span className="font-mono text-xs tabular-nums">{index + 1} / {marks.length}</span>
            <button type="button" className={control} disabled={index === marks.length - 1}
              onClick={() => onSelect(marks[index + 1].id)}>
              <ChevronRight size={16} aria-hidden className="rtl:rotate-180" />
              <span className="sr-only">{m.pageFooterNav.next}</span>
            </button>
          </div>
        )}
      </div>
      <CodeBlock id={id} chrome="none" statusBar={false} filename={path} lang={lang} lineLinks lineNumbers notations={false}
        code={lines.slice(first - startLine, last - startLine + 1).join("\n")} startLine={first}
        insights={insights} wrap className="[&_.eld-line[data-share]_.eld-content]:pe-16"
        decorations={[{ line: mark, kind: mark.severity ?? "highlight", label: mark.label }]} />
    </>
  );
}

/** Keep report state mounted while the host controls version, origin and active mark. */
export function SourceInspector({ inspection, onSelect, onBack, backLabel, split, id, children }: SourceInspectorProps) {
  const m = useMessages();
  const instance = useId();
  const back = useRef<HTMLButtonElement>(null);
  const report = useRef<HTMLDivElement>(null);
  const position = useRef<{ target: HTMLElement; x: number; y: number } | null>(null);
  const open = inspection !== null;

  useLayoutEffect(() => {
    if (open) {
      back.current?.focus();
    } else if (position.current) {
      const { target, x, y } = position.current;
      position.current = null;
      (target.isConnected ? target : report.current)?.focus({ preventScroll: true });
      if (window.scrollX !== x || window.scrollY !== y) {
        window.scrollTo({ left: x, top: y, behavior: "instant" });
      }
    }
  }, [open]);

  return (
    <div className={cn("min-w-0", split && open && "@xl:grid @xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @xl:gap-4")}>
      <div ref={report} hidden={open && !split} className={split && open ? "hidden @xl:block" : undefined} tabIndex={-1} onClickCapture={event => {
        const target = (event.target as Element).closest<HTMLElement>("button,a,[tabindex]") ?? event.currentTarget;
        position.current = { target, x: window.scrollX, y: window.scrollY };
      }}>
        {children}
      </div>
      {inspection && (
        <div className="grid min-w-0 grid-cols-1 gap-3">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border pb-3">
            <button type="button" ref={back} className={cn(control, "px-2")} onClick={onBack}>
              <ArrowLeft size={15} aria-hidden className="rtl:rotate-180" />
              {backLabel ?? m.common.close}
            </button>
            {inspection.revision && (
              <span className="flex min-w-0 items-center gap-2 font-mono text-xs wrap-anywhere text-muted-foreground">
                <GitCommitHorizontal size={16} aria-hidden className="shrink-0" />
                <bdi>{inspection.revision}</bdi>
              </span>
            )}
            <div className="w-full text-sm wrap-anywhere text-muted-foreground">{inspection.origin}</div>
          </div>
          <Excerpt source={inspection} id={id ?? `source-${instance}`} onSelect={onSelect} />
        </div>
      )}
    </div>
  );
}
