import { useMemo, useState } from "react";
import { useLocale } from "../i18n/locale-context";
import { useMessages } from "../i18n/context";
import { cn } from "../lib/utils";
import { FailureInspector, type FailureInspectorProps, type TestObservation } from "./failure-inspector";
import { OutcomeBadge } from "./test-grid";

export interface HistoryCase {
  /** Stable across runs, including execution mode. */
  id: string;
  label: string;
  /** At most one original observation per run. Omit absent runs. */
  observations: readonly TestObservation[];
}

export interface TestHistoryMatrixProps {
  /** Ordered from oldest to newest. */
  runs: readonly { id: string; label: string }[];
  cases: readonly HistoryCase[];
  labels: Record<"cases" | "runs" | "outcome" | "timing" | "absent" | "inspect" | "flake" | "policy", string>;
  inspectorLabels: FailureInspectorProps["labels"];
  className?: string;
}

const control = "min-h-9 cursor-pointer rounded-md border border-border px-2 hover:bg-muted aria-pressed:border-foreground aria-pressed:bg-muted disabled:opacity-50";

function usePage(length: number, size: number, label: string) {
  const { pageFooterNav: m } = useMessages();
  const [page, setPage] = useState(0);
  const last = Math.max(0, Math.ceil(length / size) - 1);
  const current = Math.min(page, last);
  const start = current * size;
  const end = Math.min(start + size, length);
  return { start, end, controls: last > 0 && (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <button type="button" className={control} disabled={!current} onClick={() => setPage(current - 1)}>{m.previous}</button>
      <span>{label} {start + 1}–{end} / {length}</span>
      <button type="button" className={control} disabled={current === last} onClick={() => setPage(current + 1)}>{m.next}</button>
    </div>
  ) };
}

/** A flake is a failure or error followed by a passing retry in the same run. */
export function TestHistoryMatrix({ runs, cases, labels, inspectorLabels, className }: TestHistoryMatrixProps) {
  const { testGrid, benchmarkComparison } = useMessages();
  const { locale } = useLocale();
  const percent = useMemo(() => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 }), [locale]);
  const [timing, setTiming] = useState(false);
  const [baselineId, setBaseline] = useState<string>();
  const [selection, setSelection] = useState<{ caseId: string; runId: string }>();
  const [open, setOpen] = useState(false);
  const rowPage = usePage(cases.length, 8, labels.cases);
  const colPage = usePage(runs.length, 4, labels.runs);
  const columns = runs.slice(colPage.start, colPage.end);
  const selected = selection && cases.find(row => row.id === selection.caseId);
  const runIds = new Set(runs.map(run => run.id));
  const observation = selected?.observations.find(item => item.runId === selection?.runId && runIds.has(item.runId));
  const baseline = baselineId !== undefined && runIds.has(baselineId) ? baselineId : runs[0]?.id ?? "";
  const grid = { gridTemplateColumns: columns.length ? `minmax(0,1.6fr) repeat(${columns.length}, minmax(0,1fr))` : "1fr" };

  return (
    <FailureInspector observation={open && observation ? observation : null} onBack={() => setOpen(false)} labels={inspectorLabels}>
      <div className={cn("@container grid min-w-0 grid-cols-1 gap-3 text-xs wrap-anywhere", className)}>
        <div className="flex flex-wrap items-center gap-2">
          {(["outcome", "timing"] as const).map(mode =>
            <button type="button" key={mode} className={control} aria-pressed={timing === (mode === "timing")}
              onClick={() => setTiming(mode === "timing")}>{labels[mode]}</button>)}
          <label className="ms-auto flex min-w-0 items-center gap-2">{benchmarkComparison.baseline}
            <select className={cn(control, "min-w-0 bg-card")} value={baseline} onChange={event => setBaseline(event.target.value)}>
              {runs.map(run => <option key={run.id} value={run.id}>{run.label}</option>)}
            </select>
          </label>
        </div>
        <p className="text-muted-foreground">{labels.policy}</p>
        {colPage.controls}
        <div className="sticky top-0 z-10 hidden items-center gap-1 bg-card py-2 text-center font-semibold @lg:grid" style={grid}>
          <span className="text-start">{labels.cases}</span>
          {columns.map(run => <bdi key={run.id}>{run.label}{baseline === run.id && <span className="block text-primary-emphasis">{benchmarkComparison.baseline}</span>}</bdi>)}
        </div>
        <ul aria-label={labels.cases} className="divide-y divide-border">
          {cases.slice(rowPage.start, rowPage.end).map(row => {
            const byRun = new Map(row.observations.filter(item => runIds.has(item.runId)).map(item => [item.runId, item]));
            let samples = 0, flakes = 0;
            for (const item of byRun.values()) {
              const outcome = item.result.outcome;
              if (outcome === "skipped" || outcome === "unreported") continue;
              samples++;
              if (outcome !== "passed" && item.retries?.some(retry => retry.outcome === "passed")) flakes++;
            }
            return (
              <li key={row.id} className="grid items-stretch gap-1 py-2 @max-lg:!grid-cols-1" style={grid}>
                <div className="self-center py-1">
                  <bdi className="font-semibold">{row.label}</bdi>
                  <p className="mt-1 text-muted-foreground">{labels.flake} {samples ? percent.format(flakes / samples) : "—"} ({flakes}/{samples})</p>
                </div>
                {columns.map(run => {
                  const item = byRun.get(run.id);
                  const isBase = baseline === run.id;
                  const original = item?.result.outcome;
                  const retry = item?.retries?.at(-1);
                  const time = item?.durationMs == null ? "—" : `${item.durationMs} ms`;
                  const title = [row.label, run.label, isBase && benchmarkComparison.baseline,
                    original ? testGrid[original] : labels.absent, retry && retry.label, retry && testGrid[retry.outcome], timing && time].filter(Boolean).join(" · ");
                  return (
                    <button key={run.id} type="button" title={title} disabled={!item}
                      aria-pressed={selected === row && selection?.runId === run.id}
                      onClick={() => setSelection({ caseId: row.id, runId: run.id })}
                      className={cn("flex min-h-10 cursor-pointer flex-wrap items-center justify-end gap-1 rounded-md border border-transparent p-1 hover:border-foreground disabled:cursor-default aria-pressed:border-foreground @lg:justify-center", isBase && "border-dashed border-border")}>
                      <span className="sr-only">{row.label} · </span>
                      <bdi className="me-auto @lg:sr-only">{run.label}{isBase && " · " + benchmarkComparison.baseline}</bdi>
                      {!original ? labels.absent : timing ? <span className="font-mono">{time}</span> : <OutcomeBadge outcome={original} />}
                      {timing && original && <span className="sr-only">{testGrid[original]}</span>}
                      {retry && <span>↻ {item?.retries?.length}<span className="sr-only"> {retry.label} {testGrid[retry.outcome]}</span></span>}
                    </button>
                  );
                })}
                {row === selected && observation && (
                  <div className="col-span-full flex flex-wrap items-center gap-2 rounded-md border border-border bg-card p-2" aria-live="polite">
                    <bdi>{observation.runLabel}</bdi>
                    <OutcomeBadge outcome={observation.result.outcome} />
                    {observation.retries?.map(retry => <span key={retry.id}>{retry.label} <OutcomeBadge outcome={retry.outcome} /></span>)}
                    <button type="button" className={cn(control, "ms-auto bg-card")} onClick={() => setOpen(true)}>{labels.inspect}</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {rowPage.controls}
      </div>
    </FailureInspector>
  );
}
