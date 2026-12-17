import { testHistoryMatrixClasses as css } from "../lib/styles/test-history-matrix";
import { useMemo, useState } from "react";
import { useLocale } from "../i18n/locale-context";
import { useMessages } from "../i18n/context";
import { durationMsFormat } from "../i18n/formatters";
import { cn } from "../lib/utils";
import { Measure } from "./measure";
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

const control = css.control;

function usePage(length: number, size: number, label: string) {
  const { pageFooterNav: m } = useMessages();
  const [page, setPage] = useState(0);
  const last = Math.max(0, Math.ceil(length / size) - 1);
  const current = Math.min(page, last);
  const start = current * size;
  const end = Math.min(start + size, length);
  return { start, end, controls: last > 0 && (
    <div className={css.usePageLayout} role="group" aria-label={label}>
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
      <div className={cn(css.layout, className)}>
        <div className={css.layoutFlexFlexWrap}>
          {(["outcome", "timing"] as const).map(mode =>
            <button type="button" key={mode} className={control} aria-pressed={timing === (mode === "timing")}
              onClick={() => setTiming(mode === "timing")}>{labels[mode]}</button>)}
          <label className={css.label}>{benchmarkComparison.baseline}
            <select className={cn(control, css.select)} value={baseline} onChange={event => setBaseline(event.target.value)}>
              {runs.map(run => <option key={run.id} value={run.id}>{run.label}</option>)}
            </select>
          </label>
        </div>
        <p className={css.textMutedForeground}>{labels.policy}</p>
        {colPage.controls}
        <div className={css.layoutStickyTop0} style={grid}>
          <span className={css.textStart}>{labels.cases}</span>
          {columns.map(run => <bdi key={run.id}>{run.label}{baseline === run.id && <span className={css.highlight}>{benchmarkComparison.baseline}</span>}</bdi>)}
        </div>
        <ul aria-label={labels.cases} className={css.list}>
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
              <li key={row.id} className={css.item} style={grid}>
                <div className={css.layoutSelfCenterPy1}>
                  <bdi className={css.fontMedium}>{row.label}</bdi>
                  <p className={css.description}>{labels.flake} {samples ? percent.format(flakes / samples) : "—"} ({flakes}/{samples})</p>
                </div>
                {columns.map(run => {
                  const item = byRun.get(run.id);
                  const isBase = baseline === run.id;
                  const original = item?.result.outcome;
                  const retry = item?.retries?.at(-1);
                  const time = item?.durationMs == null ? "—" : durationMsFormat(locale).format(item.durationMs);
                  const title = [row.label, run.label, isBase && benchmarkComparison.baseline,
                    original ? testGrid[original] : labels.absent, retry && retry.label, retry && testGrid[retry.outcome], timing && time].filter(Boolean).join(" · ");
                  return (
                    <button key={run.id} type="button" title={title} disabled={!item}
                      aria-pressed={selected === row && selection?.runId === run.id}
                      onClick={() => setSelection({ caseId: row.id, runId: run.id })}
                      className={cn(css.action, isBase ? css.emptyAction : css.normalBorder)}>
                      <span className={css.srOnly}>{row.label} · </span>
                      <bdi className={css.bdi}>{run.label}{isBase && " · " + benchmarkComparison.baseline}</bdi>
                      {!original ? labels.absent : timing ? <Measure text={time} /> : <OutcomeBadge outcome={original} />}
                      {timing && original && <span className={css.srOnly}>{testGrid[original]}</span>}
                      {retry && <span>↻ {item?.retries?.length}<span className={css.srOnly}> {retry.label} {testGrid[retry.outcome]}</span></span>}
                    </button>
                  );
                })}
                {row === selected && observation && (
                  <div className={css.layoutColSpanFullFlex} aria-live="polite">
                    <bdi>{observation.runLabel}</bdi>
                    <OutcomeBadge outcome={observation.result.outcome} />
                    {observation.retries?.map(retry => <span key={retry.id}>{retry.label} <OutcomeBadge outcome={retry.outcome} /></span>)}
                    <button type="button" className={cn(control, css.actionMsAutoBgCard)} onClick={() => setOpen(true)}>{labels.inspect}</button>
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
