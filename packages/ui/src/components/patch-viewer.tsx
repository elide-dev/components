import { useRef, useState } from "react";
import { control, linkStyle } from "../lib/explorer";
import { lines, locationText, verdict, type ReviewObservation, type ReviewProposal, type ReviewRange } from "../lib/review";
import { cn } from "../lib/utils";

interface PatchLine {
  start: number;
  end: number;
  text: string;
  href?: string;
}

interface PatchRow {
  base?: PatchLine;
  head?: PatchLine;
  context?: boolean;
}

export interface PatchFile {
  path: string;
  previousPath?: string;
  hunks: readonly { id: string; label: string; rows: readonly PatchRow[] }[];
}

export interface PatchViewerProps {
  proposal: ReviewProposal;
  /** Pre-aligned rows for proposal.base and proposal.candidate.revision. */
  files: readonly PatchFile[];
  labels: Record<"unified" | "split" | "context" | "base" | "head" | "missing" | "previous" | "next" |
    "proposed" | "failed" | "verified" | "unverified", string>;
  initialRange?: ReviewRange;
  observation?: ReviewObservation;
  onSelect?: (range: ReviewRange) => void;
  className?: string;
}

type Side = "base" | "head";
function locate(proposal: ReviewProposal, file: PatchFile, side: Side, line: PatchLine): ReviewRange {
  return {
    repository: proposal.candidate.repository,
    revision: side === "base" ? proposal.base : proposal.candidate.revision,
    path: side === "base" ? file.previousPath ?? file.path : file.path,
    start: line.start, end: line.end,
  };
}

function same(a: ReviewRange, b: ReviewRange) {
  return a.repository === b.repository && a.revision === b.revision && a.path === b.path &&
    a.start === b.start && a.end === b.end;
}

const sides = ["base", "head"] as const;

export function PatchViewer({ proposal, files, labels, initialRange, observation, onSelect, className }: PatchViewerProps) {
  const [split, setSplit] = useState(false);
  const [context, setContext] = useState(false);
  const [selected, setSelected] = useState(() => initialRange ?? proposal.candidate);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const { origin, candidate, base } = proposal;
  const verified = observation && verdict(proposal, observation) === "verified";
  const changes = files.flatMap(file => file.hunks.flatMap(hunk => hunk.rows.flatMap(row =>
    row.context ? [] : sides.flatMap(side => row[side] ? [{ file, line: row[side], range: locate(proposal, file, side, row[side]) }] : []))));
  const index = changes.findIndex(item => same(item.range, selected));
  const current = changes[index]?.file;

  function select(range: ReviewRange) {
    setSelected(range);
    onSelect?.(range);
  }
  function step(direction: number) {
    const next = changes[index + direction];
    if (!next) return;
    select(next.range);
    buttons.current.get(locationText(next.range))?.focus();
  }

  function cell(file: PatchFile, row: PatchRow, side: Side) {
    const line = row[side];
    if (!line) return split ? <div key={side} /> : null;
    const range = locate(proposal, file, side, line);
    if (row.context) return <code key={side} className="px-2 py-1 whitespace-pre-wrap text-muted-foreground">{lines(line)}  {line.text}</code>;
    const old = side === "base";
    return (
      <button type="button" key={side} aria-pressed={same(range, selected)}
        ref={element => {
          if (element) buttons.current.set(locationText(range), element);
          else buttons.current.delete(locationText(range));
        }}
        onClick={() => select(range)}
        onKeyDown={event => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          const at = changes.findIndex(item => same(item.range, range));
          const next = changes[at + (event.key === "ArrowDown" ? 1 : -1)];
          if (next) buttons.current.get(locationText(next.range))?.focus();
        }}
        className={cn("grid min-h-10 min-w-0 cursor-pointer grid-cols-1 gap-1 p-2 text-start aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-foreground focus-visible:-outline-offset-4",
          old ? "bg-danger-soft" : "bg-success-soft")}>
        <span className="font-semibold">{old ? "−" : "+"} {labels[side]} {lines(line)}</span>
        <code className="whitespace-pre-wrap">{line.text}</code>
      </button>
    );
  }

  const line = changes[index]?.line;

  return (
    <div className={cn("grid min-w-0 grid-cols-1 gap-3 text-xs wrap-anywhere", className)}>
      <div className="grid gap-1 border-s-2 border-danger ps-3">
        <strong className="text-danger-emphasis">{labels.failed} · {origin.mode} · {origin.environment}</strong>
        <code>{locationText(origin.source)}</code>
        <details>
          <summary className="cursor-pointer py-1 font-mono"><bdi>{origin.artifact}</bdi></summary>
          <code dir="ltr">{origin.run}</code>
        </details>
      </div>
      <div className="flex flex-wrap justify-between gap-1 font-medium">
        <span>{labels.proposed} · {candidate.repository} · {base} → {candidate.revision}</span>
        <strong>{verified ? labels.verified : labels.unverified}</strong>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {(["unified", "split"] as const).map(layout => <button type="button" key={layout} className={control}
          aria-pressed={split === (layout === "split")} onClick={() => setSplit(layout === "split")}>{labels[layout]}</button>)}
        <button type="button" className={control} aria-pressed={context} onClick={() => setContext(!context)}>{labels.context}</button>
        <div className="ms-auto flex gap-1">
          <button type="button" className={control} disabled={index <= 0} onClick={() => step(-1)}>{labels.previous}</button>
          <button type="button" className={control} disabled={!changes[index + 1]} onClick={() => step(1)}>{labels.next}</button>
        </div>
      </div>
      <div role="status">
        {!current && <strong>{labels.missing} · </strong>}
        {line?.href ? <a className={linkStyle} href={line.href}>{locationText(selected)}</a> : <code>{locationText(selected)}</code>}
      </div>
      {files.map(file => <div key={file.path} className="overflow-hidden rounded-lg border border-border">
        <div className={cn("p-3 font-mono font-semibold", file === current && "bg-info-soft")}>
          {file.previousPath && file.previousPath + " → "}{file.path}
        </div>
        {file.hunks.map(hunk => <div key={hunk.id} dir="ltr">
          <code className="block bg-muted px-2 py-2">{hunk.label}</code>
          {hunk.rows.map((row, i) => !row.context || context ? (
            <div key={i} className={cn("grid grid-cols-1", split && "grid-cols-2")}>
              {row.context && !split ? cell(file, row, row.head ? "head" : "base") : sides.map(side => cell(file, row, side))}
            </div>
          ) : null)}
        </div>)}
      </div>)}
    </div>
  );
}
