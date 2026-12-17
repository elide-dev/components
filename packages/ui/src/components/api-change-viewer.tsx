import { apiChangeViewerClasses as css } from "../lib/styles/api-change-viewer";
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMessages } from "../i18n/context";
import { control } from "../lib/explorer-styles";
import { cn, keyed } from "../lib/utils";
import type { ApiSymbol } from "./api-symbol-details";
import { declarationTokens } from "../lib/declaration";
import { declarationDiff, fitLine, type DiffPart } from "../lib/declaration-diff";
import type { ApiSignatureProps } from "./doclet";

const kinds = ["added", "removed", "changed", "deprecated"] as const;
// Lucide's link-2, as one static element: the icon component rebuilds its tree for every hunk on every render.
const LINK = <svg aria-hidden width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
  strokeLinecap="round" strokeLinejoin="round"><path d="M9 17H7A5 5 0 0 1 7 7h2" /><path d="M15 7h2a5 5 0 1 1 0 10h-2" />
  <line x1="8" x2="16" y1="12" y2="12" /></svg>;
const MARKS = { added: "+", removed: "\u2212", changed: "~", deprecated: "!" } as const;
type Kind = typeof kinds[number];

export interface ApiChangeViewerProps {
  versions: readonly { id: string; label: string; symbols: readonly ApiSymbol[] }[];
  labels: Record<Kind | "missing" | "empty", string>;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  className?: string;
}

function changes(before?: ApiSymbol, after?: ApiSymbol): Kind[] {
  if (!before) return ["added"];
  if (!after) return ["removed"];
  const delta: Kind[] = [];
  if (before.signature !== after.signature || before.declaration !== after.declaration) delta.push("changed");
  if (after.deprecated && !before.deprecated) delta.push("deprecated");
  if (before.deprecated && !after.deprecated && !delta.length) delta.push("changed");
  return delta;
}

/** Match only by explicit producer IDs. A changed signature and deprecation can occur together. */
export function ApiChangeViewer({ versions, labels, selectedId, onSelect, className }: ApiChangeViewerProps) {
  const { benchmarkComparison: m, testGrid } = useMessages();
  const [baselineId, setBaseline] = useState<string>();
  const [candidateId, setCandidate] = useState<string>();
  const baseline = baselineId ?? versions[0]?.id ?? "";
  const candidate = candidateId ?? versions.at(-1)?.id ?? "";
  const [local, setLocal] = useState<string>();
  const [filter, setFilter] = useState<Kind | "all">("all");
  const selected = selectedId === undefined ? local : selectedId;
  const left = versions.find(version => version.id === baseline);
  const right = versions.find(version => version.id === candidate);
  const before = new Map(left?.symbols.map(symbol => [symbol.id, symbol]));
  const after = new Map(right?.symbols.map(symbol => [symbol.id, symbol]));
  const all = [...new Set([...before.keys(), ...after.keys()])].map(id => ({
    id, was: before.get(id), now: after.get(id), symbol: (after.get(id) ?? before.get(id))!, delta: changes(before.get(id), after.get(id)),
  })).filter(row => row.delta.length);
  const rows = filter === "all" ? all : all.filter(row => row.delta.includes(filter));
  const count = countKinds(all);
  // Hunks are grouped by where the symbol lives, as a diff groups them by file.
  const groups = groupBy(rows, row => row.symbol.module + "\u0000" + row.symbol.owner);

  return (
    <div className={cn(css.layout, className)}>
      {/* The pickers are the legend too: the baseline is the minus side and the candidate the plus side. */}
      <div className={css.bar}>
        {(["baseline", "candidate"] as const).map(side => {
          const base = side === "baseline";
          return (
            <Fragment key={side}>
              <label className={css.label}>
                <span aria-hidden className={css.mark} data-kind={base ? "removed" : "added"}>{base ? MARKS.removed : MARKS.added}</span>{m[side]}
                <select className={cn(control, css.select)} value={base ? baseline : candidate}
                  onChange={event => (base ? setBaseline : setCandidate)(event.target.value)}>
                  {!(base ? left : right) && <option value={base ? baseline : candidate}>{labels.missing}</option>}
                  {versions.map(version => <option key={version.id} value={version.id}>{version.label}</option>)}
                </select>
              </label>
              {base && <span aria-hidden className={css.arrow} />}
            </Fragment>
          );
        })}
      </div>
      <div className={css.layoutFlexFlexWrap}>
        {(["all", ...kinds] as const).map(kind => <button key={kind} type="button" className={cn(control, css.filter)}
          aria-pressed={filter === kind} onClick={() => setFilter(kind)}>
          {kind === "all" ? testGrid.all : labels[kind]}<span className={css.count} data-none={!count(kind) || undefined}>{count(kind)}</span>
        </button>)}
      </div>
      {!left || !right ? <p role="status">{labels.missing}</p> : !rows.length ? <p role="status">{labels.empty}</p> : (
        [...groups].map(([key, members]) => (
          <section key={key} className={css.diff}>
            <p className={css.groupHead}><bdi>{members[0]!.symbol.owner}</bdi><bdi className={css.detailId}>{members[0]!.symbol.module}</bdi></p>
            <ul className={css.hunks}>
              {members.map(({ id, symbol, was, now, delta }) => (
                <Hunk key={id} before={was} after={now} baseline={m.baseline + " " + left.label} candidate={m.candidate + " " + right.label}
                  selected={id === selected}>
                  <button type="button" className={css.kind} aria-pressed={id === selected} onClick={() => {
                    if (selectedId === undefined) setLocal(id);
                    onSelect?.(id);
                  }}>
                    <bdi className={css.srOnly}>{symbol.signature}</bdi>
                    {delta.map(kind => <span key={kind} className={css.labelRoundedBorder} data-kind={kind}>{labels[kind]}</span>)}
                  </button>
                </Hunk>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

function countKinds(rows: readonly { delta: readonly Kind[] }[]) {
  const counts = new Map<Kind | "all", number>([["all", rows.length]]);
  for (const row of rows) for (const kind of row.delta) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return (kind: Kind | "all") => counts.get(kind) ?? 0;
}

function groupBy<T>(items: readonly T[], keyOf: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item), group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

type Token = ApiSignatureProps["tokens"][number];
const DEPRECATED: Token[] = [{ kind: "annotation", text: "@Deprecated" }, { kind: "punct", text: " " }];
const tokensOf = (symbol: ApiSymbol): readonly Token[] => {
  const tokens = symbol.richSignature?.tokens ?? declarationTokens(symbol.declaration ?? symbol.signature);
  // The flag is part of what changed, so it is part of the line that is compared.
  return symbol.deprecated && !tokens.some(token => token.text.trim() === "@Deprecated") ? [...DEPRECATED, ...tokens] : tokens;
};


/**
 * One symbol's change as one line of the diff. An added symbol is a plus line and a removed one a minus line. An
 * edited symbol stays a single line: what left the declaration is struck in the removal color, what arrived is
 * marked in the addition color, and the rest is context. A deprecation is the annotation arriving.
 * `children` is the kind label at the end of the line.
 */
function Hunk({ before, after, baseline, candidate, selected, children }: {
  before: ApiSymbol | undefined; after: ApiSymbol | undefined; baseline: string; candidate: string; selected: boolean; children: ReactNode;
}) {
  const line = useMemo(() => before && after ? declarationDiff(tokensOf(before), tokensOf(after))
    : tokensOf((after ?? before)!).map((token): DiffPart => ({ token })), [before, after]);
  // The line never wraps. Its width in characters decides how much unchanged text gives way to a mark.
  const code = useRef<HTMLElement>(null);
  const [budget, setBudget] = useState(Infinity);
  // A line that fits keeps the unlimited budget, so measuring it does not render it again.
  const length = useMemo(() => line.reduce((sum, part) => sum + part.token.text.length, 0), [line]);
  useEffect(() => {
    const node = code.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const probe = document.createElement("span");
    probe.textContent = "0".repeat(20);
    probe.style.cssText = "position:absolute;visibility:hidden;white-space:pre";
    const measure = () => {
      node.append(probe);
      const wide = probe.getBoundingClientRect().width / 20;
      probe.remove();
      // Two characters spare, for the padding of a mark and of a changed token.
      if (!wide) return;
      const fits = Math.floor(node.clientWidth / wide) - 2;
      setBudget(fits >= length ? Infinity : fits);
    };
    // The observer's first callback is the initial measurement.
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [length]);
  const shown = useMemo(() => fitLine(line, budget), [line, budget]);
  const side = before && after ? "edited" : after ? "added" : "removed", symbol = (after ?? before)!;
  return <li className={css.hunk} data-selected={selected || undefined}>
    <div className={css.diffRow} data-side={side}>
      <span aria-hidden className={css.diffGutter}>{side === "edited" ? MARKS.changed : MARKS[side]}</span>
      <code ref={code} dir="ltr" className={css.diffCode}>
        <span className={css.srOnly}>{side === "removed" ? baseline : candidate} </span>
        {keyed(shown, part => "folded" in part ? `[${part.folded}]` : `${part.change ?? ""}${part.token.text}`).map(({ item: part, key }) => {
          // `del` and `ins` say the change without color.
          if ("folded" in part) return <span key={key} className={css.fold} title={part.folded.trim()}>
            <span aria-hidden>[{"\u2026"}]</span><span className={css.srOnly}>{part.folded}</span>
          </span>;
          const { token, change } = part;
          const Tag = change === "removed" ? "del" : change === "added" ? "ins" : "span";
          if (!change && token.kind === "punct") return token.text;
          return token.text.trim() ? <Tag key={key} data-token={token.kind} data-changed={change}>{token.text}</Tag> : change === "removed" ? null : token.text;
        })}
      </code>
      <span className={css.diffEnd}>{children}</span>
      {symbol.href ? <a className={css.diffLink} href={symbol.href} title={symbol.signature}>
        {LINK}<bdi className={css.srOnly}>{symbol.signature}</bdi>
      </a> : <span />}
    </div>
  </li>;
}
