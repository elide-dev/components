import { arc, pie, type PieArcDatum } from "d3-shape";
import { useId, useState } from "react";
import { useLocale } from "../i18n/locale-context";
import { chartColor, formatChartValue, measured, type ChartTone } from "../lib/chart";
import { cn } from "../lib/utils";

export interface PieSlice {
  /** Stable identifier, unique within this whole. */
  id: string;
  label: string;
  /** Nonnegative amount in the chart unit. A missing part makes the whole unknown. */
  value: number | null;
  /** Supply a stable category role when filtering or comparing different sets of slices. */
  tone?: ChartTone;
}

export interface PieChartProps {
  label: string;
  unit: string;
  /** A short, exhaustive list of mutually exclusive parts, clockwise from twelve o'clock. */
  slices: readonly PieSlice[];
  variant?: "pie" | "donut";
  /** Omit for local selection, initially the largest share. */
  selectedId?: string;
  onSelect?: (id: string) => void;
  labels: Record<"empty" | "incomplete" | "total", string>;
  className?: string;
}

const outline = arc<PieArcDatum<PieSlice>>().innerRadius(100).outerRadius(102);
const keyShape = arc<PieArcDatum<PieSlice>>().innerRadius(0).outerRadius(10);

/** Keep the full list available even when a slice is too small to draw or select by touch. */
export function PieChart({ label, unit, slices, variant = "pie", selectedId, onSelect, labels, className }: PieChartProps) {
  const heading = useId();
  const { locale } = useLocale();
  const [localId, setLocalId] = useState<string>();
  const [preview, setPreview] = useState<string>();
  const total = slices.reduce((sum, { value }) => sum + (measured(value) && value >= 0 ? value : NaN), 0);
  const complete = Number.isFinite(total);
  const drawable = complete && total > 0;
  const donut = variant === "donut";
  const format = (value: number | null) => formatChartValue(value, unit, locale);
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 });
  const share = (slice: PieSlice) => {
    const ratio = (slice.value ?? 0) / total;
    if (slice.value && ratio < 0.001) return `<${percent.format(0.001)}`;
    if (ratio > 0.999 && slices.some(other => other !== slice && other.value)) return `>${percent.format(0.999)}`;
    return percent.format(ratio);
  };

  // Sorting IDs for the fallback palette keeps colors stable on reorder. Angles follow the input.
  const palette = new Map(slices.map(s => s.id).sort().map((id, index) => [id, index]));
  const color = (slice: PieSlice) => chartColor(slice.tone, palette.get(slice.id)!);
  const sectors = drawable ? pie<PieSlice>().sort(null).value(s => s.value! / total)([...slices]) : [];
  const shape = arc<PieArcDatum<PieSlice>>().innerRadius(donut ? 64 : 0).outerRadius(96);
  const selected = sectors.find(s => s.data.id === (selectedId ?? localId))
    ?? sectors.reduce((best, s) => s.value > best.value ? s : best, sectors[0]);
  const active = sectors.find(s => s.data.id === preview) ?? selected;
  function select(id: string) {
    setPreview(undefined);
    if (selectedId === undefined) setLocalId(id);
    onSelect?.(id);
  }

  return (
    <figure aria-labelledby={heading} className={cn("@container/pie min-w-0 rounded-xl border border-border bg-card p-4 text-sm tabular-nums sm:px-6 sm:py-5", className)}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span id={heading} className="font-display text-lg font-semibold tracking-tight wrap-anywhere">{label}</span>
        {complete && slices.length > 0 && (
          <span className="flex flex-wrap items-baseline gap-2 text-xs text-muted-foreground">
            {labels.total} <bdi className="font-mono font-medium wrap-anywhere text-foreground">{format(total)}</bdi>
          </span>
        )}
      </figcaption>
      <div className={cn("mt-4 grid min-w-0 grid-cols-1 items-center gap-3", drawable && "@xl/pie:grid-cols-[2fr_3fr] @xl/pie:gap-6")}>
        {active ? (
          <div aria-hidden className="relative mx-auto w-full max-w-[var(--pie-size,15rem)]">
            <svg className="block w-full" viewBox="-105 -105 210 210">
              {sectors.map(section => section.value > 0 && (
                <path key={section.data.id} d={shape(section)!} fill={color(section.data)}
                  className="cursor-pointer stroke-card forced-colors:fill-[Canvas] forced-colors:stroke-[CanvasText]"
                  strokeWidth={1.5} strokeLinejoin="round" onClick={() => select(section.data.id)}
                  onPointerLeave={() => setPreview(undefined)}
                  onPointerEnter={e => { if (e.pointerType === "mouse") setPreview(section.data.id); }}>
                  <title>{[section.data.label, format(section.data.value), share(section.data)].join(" · ")}</title>
                </path>
              ))}
              {/* Pin a subpixel share on the selection rail without enlarging its wedge. */}
              {active.value > 0 && (active.value < 0.005
                ? <circle className="pointer-events-none fill-foreground" r={2.5} transform={`translate(${outline.centroid(active)})`} />
                : <path className="pointer-events-none fill-foreground" d={outline(active)!} />)}
            </svg>
            {donut && (
              <div className="pointer-events-none absolute inset-[24%] grid content-center justify-items-center">
                <bdi className="max-w-full truncate font-display text-2xl font-semibold tracking-tight">{share(active.data)}</bdi>
                <bdi className="mt-0.5 max-w-full truncate text-xs text-muted-foreground">{active.data.label}</bdi>
              </div>
            )}
          </div>
        ) : (
          <p role="status" className="text-sm text-muted-foreground">{complete ? labels.empty : labels.incomplete}</p>
        )}
        {slices.length > 0 && (
          <ul className="grid min-w-0 grid-cols-[minmax(0,1fr)_fit-content(40%)_fit-content(25%)] gap-x-3">
            {slices.map((slice, i) => {
              const sector = sectors[i];
              const cells = (
                <>
                  <span className="flex min-w-0 items-center gap-2">
                    {sector && (
                      <svg aria-hidden viewBox="-11 -11 22 22" className="size-5 shrink-0">
                        <circle r={10} className="fill-muted stroke-border forced-colors:stroke-[CanvasText]" />
                        {sector.value > 0 && <path d={keyShape(sector)!} fill={color(slice)} />}
                      </svg>
                    )}
                    <bdi className="wrap-anywhere">{slice.label}</bdi>
                  </span>{" "}
                  <bdi className="text-end font-mono text-xs wrap-anywhere">{format(slice.value)}</bdi>{" "}
                  {sector && <bdi className="text-end text-xs font-medium wrap-anywhere text-muted-foreground">{share(slice)}</bdi>}
                </>
              );
              const row = "col-span-full grid min-h-11 grid-cols-subgrid items-center rounded-md px-2 py-2 text-start";
              return (
                <li key={slice.id} className="col-span-full grid grid-cols-subgrid">
                  {sector ? (
                    <button type="button" aria-pressed={sector === selected} onClick={() => select(slice.id)}
                      onFocus={() => setPreview(undefined)}
                      onPointerEnter={e => { if (e.pointerType === "mouse") setPreview(slice.id); }}
                      onPointerLeave={() => setPreview(undefined)}
                      className={cn(row, "cursor-pointer aria-pressed:font-semibold forced-colors:aria-pressed:outline", active === sector && "bg-muted")}>
                      {cells}
                    </button>
                  ) : <span className={row}>{cells}</span>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </figure>
  );
}
