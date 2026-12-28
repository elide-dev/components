import { SummaryNumber } from "./summary-number";
import { shareFormat } from "../i18n/formatters";
import { pieChartClasses as css } from "../lib/styles/pie-chart";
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
  tone?: ChartTone | undefined;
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
  const amount = (value: number | null, embedded = false) =>
    measured(value) && Math.abs(value) >= 1000 ? <SummaryNumber value={value} unit={unit} embedded={embedded} /> : format(value);
  const percent = shareFormat(locale);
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
    ?? sectors.reduce<PieArcDatum<PieSlice> | undefined>((best, s) => !best || s.value > best.value ? s : best, undefined);
  const active = sectors.find(s => s.data.id === preview) ?? selected;
  function select(id: string) {
    setPreview(undefined);
    if (selectedId === undefined) setLocalId(id);
    onSelect?.(id);
  }

  return (
    <figure aria-labelledby={heading} className={cn(css.figure, className)}>
      <figcaption className={css.figcaption}>
        <span id={heading} className={css.label}>{label}</span>
        {complete && slices.length > 0 && (
          <span className={css.labelFlexFlexWrap}>
            {labels.total} <bdi className={css.bdi}>{amount(total)}</bdi>
          </span>
        )}
      </figcaption>
      <div className={cn(css.layout, drawable && css.chartGrid)}>
        {active ? (
          <div aria-hidden className={css.layoutRelativeMxAuto}>
            <svg className={css.svg} viewBox="-105 -105 210 210">
              {sectors.map(section => section.value > 0 && (
                <path key={section.data.id} d={shape(section)!} fill={color(section.data)}
                  className={css.path}
                  strokeWidth={1.5} strokeLinejoin="round" onClick={() => select(section.data.id)}
                  onPointerLeave={() => setPreview(undefined)}
                  onPointerEnter={e => { if (e.pointerType === "mouse") setPreview(section.data.id); }}>
                  <title>{[section.data.label, format(section.data.value), share(section.data)].join(" · ")}</title>
                </path>
              ))}
              {/* Pin a subpixel share on the selection rail without enlarging its wedge. */}
              {active.value > 0 && (active.value < 0.005
                ? <circle className={css.circle} r={2.5} transform={`translate(${outline.centroid(active)})`} />
                : <path className={css.circle} d={outline(active)!} />)}
            </svg>
            {donut && (
              <div className={css.overlay}>
                <bdi className={css.bdiMaxWFullTruncate}>{share(active.data)}</bdi>
                <bdi className={css.bdiMt05MaxWFull}>{active.data.label}</bdi>
              </div>
            )}
          </div>
        ) : (
          <p role="status" className={css.description}>{complete ? labels.empty : labels.incomplete}</p>
        )}
        {slices.length > 0 && (
          <ul className={css.list}>
            {slices.map((slice, i) => {
              const sector = sectors[i];
              const cells = (
                <>
                  <span className={css.labelFlexMinW0}>
                    {sector && (
                      <svg aria-hidden viewBox="-11 -11 22 22" className={css.svgSize5Shrink0}>
                        <circle r={10} className={css.circleFillMutedStrokeBorder} />
                        {sector.value > 0 && <path d={keyShape(sector)!} fill={color(slice)} />}
                      </svg>
                    )}
                    <bdi className={css.wrapAnywhere}>{slice.label}</bdi>
                  </span>{" "}
                  <bdi className={css.bdiTextEndFontMono}>{amount(slice.value, !!sector)}</bdi>{" "}
                  {sector && <bdi className={css.bdiTextEndTextXs}>{share(slice)}</bdi>}
                </>
              );
              const row = css.row;
              return (
                <li key={slice.id} className={css.item}>
                  {sector ? (
                    <button type="button" aria-pressed={sector === selected} onClick={() => select(slice.id)}
                      onFocus={() => setPreview(undefined)}
                      onPointerEnter={e => { if (e.pointerType === "mouse") setPreview(slice.id); }}
                      onPointerLeave={() => setPreview(undefined)}
                      className={cn(row, css.action, active === sector && css.bgMuted)}>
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
