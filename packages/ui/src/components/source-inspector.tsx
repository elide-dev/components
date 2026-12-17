import { sourceInspectorClasses as css } from "../lib/styles/source-inspector";
import { formatMessage } from "../i18n/format";
import { ArrowLeft, ChevronLeft, ChevronRight, GitCommitHorizontal } from "lucide-react";
import { cn } from "../lib/utils";
import { useId, useLayoutEffect, useMemo, useRef, type ReactNode, type SyntheticEvent } from "react";
import { useMessages } from "../i18n/context";
import type { CodeInsights, LineRange } from "../lib/code-model";
import { CodeBlock } from "./code-block";

export interface SourceMark extends LineRange {
  /** Stable within the snapshot, even when several findings share a range. */
  id: string;
  /** Localized description including relevant quantities and units. */
  label: string;
  severity?: "warning" | "error" | undefined;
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

const control = css.control;

function validRange(mark: SourceMark, startLine: number, count: number) {
  return Number.isSafeInteger(startLine) && startLine > 0 && Number.isSafeInteger(mark.start) &&
    Number.isSafeInteger(mark.end) && mark.start >= startLine && mark.end >= mark.start && mark.end < startLine + count;
}

function markTone(severity: SourceMark["severity"], hits: number | undefined, partial: boolean | undefined) {
  // A finding keeps its signal colour: red for an error, amber for a failed assertion or warning.
  if (severity === "error") return css.danger;
  if (severity === "warning") return css.warning;
  // Coverage follows the coverage range, which each colour-vision setting redefines.
  if (hits === 0) return css.coverageLow;
  if (partial) return css.coveragePartial;
  return hits !== undefined && hits > 0 ? css.coverageMet : css.bgMuted;
}

// Store one offset per block of lines, so a large source needs neither a
// string per line nor a full rescan for each previous/next action.
const blockSize = 128;
function indexLines(code: string) {
  const blocks = [0];
  let count = 1;
  for (let i = code.indexOf("\n"); i !== -1; i = code.indexOf("\n", i + 1)) {
    if (count % blockSize === 0) blocks.push(i + 1);
    count++;
  }
  function offset(line: number) {
    let start = blocks[Math.floor(line / blockSize)];
    for (let i = line % blockSize; i > 0; i--) start = code.indexOf("\n", start) + 1;
    return start;
  }
  return { count, offset };
}

function Excerpt({ source, id, onSelect }: {
  source: SourceInspection;
  id: string;
  onSelect: SourceInspectorProps["onSelect"];
}) {
  const m = useMessages();
  const { path, revision, code, lang, startLine = 1, marks, activeId, insights } = source;
  const index = marks.findIndex(mark => mark.id === activeId);
  const mark = marks[index];
  const lines = useMemo(() => code && indexLines(code), [code]);
  if (!revision?.trim() || !code || !lines || !mark || !validRange(mark, startLine, lines.count)) {
    return <p role="status">{m.sourceInspector.unavailable} · <bdi>{path}</bdi></p>;
  }
  const line = mark.start === mark.end ? insights?.coverage?.[mark.start] : undefined;
  const partial = line?.branches && line.branches.covered < line.branches.total;
  const first = Math.max(startLine, mark.start - 4);
  const after = mark.end - startLine + 5;
  const end = after < lines.count ? lines.offset(after) : undefined;
  const excerpt = code.slice(lines.offset(first - startLine), end).replace(/\r\n/g, "\n");
  return (
    <>
      <div className={css.excerptLayout}>
        <p aria-live="polite" className={css.excerptDescription}>
          <bdi className={cn(css.bdi, markTone(mark.severity, line?.hits, partial))}>
            {formatMessage(m.codeBlock.line, { n: mark.start === mark.end ? mark.start : `${mark.start}–${mark.end}` })}
          </bdi>
          {mark.label}
        </p>
        {marks.length > 1 && (
          <div className={css.excerptLayoutMsAutoFlex}>
            <button type="button" className={control} disabled={index === 0}
              onClick={() => onSelect(marks[index - 1]!.id)}>
              <ChevronLeft size={16} aria-hidden className={css.chevronLeft} />
              <span className={css.srOnly}>{m.pageFooterNav.previous}</span>
            </button>
            <span className={css.excerptLabel}>{index + 1} / {marks.length}</span>
            <button type="button" className={control} disabled={index === marks.length - 1}
              onClick={() => onSelect(marks[index + 1]!.id)}>
              <ChevronRight size={16} aria-hidden className={css.chevronLeft} />
              <span className={css.srOnly}>{m.pageFooterNav.next}</span>
            </button>
          </div>
        )}
      </div>
      <CodeBlock id={id} chrome="none" statusBar={false} filename={path} lang={lang} lineLinks lineNumbers notations={false}
        code={end === undefined ? excerpt : excerpt.slice(0, -1)} startLine={first}
        insights={insights} wrap className={css.codeBlock}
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

  function rememberOrigin(event: SyntheticEvent<HTMLDivElement>) {
    const target = (event.target as Element).closest<HTMLElement>("button,a,[tabindex]") ?? event.currentTarget;
    position.current = { target, x: window.scrollX, y: window.scrollY };
  }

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
    <div className={cn(css.minW0, split && open && css.layout)}>
      <div ref={report} hidden={open && !split} className={split && open ? css.layoutHiddenXlBlock : undefined} tabIndex={-1}
        onClickCapture={rememberOrigin} onKeyDownCapture={event => {
          if (event.key === "Enter" || event.key === " ") rememberOrigin(event);
        }}>
        {children}
      </div>
      {inspection && (
        <div className={css.layoutGridMinW0}>
          <div className={css.layoutFlexFlexWrap}>
            <button type="button" ref={back} className={cn(control, css.px2)} onClick={onBack}>
              <ArrowLeft size={15} aria-hidden className={css.chevronLeft} />
              {backLabel ?? m.common.close}
            </button>
            {inspection.revision && (
              <span className={css.label}>
                <GitCommitHorizontal size={16} aria-hidden className={css.shrink0} />
                <bdi>{inspection.revision}</bdi>
              </span>
            )}
            <div className={css.layoutWFullTextSm}>{inspection.origin}</div>
          </div>
          <Excerpt source={inspection} id={id ?? `source-${instance}`} onSelect={onSelect} />
        </div>
      )}
    </div>
  );
}
