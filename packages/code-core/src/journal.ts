import { createPlayback, type PlaybackClock } from "./playback.js";

export interface JournalRecord {
  readonly sessionId: string;
  /** One-based ingestion order. Position zero is the empty prefix. */
  readonly position: number;
  readonly atMs: number;
}

/** Include all ties, without the presentation clock's cue tolerance. */
export function throughTime(records: readonly { atMs: number }[], seconds: number) {
  let low = 0;
  let high = records.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (records[mid]!.atMs / 1000 <= seconds) low = mid + 1;
    else high = mid;
  }
  return low;
}

/**
 * A reader owns its checkpoints for exactly one immutable recording and reducer.
 * Reducers must return immutable facts. No checkpoints or effects cross sessions.
 */
export function createJournalReader<R extends JournalRecord, S>(
  recording: readonly R[],
  initial: S,
  reduce: (facts: S, record: R) => S,
  interval = 128,
) {
  if (!Number.isSafeInteger(interval) || interval < 1) throw new RangeError("Invalid checkpoint interval");
  const records = recording.slice();
  const checkpoints = [initial];
  let state = initial;
  for (const [index, record] of records.entries()) {
    if (!record.sessionId || record.sessionId !== records[0]!.sessionId || record.position !== index + 1
      || !Number.isFinite(record.atMs) || record.atMs < (records[index - 1]?.atMs ?? 0)) {
      throw new RangeError(`Invalid journal record at position ${index + 1}`);
    }
    state = reduce(state, record);
    if (record.position % interval === 0) checkpoints.push(state);
  }

  function at(position: number) {
    if (!Number.isSafeInteger(position) || position < 0 || position > records.length) {
      throw new RangeError("Position outside recording");
    }
    const checkpoint = Math.floor(position / interval);
    let facts: S = checkpoints[checkpoint]!;
    for (let i = checkpoint * interval; i < position; i++) facts = reduce(facts, records[i]!);
    return facts;
  }

  function cursor(clock?: PlaybackClock) {
    const duration = (records.at(-1)?.atMs ?? 0) / 1000;
    const playback = createPlayback({ duration, clock });
    let pinned: number | undefined = 0;
    const position = () => pinned ?? throughTime(records, playback.getState().time);
    return {
      snapshot() {
        const count = position();
        return { ...playback.getState(), position: count, facts: at(count) };
      },
      seekMs(ms: number) {
        if (!Number.isFinite(ms)) throw new RangeError("Invalid seek time");
        pinned = undefined;
        playback.seek(ms / 1000);
      },
      step(direction: 1 | -1) {
        playback.pause();
        pinned = Math.max(0, Math.min(records.length, position() + direction));
        playback.seek((records[pinned - 1]?.atMs ?? 0) / 1000);
      },
      play() {
        // Resuming consumes remaining ties. At the last timestamp play()
        // would otherwise restart the entire recording before showing them.
        if (pinned !== undefined && pinned < records.length && playback.getState().time === duration) {
          pinned = undefined;
          playback.seek(duration);
          return;
        }
        pinned = undefined;
        if (duration > 0) playback.play();
      },
      pause: playback.pause,
      setSpeed: playback.setSpeed,
      subscribe: (notify: () => void) => playback.subscribe(notify),
      dispose: playback.dispose,
    };
  }

  return { at, cursor };
}
