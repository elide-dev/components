import { compactFormat, preciseFormat, shareFormat } from "../i18n/formatters";
import { chartFrameClasses as css } from "./styles/chart-frame";
import { memo, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { scaleLinear } from "d3-scale";
import { Table2 } from "lucide-react";
import { useLocale } from "../i18n/locale-context";
import { ChartValue } from "./chart-value";
import { chartColor, chartSymbols, formatChartValue, measured, type ChartProps } from "./chart";
import { createFrameChannel } from "./timing";
import { cn } from "./utils";

interface Plot {
  x: (i: number) => number;
  y: (value: number) => number;
  index: number;
  select: (i: number) => void;
}

interface FrameProps extends ChartProps {
  domain: readonly [number, number];
  position?: "point" | "band";
  normalized?: boolean;
  children: (plot: Plot) => ReactNode;
}

function chartAxis(domain: FrameProps["domain"], reference: FrameProps["reference"], locale: string, unit: string, normalized?: boolean) {
  const low = Math.min(domain[0], measured(reference) ? reference : Infinity);
  const high = Math.max(domain[1], measured(reference) ? reference : -Infinity);
  const pad = low === high ? Math.abs(low) * 0.1 : 0;
  const y = scaleLinear([low - pad, low === 0 && high === 0 ? 1 : high + pad], [100, 0]).nice(4);
  const ticks = y.ticks(4);
  const compact = compactFormat(locale);
  // A narrow domain can round every compact tick to the same number.
  const compactLabels = ticks.map(compact.format);
  const labels = new Set(compactLabels).size === ticks.length ? compactLabels : ticks.map(preciseFormat(locale).format);
  const suffix = normalized || unit === "%" ? "%" : "";
  return { y, ticks, tickLabels: labels.map(label => label + suffix) };
}

function shareLabel(series: ChartProps["data"]["series"], index: number, locale: string, normalized?: boolean) {
  if (!normalized) return () => "";
  const total = series.reduce((sum, s) => {
    const n = s.values[index];
    return measured(n) && n >= 0 ? sum + n : NaN;
  }, 0);
  const percent = shareFormat(locale);
  return (n: number | null | undefined) => measured(n) && measured(total) && total > 0 ? " · " + percent.format(n / total) : "";
}

// Only the old and new selected rows change when moving the cursor.
const ChartRow = memo(function ChartRow({ data, locale, index, current, select }: {
  data: ChartProps["data"];
  locale: string;
  index: number;
  current: boolean;
  select: Plot["select"];
}) {
  return (
    <tr aria-current={current || undefined} className={css.tr}>
      <th scope="row" className={css.thTextStartFontMedium}>
        <button type="button" className={css.action} onClick={() => select(index)}>{data.categories[index]!.label}</button>
      </th>
      {data.series.map(s => <td key={s.id} className={css.td}><bdi>{formatChartValue(s.values[index], data.unit, locale)}</bdi></td>)}
    </tr>
  );
});

/** Coordinates in percentages keep labels and line weights independent of the host width. */
export function ChartFrame({
  data, label, labels, selectedId, onSelect, reference, className, domain, position, normalized, children,
}: FrameProps) {
  if (normalized && measured(reference) && (reference < 0 || reference > 100)) reference = undefined;
  const { locale } = useLocale();
  const { categories, series, unit } = data;
  const [cursor, setCursor] = useState<string>();
  const last = useMemo(() => {
    let i = categories.length - 1;
    while (i >= 0 && !series.some(s => measured(s.values[i]))) i--;
    return i;
  }, [categories.length, series]);
  const selected = categories.findIndex(c => c.id === (selectedId ?? cursor));
  const index = selected < 0 ? last : selected;
  // Keep the channel alive when a cursor commit races the next pointer sample.
  const committedIndex = useRef(index);
  useLayoutEffect(() => { committedIndex.current = index; }, [index]);
  const active = categories[index];
  const count = categories.length;
  const band = position === "band";
  const { x, point, select, move, cancelMove } = useMemo(() => {
    const x = scaleLinear(band ? [-0.5, count - 0.5] : [0, count - 1], [0, 100]);
    const point = (input: HTMLInputElement, clientX: number) => {
      const rect = input.getBoundingClientRect();
      if (!rect.width) return;
      const i = Math.round(x.invert(100 * (clientX - rect.left) / rect.width));
      return Math.max(0, Math.min(count - 1, i));
    };
    const commit = (i: number | undefined) => {
      if (i === undefined || i === committedIndex.current) return;
      const target = data.categories[i];
      if (!target) return;
      if (selectedId === undefined) setCursor(target.id);
      onSelect?.(target.id);
    };

    // Measure the latest coordinate once, before any selection callbacks run.
    const update = createFrameChannel(commit);
    const read = createFrameChannel<{ input: HTMLInputElement; clientX: number }>(
      ({ input, clientX }) => update.push(point(input, clientX)), "read",
    );
    const cancelMove = () => {
      read.cancel();
      update.cancel();
    };
    const select = (i: number | undefined) => {
      // Discrete input wins even when it selects the current category.
      cancelMove();
      commit(i);
    };
    return { x, point, select, move: read.push, cancelMove };
  }, [band, count, data, selectedId, onSelect]);
  useLayoutEffect(() => cancelMove, [cancelMove]);

  const value = (n: number | null | undefined) => formatChartValue(n, unit, locale);
  const share = shareLabel(series, index, locale, normalized);
  const description = [active?.label, ...series.map(s => s.label + " " + value(s.values[index]) + share(s.values[index]))].join(", ");
  const [minimum, maximum] = domain;
  const { y, ticks, tickLabels } = useMemo(
    () => chartAxis([minimum, maximum], reference, locale, unit, normalized),
    [minimum, maximum, reference, locale, unit, normalized],
  );
  const slots = count <= 5 ? categories.map((_, i) => i) : [0, Math.floor((count - 1) / 2), count - 1];

  return (
    <figure className={cn(css.figure, className)}>
      <figcaption className={css.figcaption}>
        <span className={css.label}>{label}</span>
        {active && <bdi className={css.bdi}>{active.label}</bdi>}
      </figcaption>
      {last < 0 ? <p role="status" className={css.description}>{labels.empty}</p> : <>
        <dl className={css.dl}>
          {series.map((s, i) => (
            <div key={s.id} className={css.minW0}>
              <dt className={css.dt}>
                <span aria-hidden className={cn(css.labelSize25Shrink0, chartSymbols[i % chartSymbols.length])}
                  style={{ backgroundColor: chartColor(s.tone, i) }} />
                {s.label}
              </dt>
              <dd className={css.dd}><bdi><ChartValue value={s.values[index]} unit={unit} locale={locale} /></bdi>
                <span className={css.labelTextSmFontNormal}>{share(s.values[index])}</span>
              </dd>
            </div>
          ))}
          {measured(reference) && <div className={css.layout}>
            <dt className={css.dtFlexItemsCenter}><span aria-hidden className={css.labelW4BorderT} />{labels.reference}</dt>
            <dd className={css.ddMt1FontMono}><bdi>{formatChartValue(reference, normalized ? "%" : unit, locale)}</bdi></dd>
          </div>}
        </dl>
        <div dir="ltr" className={css.layoutMt8Mr2}>
          {ticks.map((tick, i) => <span key={tick} aria-hidden
            className={css.labelRelativeColStart1}
            style={{ top: y(tick) + "%" }}>{tickLabels[i]}</span>)}
          <div aria-hidden className={css.layoutRelativeColStart2}>
            {ticks.map(tick => <div key={tick} className={cn(css.layoutAbsoluteWFull, tick ? css.borderBorder : css.guideLine)}
              style={{ top: y(tick) + "%" }} />)}
            {band && <span className={css.labelAbsoluteHFull} style={{ width: 100 / count + "%", left: 100 * index / count + "%" }} />}
            {!band && <span className={css.labelAbsoluteHFull2} style={{ left: x(index) + "%" }} />}
            {children({ x, y, index, select })}
            {measured(reference) && <div className={css.layoutAbsoluteWFull2} style={{ top: y(reference) + "%" }} />}
            {slots.map(i => (
              <bdi key={categories[i]!.id} className={cn(css.bdiAbsoluteTopFull, count > 5 && i > 0 && i < count - 1 && css.bdiHiddenMdBlock)}
                style={{ left: x(i) + "%", maxWidth: 96 / slots.length + "%",
                  transform: (!band || count > 5) && i === 0 && count > 1 ? undefined : (!band || count > 5) && i === count - 1 && count > 1 ? "translateX(-100%)" : "translateX(-50%)" }}>
                {categories[i]!.label}
              </bdi>
            ))}
          </div>
          <input type="range" min={0} max={count - 1} value={index} aria-label={label} aria-valuetext={description}
            className={css.input}
            onPointerDown={event => {
              event.preventDefault();
              event.currentTarget.focus({ preventScroll: true });
              event.currentTarget.setPointerCapture(event.pointerId);
              select(point(event.currentTarget, event.clientX));
            }}
            onPointerCancel={cancelMove}
            onPointerMove={event => {
              if (event.pointerType === "mouse" || event.currentTarget.hasPointerCapture(event.pointerId)) {
                move({ input: event.currentTarget, clientX: event.clientX });
              }
            }}
            onChange={event => select(event.currentTarget.valueAsNumber)}
            onKeyDown={event => {
              const steps: Record<string, number> = { Home: 0, End: count - 1, ArrowLeft: index - 1, ArrowDown: index - 1,
                ArrowRight: index + 1, ArrowUp: index + 1 };
              if (Object.hasOwn(steps, event.key)) {
                event.preventDefault();
                select(steps[event.key]);
              }
            }} />
        </div>
        <details className={css.details}>
          <summary className={css.summary}>
            <Table2 size={14} aria-hidden />{labels.table}
          </summary>
          <div className={css.overflowXAuto}>
            <table aria-label={label} className={css.table}>
              <thead><tr><th scope="col" className={css.textStart}>{label}</th>
                {series.map(s => <th key={s.id} scope="col" className={css.th}>{s.label}</th>)}</tr></thead>
              <tbody>{categories.map((category, i) => (
                <ChartRow key={category.id} data={data} locale={locale} index={i} current={i === index} select={select} />
              ))}</tbody>
            </table>
          </div>
        </details>
      </>}
    </figure>
  );
}
