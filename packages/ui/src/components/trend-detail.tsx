import { scaleLinear } from "d3-scale";
import { ArrowUpRight, ChevronDown, Clock3, Table2 } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { useLocale } from "../i18n/locale-context";
import { linePath, valueExtent } from "../lib/line-geometry";
import { measured } from "../lib/chart";
import { cn } from "../lib/utils";
import { Sparkline } from "./sparkline";

export interface TrendSample {
  /** Stable run identity within the series. */
  id: string;
  label: string;
  /** UTC timestamp in Unix milliseconds. */
  at: number;
  value: number | null;
  href?: string;
  /** Freshness at the host's chosen observation time. */
  stale?: boolean;
}

export interface TrendDetailProps {
  label: string;
  /** Localized text equivalent of the compact plot, including window and unit. */
  description: string;
  unit: string;
  /** Ordered runs with equal spacing by run. Preserve missing slots with a null value. */
  samples: readonly TrendSample[];
  reference?: number;
  labels: Record<"run" | "time" | "missing" | "empty" | "stale" | "reference" | "open" | "history", string>;
  defaultExpanded?: boolean;
  /** Synchronize inspection across charts without activating the run link. */
  selectedId?: string;
  onSelect?: (id: string) => void;
  /** Host actions for the previewed run, such as pinning a baseline. */
  actions?: (sample: TrendSample) => ReactNode;
  className?: string;
}

const linkStyle = "inline-flex items-center gap-1 font-medium underline decoration-muted-foreground/60 underline-offset-4 hover:decoration-current";

/** Scrubbing changes only the preview. Follow a real run link to commit navigation. */
export function TrendDetail({
  label, description, unit, samples, reference, labels, defaultExpanded, actions, selectedId, onSelect, className,
}: TrendDetailProps) {
  const { locale } = useLocale();
  const summary = useRef<HTMLElement>(null);
  const runLink = useRef<HTMLAnchorElement>(null);
  const [cursor, setCursor] = useState<string>();
  const latest = samples.at(-1);
  const found = samples.findIndex(sample => sample.id === (selectedId ?? cursor));
  const index = found < 0 ? samples.length - 1 : found;
  const active = samples[index];
  function select(id: string) {
    if (selectedId === undefined) setCursor(id);
    onSelect?.(id);
  }
  const values = samples.map(sample => sample.value);
  const number = new Intl.NumberFormat(locale, { maximumSignificantDigits: 21 });
  const date = new Intl.DateTimeFormat(locale, {
    month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit",
    timeZone: "UTC", timeZoneName: "short",
    fractionalSecondDigits: samples.some(sample => sample.at % 1000) ? 3 : undefined,
  });
  const timestamp = (sample: TrendSample) =>
    Number.isFinite(new Date(sample.at).getTime()) ? date.format(sample.at) : labels.missing;
  const value = (n: TrendSample["value"]) => measured(n) ? `${number.format(n)} ${unit}` : labels.missing;
  const reading = (sample: TrendSample) => (
    <span className="inline-flex flex-wrap items-center gap-2">
      <bdi>{value(sample.value)}</bdi>
      {sample.stale && <span className="inline-flex items-center gap-1 text-xs font-medium text-warning-emphasis">
        <Clock3 size={13} aria-hidden />{labels.stale}
      </span>}
    </span>
  );

  // Percentage coordinates keep the plot responsive while text and markers retain their size.
  const domain = valueExtent([values], reference);
  const [low, high] = domain ?? [0, 1];
  const pad = low === high ? Math.abs(low) * 0.1 || 1 : 0;
  const x = scaleLinear([0, samples.length - 1], [0, 100]);
  const y = scaleLinear([low - pad, high + pad], [100, 0]).nice(4);
  const path = linePath(values, x, y);

  return (
    <details open={defaultExpanded} className={cn("group/trend min-w-0 rounded-xl border border-border bg-card text-sm tabular-nums", className)}
      onKeyDown={event => {
        if (event.key === "Escape" && !event.defaultPrevented && event.currentTarget.open) {
          event.preventDefault();
          event.currentTarget.open = false;
        }
      }}
      onToggle={event => {
        if (event.target === event.currentTarget && !event.currentTarget.open) summary.current?.focus();
      }}>
      <summary ref={summary} className="flex cursor-pointer list-none flex-wrap items-center gap-3 rounded-xl px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 grow font-semibold wrap-anywhere">{label}</span>
        {latest && <span className="font-mono group-open/trend:hidden">{reading(selectedId === undefined ? latest : active)}</span>}
        <Sparkline values={values} label={description} reference={reference}
          className="h-auto w-24 text-[var(--chart-primary)] group-open/trend:hidden" />
        {measured(reference) && <span className="hidden items-center gap-2 text-xs text-muted-foreground group-open/trend:inline-flex">
          <span aria-hidden className="w-5 border-t border-dashed border-muted-foreground" />{labels.reference} <bdi>{value(reference)}</bdi>
        </span>}
        <ChevronDown aria-hidden size={16} className="group-open/trend:rotate-180" />
      </summary>
      {!active ? <p className="px-4 pb-4 text-muted-foreground">{labels.empty}</p> : (
        <>
          <div className="mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
            <div className="min-w-0 wrap-anywhere">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <strong className="font-display text-2xl tracking-tight">{reading(active)}</strong>
                <bdi className="font-mono text-sm">{active.label}</bdi>
              </div>
              <div className="mt-1 text-xs text-muted-foreground">{timestamp(active)}</div>
            </div>
            {active.href && <a ref={runLink} className={linkStyle} href={active.href}>
              {labels.open}<ArrowUpRight size={15} aria-hidden />
            </a>}
          </div>
          <div dir="ltr" className="relative mt-6 me-7 mb-10 ms-14 h-40 rounded-sm text-xs text-muted-foreground has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-8 has-[:focus-visible]:outline-foreground">
            <div aria-hidden>
              {domain && y.ticks(4).map(tick => (
                <div key={tick} className="absolute w-full border-t border-border" style={{ top: `${y(tick)}%` }}>
                  <span className="absolute end-full me-3 w-10 -translate-y-1/2 truncate text-end">{number.format(tick)}</span>
                </div>
              ))}
              {measured(reference) && <div className="absolute w-full border-t border-dashed border-muted-foreground"
                style={{ top: `${y(reference)}%` }} />}
              <svg className="absolute inset-0 size-full overflow-visible text-[var(--chart-primary)]" viewBox="0 0 100 100" preserveAspectRatio="none">
                {path && <path d={path} stroke="currentColor" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" fill="none" />}
              </svg>
              <div className="absolute h-full border-s border-foreground" style={{ left: `${x(index)}%` }} />
              {samples.map((sample, i) => measured(sample.value) ? (
                <span key={sample.id}
                  className={cn("absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-card",
                    sample.stale ? "border-warning-emphasis" : "border-[var(--chart-primary)]",
                    index === i && "size-2.5 ring-2 ring-foreground ring-offset-2 ring-offset-card")}
                  style={{ left: `${x(i)}%`, top: `${y(sample.value)}%` }} />
              ) : (
                <span key={sample.id} className="absolute h-full -translate-x-1/2 border-x border-dashed border-muted-foreground/50"
                  style={{ left: `${x(i)}%`, width: `${Math.min(4, 75 / samples.length)}%` }} />
              ))}
              <div className="absolute inset-x-0 top-full mt-3 flex justify-between gap-2 font-mono">
                <bdi className="truncate">{samples[0].label}</bdi>
                {samples.length > 1 && <bdi className="truncate">{latest?.label}</bdi>}
              </div>
            </div>
            <input type="range" min={0} max={samples.length - 1} value={index}
              aria-label={label} aria-valuetext={[active.label, timestamp(active), value(active.value), active.stale && labels.stale].filter(Boolean).join(" · ")}
              className="absolute -inset-x-2 -inset-y-2 h-[calc(100%+1rem)] w-[calc(100%+1rem)] cursor-crosshair opacity-0"
              onChange={event => select(samples[event.currentTarget.valueAsNumber].id)}
              onKeyDown={event => {
                if (event.key === "Enter" && runLink.current) {
                  event.preventDefault();
                  runLink.current.click();
                  return;
                }
                let next: number;
                switch (event.key) {
                  case "ArrowLeft": case "ArrowDown": next = index - 1; break;
                  case "ArrowRight": case "ArrowUp": next = index + 1; break;
                  case "Home": next = 0; break;
                  case "End": next = samples.length - 1; break;
                  default: return;
                }
                event.preventDefault();
                select(samples[Math.max(0, Math.min(next, samples.length - 1))].id);
              }} />
          </div>
          {actions && <div className="px-4 pb-3">{actions(active)}</div>}
          <details className="group/rows border-t border-border">
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-3 text-xs font-medium [&::-webkit-details-marker]:hidden">
              <Table2 size={15} aria-hidden />{labels.history}
              <span className="text-muted-foreground">{number.format(samples.length)}</span>
              <ChevronDown size={14} aria-hidden className="ms-auto group-open/rows:rotate-180" />
            </summary>
            <table className="w-full table-fixed text-start text-xs wrap-anywhere" aria-label={label}>
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th scope="col" className="w-1/4 py-2 ps-4 text-start font-medium">{labels.run}</th>
                  <th scope="col" className="text-start font-medium">{labels.time}</th>
                  <th scope="col" className="w-1/4 pe-4 text-end font-medium">{label}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {samples.map(sample => (
                  <tr key={sample.id} aria-current={sample.id === active.id ? "true" : undefined}
                    className="aria-current:bg-muted/50 aria-current:font-medium">
                    <th scope="row" className="py-2 ps-4 text-start font-mono font-medium">
                      {sample.href ? <a className={linkStyle} href={sample.href}>{sample.label}</a> : onSelect ? (
                        <button type="button" className={linkStyle} onClick={() => select(sample.id)}>{sample.label}</button>
                      ) : sample.label}
                    </th>
                    <td className="pe-1 text-muted-foreground">{timestamp(sample)}</td>
                    <td className="pe-4 text-end">{reading(sample)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </details>
  );
}
