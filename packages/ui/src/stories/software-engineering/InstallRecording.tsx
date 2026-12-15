import { useLayoutEffect, useState } from "react";
import { createJournalReader } from "@elide-dev/code-core/journal";
import { emptyInstall, reduceInstall, type InstallRecord } from "@elide-dev/code-core/install-journal";
import { control } from "../../lib/explorer-styles";

/** Story-only inspector. Remount with a new key when switching recordings. */
export function InstallRecording({ records, onFrame }: { records: readonly InstallRecord[]; onFrame?: (position: number, timeMs: number) => void }) {
  const [cursor] = useState(() => {
    const reader = createJournalReader(records, emptyInstall(), reduceInstall, 8);
    const playback = reader.cursor();
    playback.seekMs(records.at(-1)?.atMs ?? 0);
    return playback;
  });
  const [state, setState] = useState(cursor.snapshot);
  useLayoutEffect(() => {
    const unsubscribe = cursor.subscribe(() => setState(cursor.snapshot()));
    return () => {
      unsubscribe();
      cursor.dispose();
    };
  }, [cursor]);

  const { position, facts, playing, speed, time, duration } = state;
  useLayoutEffect(() => onFrame?.(position, Math.round(time * 1000)), [position, time, onFrame]);
  const current = records[position - 1];
  const attempts = [...facts.attempts];
  function tree(parent?: string) {
    const children = attempts.filter(([, attempt]) => attempt.parentId === parent);
    if (!children.length) return null;
    return <ul className={parent ? "ms-3 border-s border-border ps-2" : ""}>
      {children.map(([id, attempt]) => {
        const { progress, outcome, inconsistent, label, operationId } = attempt;
        return <li key={id}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 py-1" aria-current={id === current?.attemptId || undefined}>
            <span className={id === current?.attemptId ? "font-semibold text-primary-emphasis" : ""}>
              {label} <span className="font-mono text-xs text-muted-foreground">{id}</span>
            </span>
            <span className="text-end text-xs tabular-nums">
              {progress && <>{progress.value}{progress.total !== undefined && ` / ${progress.total}`} {progress.unit} · </>}
              {inconsistent && <strong>Inconsistent total · </strong>}
              {outcome ?? "Running"}
            </span>
          </div>
          {tree(operationId)}
        </li>;
      })}
    </ul>;
  }

  return <div className="grid min-w-0 gap-4 text-sm">
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={control} onClick={playing ? cursor.pause : cursor.play}>{playing ? "Pause" : "Play"}</button>
      <button type="button" className={control} disabled={!position} onClick={() => cursor.step(-1)}>Previous event</button>
      <button type="button" className={control} disabled={position === records.length} onClick={() => cursor.step(1)}>Next event</button>
      <select className={control} value={speed} aria-label="Playback speed" onChange={event => cursor.setSpeed(Number(event.target.value))}>
        {[0.01, 0.1, 0.5, 1, 2, 4].map(value => <option key={value} value={value}>{value}×</option>)}
      </select>
      <span className="ms-auto tabular-nums">{position} / {records.length}</span>
    </div>
    <label className="flex items-center gap-3 tabular-nums">
      <input className="min-w-0 flex-1 accent-primary" type="range" aria-label="Seek install" min={0}
        max={Math.round(duration * 1000)} value={Math.round(time * 1000)} onChange={event => {
          cursor.pause();
          cursor.seekMs(event.target.valueAsNumber);
        }} />
      {Math.round(time * 1000)} ms
    </label>
    <section>
      <h2 className="font-semibold">Operations</h2>
      {facts.incomplete && <p>Incomplete recording</p>}
      {tree() ?? <p>No operations yet</p>}
    </section>
    <section>
      <h2 className="font-semibold">Recorded event</h2>
      <pre className="mt-2 rounded-md bg-muted p-3 text-xs whitespace-pre-wrap wrap-anywhere" dir="ltr">
        {current ? JSON.stringify(current, null, 2) : "No event selected"}
      </pre>
    </section>
  </div>;
}
