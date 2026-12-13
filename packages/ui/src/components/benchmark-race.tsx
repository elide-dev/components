import { useRef } from "react";
import { useMessages } from "../i18n/context";
import { formatMessage } from "../i18n/format";
import { chartColor } from "../lib/chart";
import { cn } from "../lib/utils";
import { BenchmarkComparison, type BenchmarkRow } from "./benchmark-comparison";
import { usePlayback } from "./use-playback";

export interface BenchmarkRaceProps {
  /** Duration in ms unless batchSize is supplied, then throughput per second. */
  row: BenchmarkRow;
  unit: string;
  baselineLabel: string;
  candidateLabel: string;
  /** Work per dot. Each duration dot always represents one completed run. */
  batchSize?: number;
  /** Playback seconds per measured second. */
  slowdown?: number;
  /** Timeline length and initial paused position, in playback seconds. */
  duration: number;
  poster?: number;
  /** Localized legend with {batch} for the size of a dot. */
  legend: string;
  notes: string;
  error?: string;
  className?: string;
}

function crossingsPerSecond(value: number | null, slowdown: number, batchSize?: number) {
  if (value === null || !Number.isFinite(value) || value < 0 || slowdown <= 0) return NaN;
  if (batchSize === undefined) return value > 0 ? 1000 / value / slowdown : NaN;
  return batchSize > 0 ? value / batchSize / slowdown : NaN;
}

function Lanes({ row, batchSize, slowdown = 1, duration, poster = 0, baselineLabel, candidateLabel }: BenchmarkRaceProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const [state, playback] = usePlayback({ duration, time: poster, viewport });
  const m = useMessages().terminal;
  // All throughput dots share one travel time. Shorten it for high rates
  // so even the faster lane has at most 16 dots in flight.
  const rates = {
    baseline: crossingsPerSecond(row.baseline, slowdown, batchSize),
    candidate: crossingsPerSecond(row.candidate, slowdown, batchSize),
  };
  const travel = 16 / Math.max(16, rates.baseline || 0, rates.candidate || 0);
  const speeds = [0.25, 0.5, 1, 2, 4];
  const control = "min-h-9 cursor-pointer rounded-md border border-border px-3 font-medium hover:bg-muted";

  return (
    <div ref={viewport} className="grid gap-3 text-xs">
      {(["baseline", "candidate"] as const).map(side => {
        const base = side === "baseline";
        const rate = rates[side];
        const work = rate * state.time;
        const density = batchSize === undefined ? 1 : rate * travel;
        const phase = work - Math.floor(work);
        const count = Number.isFinite(work) && rate > 0 ? Math.floor(density + phase) : 0;
        return (
          <div key={side} className="grid gap-1.5">
            <div className="flex justify-between gap-2 font-medium">
              <bdi>{base ? baselineLabel : candidateLabel}</bdi>
              <span className="font-mono tabular-nums">{Number.isFinite(work) ? Math.floor(work) : "—"}</span>
            </div>
            <div aria-hidden className="relative h-5 overflow-hidden rounded-md border-e-2 border-foreground bg-muted">
              {Array.from({ length: count }, (_, i) => (
                <span key={i} className="absolute top-1 size-3 rounded-full"
                  style={{ backgroundColor: chartColor(base ? "neutral" : "primary", 0),
                    insetInlineStart: `calc(${100 * (1 - (1 - phase + i) / density)}% - 6px)` }} />
              ))}
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={control} onClick={() => playback.toggle()}>
          {state.playing ? m.pause : m.play}
        </button>
        <button type="button" className={control} onClick={() => { playback.seek(0); playback.play(); }}>
          {m.restart}
        </button>
        <input className="min-w-20 flex-1 accent-primary" aria-label={m.seek} type="range" min={0}
          max={duration} step="any" value={state.time} onChange={event => playback.seek(event.target.valueAsNumber)} />
        <button type="button" className={control} aria-label={formatMessage(m.speed, { speed: state.speed + "×" })}
          onClick={() => playback.setSpeed(speeds[(speeds.indexOf(state.speed) + 1) % speeds.length])}>
          {state.speed}×
        </button>
      </div>
    </div>
  );
}

/** Playback is opt-in. Only the lanes subscribe to animation frames. */
export function BenchmarkRace(props: BenchmarkRaceProps) {
  const { row, unit, batchSize, legend, notes, error, className, baselineLabel, candidateLabel } = props;
  return (
    <div className={cn("grid min-w-0 grid-cols-1 gap-4 wrap-anywhere", className)}>
      <p className="text-xs text-muted-foreground">{formatMessage(legend, { batch: batchSize ?? 1 })}</p>
      <Lanes {...props} />
      <BenchmarkComparison className="border-t border-border pt-4" rows={[row]} unit={unit}
        baselineLabel={baselineLabel} candidateLabel={candidateLabel} better={batchSize === undefined ? "lower" : "higher"} />
      <p className="text-xs text-muted-foreground">{notes}</p>
      {error && <p className="text-sm text-danger-emphasis">{error}</p>}
    </div>
  );
}
