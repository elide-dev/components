import { patchViewerClasses as css } from "../lib/styles/patch-viewer";
import { useRef, useState } from "react";
import { control, linkStyle } from "../lib/explorer-styles";
import { lines, locationText, verdict, type ReviewObservation, type ReviewProposal, type ReviewRange } from "../lib/review";
import { Disclosure } from "../lib/disclosure";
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
  function navigationButton(label: string, target?: ReviewRange) {
    return <button type="button" className={control} disabled={!target} onClick={target && (() => {
      select(target);
      buttons.current.get(locationText(target))?.focus();
    })}>{label}</button>;
  }

  function cell(file: PatchFile, row: PatchRow, side: Side) {
    const line = row[side];
    if (!line) return split ? <div key={side} /> : null;
    const range = locate(proposal, file, side, line);
    if (row.context) return <code key={side} className={css.code}>{lines(line)}  {line.text}</code>;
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
        className={cn(css.cellAction,
          old ? css.bgDangerSoft : css.bgSuccessSoft)}>
        <span className={css.fontSemibold}>{old ? "−" : "+"} {labels[side]} {lines(line)}</span>
        <code className={css.whitespacePreWrap}>{line.text}</code>
      </button>
    );
  }

  const line = changes[index]?.line;

  return (
    <div className={cn(css.layout, className)}>
      <div className={css.layoutGridGap1}>
        <strong className={css.textDangerEmphasis}>{labels.failed} · {origin.mode} · {origin.environment}</strong>
        <code>{locationText(origin.source)}</code>
        <Disclosure summary={<bdi>{origin.artifact}</bdi>} summaryClassName={css.summary}>
          <code dir="ltr">{origin.run}</code>
        </Disclosure>
      </div>
      <div className={css.layoutFlexFlexWrap}>
        <span>{labels.proposed} · {candidate.repository} · {base} → {candidate.revision}</span>
        <strong>{verified ? labels.verified : labels.unverified}</strong>
      </div>
      <div className={css.layoutFlexFlexWrap2}>
        {(["unified", "split"] as const).map(layout => <button type="button" key={layout} className={control}
          aria-pressed={split === (layout === "split")} onClick={() => setSplit(layout === "split")}>{labels[layout]}</button>)}
        <button type="button" className={control} aria-pressed={context} onClick={() => setContext(!context)}>{labels.context}</button>
        <div className={css.layoutMsAutoFlex}>
          {navigationButton(labels.previous, changes[index - 1]?.range)}
          {navigationButton(labels.next, changes[index + 1]?.range)}
        </div>
      </div>
      <div role="status">
        {!current && <strong>{labels.missing} · </strong>}
        {line?.href ? <a className={linkStyle} href={line.href}>{locationText(selected)}</a> : <code>{locationText(selected)}</code>}
      </div>
      {files.map(file => <div key={file.path} className={css.panel}>
        <div className={cn(css.layoutP3FontMono, file === current && css.bgInfoSoft)}>
          {file.previousPath && file.previousPath + " → "}{file.path}
        </div>
        {file.hunks.map(hunk => <div key={hunk.id} dir="ltr">
          <code className={css.codeBlockBgMuted}>{hunk.label}</code>
          {hunk.rows.map((row, i) => !row.context || context ? (
            <div key={i} className={cn(css.row, split ? css.splitColumns : css.singleColumn)}>
              {row.context && !split ? cell(file, row, row.head ? "head" : "base") : sides.map(side => cell(file, row, side))}
            </div>
          ) : null)}
        </div>)}
      </div>)}
    </div>
  );
}
