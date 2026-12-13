import { useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { scaleLinear } from "d3-scale";
import { Table2 } from "lucide-react";
import { useLocale } from "../i18n/locale-context";
import { chartColor, formatChartValue, measured, type ChartProps } from "./chart";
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

export const chartSymbols = ["rounded-full", "rotate-45", "", "[clip-path:polygon(50%_0,100%_100%,0_100%)]"];

/** Coordinates in percentages keep labels and line weights independent of the host width. */
export function ChartFrame({
  data, label, labels, selectedId, onSelect, reference, className, domain, position, normalized, children,
}: FrameProps) {
  if (normalized && measured(reference) && (reference < 0 || reference > 100)) reference = undefined;
  const { locale } = useLocale();
  const { categories, series, unit } = data;
  const [cursor, setCursor] = useState<string>();
  let last = categories.length - 1;
  while (last >= 0 && !series.some(s => measured(s.values[last]))) last--;
  const selected = categories.findIndex(c => c.id === (selectedId ?? cursor));
  const index = selected < 0 ? last : selected;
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
      if (i === undefined || i === index) return;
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
  }, [band, count, data, index, selectedId, onSelect]);
  useLayoutEffect(() => cancelMove, [cancelMove]);

  const value = (n: number | null) => formatChartValue(n, unit, locale);
  const total = normalized ? series.reduce((sum, s) => {
    const n = s.values[index];
    return measured(n) && n >= 0 ? sum + n : NaN;
  }, 0) : 0;
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 });
  const share = (n: number | null) => measured(n) && measured(total) && total > 0 ? " · " + percent.format(n / total) : "";
  const description = [active?.label, ...series.map(s => s.label + " " + value(s.values[index]) + share(s.values[index]))].join(", ");
  const low = Math.min(domain[0], measured(reference) ? reference : Infinity);
  const high = Math.max(domain[1], measured(reference) ? reference : -Infinity);
  const pad = low === high ? Math.abs(low) * 0.1 : 0;
  const y = scaleLinear([low - pad, low === 0 && high === 0 ? 1 : high + pad], [100, 0]).nice(4);
  const ticks = y.ticks(4);
  const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumSignificantDigits: 4 });
  // A narrow domain can round every compact tick to the same number.
  const tickFormat = new Set(ticks.map(compact.format)).size === ticks.length
    ? compact : new Intl.NumberFormat(locale, { maximumSignificantDigits: 21 });
  const axis = (n: number) => tickFormat.format(n) + (normalized || unit === "%" ? "%" : "");
  const slots = count <= 5 ? categories.map((_, i) => i) : [0, Math.floor((count - 1) / 2), count - 1];

  return (
    <figure className={cn("min-w-0 rounded-xl border border-border bg-card px-4 pt-4 text-sm tabular-nums sm:px-6 sm:pt-5", className)}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-display text-lg font-semibold tracking-tight wrap-anywhere">{label}</span>
        {active && <bdi className="font-mono text-xs font-medium wrap-anywhere">{active.label}</bdi>}
      </figcaption>
      {last < 0 ? <p role="status" className="py-8 text-muted-foreground">{labels.empty}</p> : <>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          {series.map((s, i) => (
            <div key={s.id} className="min-w-0">
              <dt className="flex items-center gap-2 text-xs text-muted-foreground wrap-anywhere">
                <span aria-hidden className={cn("size-2.5 shrink-0 forced-color-adjust-none", chartSymbols[i % 4])}
                  style={{ backgroundColor: chartColor(s.tone, i) }} />
                {s.label}
              </dt>
              <dd className="mt-0.5 font-display text-xl font-semibold tracking-tight wrap-anywhere"><bdi>{value(s.values[index])}</bdi>
                <span className="text-sm font-normal text-muted-foreground">{share(s.values[index])}</span>
              </dd>
            </div>
          ))}
          {measured(reference) && <div className="ms-auto self-end text-xs text-muted-foreground">
            <dt className="flex items-center gap-2"><span aria-hidden className="w-4 border-t border-dashed border-foreground/70" />{labels.reference}</dt>
            <dd className="mt-1 font-mono"><bdi>{formatChartValue(reference, normalized ? "%" : unit, locale)}</bdi></dd>
          </div>}
        </dl>
        <div dir="ltr" className="mt-8 mr-2 mb-11 grid h-[var(--chart-height,12rem)] grid-cols-[minmax(3rem,max-content)_minmax(0,1fr)] grid-rows-1 gap-x-2 text-xs text-muted-foreground has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-8 has-[:focus-visible]:outline-foreground">
          {ticks.map(tick => <span key={tick} aria-hidden
            className="relative col-start-1 row-start-1 -translate-y-1/2 self-start text-right whitespace-nowrap"
            style={{ top: y(tick) + "%" }}>{axis(tick)}</span>)}
          <div aria-hidden className="relative col-start-2 row-start-1">
            {ticks.map(tick => <div key={tick} className={cn("absolute w-full border-t", tick ? "border-border" : "border-muted-foreground/50")}
              style={{ top: y(tick) + "%" }} />)}
            {band && <span className="absolute h-full border-t-2 border-foreground bg-foreground/5" style={{ width: 100 / count + "%", left: 100 * index / count + "%" }} />}
            {!band && <span className="absolute h-full border-l border-foreground/50" style={{ left: x(index) + "%" }} />}
            {children({ x, y, index, select })}
            {measured(reference) && <div className="absolute w-full border-t border-dashed border-foreground/70" style={{ top: y(reference) + "%" }} />}
            {slots.map(i => (
              <bdi key={categories[i].id} className={cn("absolute top-full mt-2 truncate", count > 5 && i > 0 && i < count - 1 && "hidden md:block")}
                style={{ left: x(i) + "%", maxWidth: 96 / slots.length + "%",
                  transform: (!band || count > 5) && i === 0 && count > 1 ? undefined : (!band || count > 5) && i === count - 1 && count > 1 ? "translateX(-100%)" : "translateX(-50%)" }}>
                {categories[i].label}
              </bdi>
            ))}
          </div>
          <input type="range" min={0} max={count - 1} value={index} aria-label={label} aria-valuetext={description}
            className="relative col-start-2 row-start-1 size-full min-w-0 cursor-crosshair touch-pan-y opacity-0"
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
        <details className="border-t border-border py-2">
          <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground">
            <Table2 size={14} aria-hidden />{labels.table}
          </summary>
          <div className="overflow-x-auto">
            <table aria-label={label} className="w-full text-end text-xs">
              <thead><tr><th scope="col" className="text-start">{label}</th>
                {series.map(s => <th key={s.id} scope="col" className="p-2 text-end">{s.label}</th>)}</tr></thead>
              <tbody>{categories.map((category, i) => (
                <tr key={category.id} aria-current={i === index || undefined} className="border-t border-border aria-current:bg-muted">
                  <th scope="row" className="text-start font-medium">
                    <button type="button" className="min-h-9 cursor-pointer px-1 hover:underline" onClick={() => select(i)}>{category.label}</button>
                  </th>
                  {series.map(s => <td key={s.id} className="p-2 font-mono"><bdi>{value(s.values[i])}</bdi></td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
        </details>
      </>}
    </figure>
  );
}
