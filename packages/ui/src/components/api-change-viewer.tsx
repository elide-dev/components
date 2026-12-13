import { useState } from "react";
import { useMessages } from "../i18n/context";
import { control, panel } from "../lib/explorer";
import { cn } from "../lib/utils";
import { ApiSymbolDetails, type ApiSymbol } from "./api-symbol-details";

const kinds = ["added", "removed", "changed", "deprecated"] as const;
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
  const rows = [...new Set([...before.keys(), ...after.keys()])].map(id => ({
    id, symbol: (after.get(id) ?? before.get(id))!, delta: changes(before.get(id), after.get(id)),
  })).filter(row => filter === "all" ? row.delta.length : row.delta.includes(filter));

  return (
    <div className={cn("grid min-w-0 grid-cols-1 gap-3 text-xs wrap-anywhere", className)}>
      <div className="grid grid-cols-2 gap-2">
        {(["baseline", "candidate"] as const).map(side => {
          const base = side === "baseline";
          return (
            <label key={side} className="grid gap-1">{m[side]}
              <select className={control} value={base ? baseline : candidate}
                onChange={event => (base ? setBaseline : setCandidate)(event.target.value)}>
                {!(base ? left : right) && <option value={base ? baseline : candidate}>{labels.missing}</option>}
                {versions.map(version => <option key={version.id} value={version.id}>{version.label}</option>)}
              </select>
            </label>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-1">
        {(["all", ...kinds] as const).map(kind => <button key={kind} type="button" className={control}
          aria-pressed={filter === kind} onClick={() => setFilter(kind)}>{kind === "all" ? testGrid.all : labels[kind]}</button>)}
      </div>
      {!left || !right ? <p role="status">{labels.missing}</p> : !rows.length ? <p role="status">{labels.empty}</p> : (
        <ul className="max-h-72 divide-y divide-border overflow-y-auto">
          {rows.map(({ id, symbol, delta }) => (
            <li key={id}>
              <button type="button" className="flex min-h-10 w-full cursor-pointer flex-wrap items-center gap-2 rounded-md p-2 text-start hover:bg-muted focus-visible:-outline-offset-2 aria-pressed:bg-info-soft"
                aria-pressed={id === selected} onClick={() => {
                  if (selectedId === undefined) setLocal(id);
                  onSelect?.(id);
                }}>
                <span className="me-auto min-w-0 font-mono"><bdi>{symbol.signature}</bdi>
                  <bdi className="block text-muted-foreground">{symbol.module} / {symbol.owner}</bdi>
                </span>
                {delta.map(kind => <span key={kind} className="rounded border border-border px-2 py-1">{labels[kind]}</span>)}
              </button>
            </li>
          ))}
        </ul>
      )}
      {selected != null && (
        <div className="@container" aria-live="polite">
          <bdi className="mb-2 block font-mono">{selected}</bdi>
          <div className="grid grid-cols-1 gap-2 @xl:grid-cols-2">
            {([before, after] as const).map(side => {
              const symbol = side.get(selected);
              const base = side === before;
              return (
                <div key={base ? "baseline" : "candidate"} className="grid content-start gap-1">
                  <strong>{base ? m.baseline : m.candidate} · {(base ? left : right)?.label}</strong>
                  {symbol ? <ApiSymbolDetails symbol={symbol} /> : <p className={panel}>{labels.missing}</p>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
