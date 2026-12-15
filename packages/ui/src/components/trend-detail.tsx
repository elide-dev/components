import { millisecondFormat, preciseFormat, timestampFormat } from "../i18n/formatters";
import { trendDetailClasses as css } from "../lib/styles/trend-detail";
import { scaleLinear } from "d3-scale";
import { ArrowUpRight, ChevronDown, Clock3, Table2 } from "lucide-react";
import { useMemo, useRef, useState, type ReactNode } from "react";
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
  href?: string | undefined;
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
  reference?: number | undefined;
  labels: Record<"run" | "time" | "missing" | "empty" | "stale" | "reference" | "open" | "history", string>;
  defaultExpanded?: boolean;
  /** Synchronize inspection across charts without activating the run link. */
  selectedId?: string;
  onSelect?: (id: string) => void;
  /** Host actions for the previewed run, such as pinning a baseline. */
  actions?: (sample: TrendSample) => ReactNode;
  className?: string;
}

const linkStyle = css.linkStyle;

function trendPlot(samples: readonly TrendSample[], reference?: number) {
  const values = samples.map(sample => sample.value);
  // Percentage coordinates keep the plot responsive while text and markers retain their size.
  const domain = valueExtent([values], reference);
  const [low, high] = domain ?? [0, 1];
  const pad = low === high ? Math.abs(low) * 0.1 || 1 : 0;
  const x = scaleLinear([0, samples.length - 1], [0, 100]);
  const y = scaleLinear([low - pad, high + pad], [100, 0]).nice(4);
  const path = linePath(values, x, y);
  return { domain, x, y, path, values };
}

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
  function select(id: string | undefined) {
    if (id === undefined) return;
    if (selectedId === undefined) setCursor(id);
    onSelect?.(id);
  }
  const number = preciseFormat(locale);
  const date = samples.some(sample => sample.at % 1000) ? millisecondFormat(locale) : timestampFormat(locale);
  const timestamp = (sample: TrendSample) =>
    Number.isFinite(new Date(sample.at).getTime()) ? date.format(sample.at) : labels.missing;
  const value = (n: TrendSample["value"]) => measured(n) ? `${number.format(n)} ${unit}` : labels.missing;
  const reading = (sample: TrendSample) => (
    <span className={css.label}>
      <bdi>{value(sample.value)}</bdi>
      {sample.stale && <span className={css.labelInlineFlexItemsCenter}>
        <Clock3 size={13} aria-hidden />{labels.stale}
      </span>}
    </span>
  );

  const { domain, x, y, path, values } = useMemo(() => trendPlot(samples, reference), [samples, reference]);

  return (
    <details open={defaultExpanded} className={cn(css.details, className)}
      onKeyDown={event => {
        if (event.key === "Escape" && !event.defaultPrevented && event.currentTarget.open) {
          event.preventDefault();
          event.currentTarget.open = false;
        }
      }}
      onToggle={event => {
        if (event.target === event.currentTarget && !event.currentTarget.open) summary.current?.focus();
      }}>
      <summary ref={summary} className={css.summary}>
        <span className={css.labelMinW0Grow}>{label}</span>
        {latest && <span className={css.collapsedValue}>{reading(selectedId === undefined ? latest : active ?? latest)}</span>}
        <Sparkline values={values} label={description} reference={reference}
          className={css.sparkline} />
        {measured(reference) && <span className={css.labelHiddenItemsCenter}>
          <span aria-hidden className={css.labelW5BorderT} />{labels.reference} <bdi>{value(reference)}</bdi>
        </span>}
        <ChevronDown aria-hidden size={16} className={css.chevronDown} />
      </summary>
      {!active ? <p className={css.description}>{labels.empty}</p> : (
        <>
          <div className={css.layout}>
            <div className={css.layoutMinW0WrapAnywhere}>
              <div className={css.layoutFlexFlexWrap}>
                <strong className={css.title}>{reading(active)}</strong>
                <bdi className={css.bdi}>{active.label}</bdi>
              </div>
              <div className={css.layoutMt1TextXs}>{timestamp(active)}</div>
            </div>
            {active.href && <a ref={runLink} className={linkStyle} href={active.href}>
              {labels.open}<ArrowUpRight size={15} aria-hidden />
            </a>}
          </div>
          <div dir="ltr" className={css.layoutRelativeMt6}>
            <div aria-hidden>
              {domain && y.ticks(4).map(tick => (
                <div key={tick} className={css.layoutAbsoluteWFull} style={{ top: `${y(tick)}%` }}>
                  <span className={css.labelAbsoluteEndFull}>{number.format(tick)}</span>
                </div>
              ))}
              {measured(reference) && <div className={css.layoutAbsoluteWFull2}
                style={{ top: `${y(reference)}%` }} />}
              <svg className={css.svg} viewBox="0 0 100 100" preserveAspectRatio="none">
                {path && <path d={path} stroke="currentColor" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" fill="none" />}
              </svg>
              <div className={css.layoutAbsoluteHFull} style={{ left: `${x(index)}%` }} />
              {samples.map((sample, i) => measured(sample.value) ? (
                <span key={sample.id}
                  className={cn(css.labelAbsoluteSize2,
                    sample.stale ? css.borderWarningEmphasis : css.labelBorderVarChartPrimary,
                    index === i ? css.labelSize25Ring2 : css.pointSize)}
                  style={{ left: `${x(i)}%`, top: `${y(sample.value)}%` }} />
              ) : (
                <span key={sample.id} className={css.labelAbsoluteHFull}
                  style={{ left: `${x(i)}%`, width: `${Math.min(4, 75 / samples.length)}%` }} />
              ))}
              <div className={css.layoutAbsoluteInsetX0}>
                <bdi className={css.truncate}>{samples[0]!.label}</bdi>
                {samples.length > 1 && <bdi className={css.truncate}>{latest?.label}</bdi>}
              </div>
            </div>
            <input type="range" min={0} max={samples.length - 1} value={index}
              aria-label={label} aria-valuetext={[active.label, timestamp(active), value(active.value), active.stale && labels.stale].filter(Boolean).join(" · ")}
              className={css.input}
              onChange={event => select(samples[event.currentTarget.valueAsNumber]?.id)}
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
                select(samples[Math.max(0, Math.min(next, samples.length - 1))]?.id);
              }} />
          </div>
          {actions && <div className={css.layoutPx4Pb3}>{actions(active)}</div>}
          <details className={css.detailsGroupRowsBorderT}>
            <summary className={css.summaryFlexCursorPointer}>
              <Table2 size={15} aria-hidden />{labels.history}
              <span className={css.textMutedForeground}>{number.format(samples.length)}</span>
              <ChevronDown size={14} aria-hidden className={css.rowsChevron} />
            </summary>
            <table className={css.table} aria-label={label}>
              <thead className={css.thead}>
                <tr>
                  <th scope="col" className={css.th}>{labels.run}</th>
                  <th scope="col" className={css.thTextStartFontMedium}>{labels.time}</th>
                  <th scope="col" className={css.thW14Pe4}>{label}</th>
                </tr>
              </thead>
              <tbody className={css.tbody}>
                {samples.map(sample => (
                  <tr key={sample.id} aria-current={sample.id === active.id ? "true" : undefined}
                    className={css.tr}>
                    <th scope="row" className={css.thPy2Ps4}>
                      {sample.href ? <a className={linkStyle} href={sample.href}>{sample.label}</a> : onSelect ? (
                        <button type="button" className={linkStyle} onClick={() => select(sample.id)}>{sample.label}</button>
                      ) : sample.label}
                    </th>
                    <td className={css.td}>{timestamp(sample)}</td>
                    <td className={css.tdPe4TextEnd}>{reading(sample)}</td>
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
