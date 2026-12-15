import { getFrameClock } from "./frame-clock.js";

/**
 * Playback timeline shared by terminal recordings and code scenes.
 *
 * Framework-neutral: time advances on injected frame callbacks, so tests drive
 * it deterministically and React binds it through `usePlayback`. Time is in
 * seconds. Cues are sorted timestamps (recording markers, scene steps) that
 * `step()` moves between, so every timeline is both auto-playable and
 * manually steppable.
 */

export interface PlaybackState {
  /** Current position in seconds, clamped to [0, duration]. */
  time: number;
  duration: number;
  playing: boolean;
  speed: number;
  /** Reached the end without looping; `play()` restarts from 0. */
  ended: boolean;
}

export interface PlaybackClock {
  now(): number;
  requestFrame(callback: () => void): unknown;
  cancelFrame(handle: unknown): void;
}

export interface PlaybackOptions {
  duration: number;
  cues?: readonly number[] | undefined;
  speed?: number | undefined;
  loop?: boolean | undefined;
  /** Starting position; defaults to 0. */
  time?: number | undefined;
  clock?: PlaybackClock | undefined;
}

export interface Playback {
  getState(): PlaybackState;
  /** The second argument marks the first snapshot after returning to view. */
  subscribe(listener: (state: PlaybackState, resumed: boolean) => void): () => void;
  /** Suspend notifications and frame requests while the logical timeline advances. */
  setVisible(visible: boolean): void;
  play(): void;
  pause(): void;
  toggle(): void;
  seek(time: number): void;
  seekBy(delta: number): void;
  /** Move to the next (1) or previous (-1) cue and pause there. */
  step(direction: 1 | -1): void;
  setSpeed(speed: number): void;
  setDuration(duration: number): void;
  setCues(cues: readonly number[]): void;
  setLoop(loop: boolean): void;
  dispose(): void;
}

/** Tolerance so a position sitting exactly on a cue counts as "at" it. */
const EPSILON = 1e-3;

/** Index of the last cue at or before `time`, or -1 when before the first. */
export function cueIndexAt(cues: readonly number[], time: number): number {
  let low = 0;
  let high = cues.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (cues[mid]! <= time + EPSILON) low = mid + 1;
    else high = mid;
  }
  return low - 1;
}

export const defaultClock = getFrameClock;

export function createPlayback(options: PlaybackOptions): Playback {
  const clock = options.clock ?? defaultClock();
  let cues = [...(options.cues ?? [])].sort((a, b) => a - b);
  let loop = options.loop ?? false;
  let state: PlaybackState = {
    duration: Math.max(0, options.duration),
    time: 0,
    playing: false,
    speed: options.speed ?? 1,
    ended: false,
  };
  state.time = clamp(options.time ?? 0);
  const listeners = new Set<(state: PlaybackState, resumed: boolean) => void>();
  let visible = true;
  let dirty = false;
  let frame: unknown;
  /** Wall-clock anchor: at `anchorNow` ms the position was `anchorTime` s. */
  let anchorNow = 0;
  let anchorTime = 0;

  function clamp(time: number) {
    return Math.min(Math.max(0, time), state.duration);
  }

  function notify(resumed = false) {
    dirty = !visible;
    if (visible) for (const listener of listeners) listener(state, resumed);
  }

  function emit(next: Partial<PlaybackState>) {
    state = { ...state, ...next };
    notify();
  }

  function reanchor(now = clock.now()) {
    anchorNow = now;
    anchorTime = state.time;
  }

  function stopFrames() {
    if (frame !== undefined) clock.cancelFrame(frame);
    frame = undefined;
  }

  // Sample from an absolute anchor, never by counting frames. No timers or
  // intermediate state changes are needed even after many loops out of view.
  function sample(now = clock.now()): PlaybackState {
    if (!state.playing) return state;
    // A frame timestamp can predate a play or seek in the same frame.
    const elapsed = Math.max(0, now - anchorNow);
    const time = anchorTime + elapsed / 1000 * state.speed;
    if (time < state.duration) return { ...state, time };
    if (loop && state.duration > 0) return { ...state, time: time % state.duration };
    return { ...state, time: state.duration, playing: false, ended: true };
  }

  function schedule() {
    // Subscribers can pause, dispose, or restart synchronously.
    if (visible && state.playing && frame === undefined) frame = clock.requestFrame(tick);
  }

  function tick() {
    frame = undefined;
    if (!visible || !state.playing) return;
    state = sample();
    notify();
    schedule();
  }

  const playback: Playback = {
    getState: () => visible ? state : sample(),
    setVisible(next) {
      if (visible === next) return;
      visible = next;
      if (!next) return stopFrames();
      if (state.playing || dirty) {
        // The first browser frame may predate the visibility notification.
        // Move the anchor to this exact sample so it cannot draw backwards.
        const now = clock.now();
        state = sample(now);
        reanchor(now);
        notify(true);
        schedule();
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    play() {
      if (!visible) state = sample();
      if (state.playing) return;
      const time = state.ended || state.time >= state.duration ? 0 : state.time;
      state = { ...state, time, playing: true, ended: false };
      reanchor();
      notify();
      schedule();
    },
    pause() {
      if (!state.playing) return;
      stopFrames();
      if (!visible) state = sample();
      emit({ playing: false });
    },
    toggle() {
      if (playback.getState().playing) playback.pause();
      else playback.play();
    },
    seek(time) {
      // play() restarts from 0 whenever the position is at the end, so a seek
      // never needs to preserve `ended`.
      state = { ...state, time: clamp(time), ended: false };
      reanchor();
      notify();
    },
    seekBy(delta) {
      playback.seek(playback.getState().time + delta);
    },
    step(direction) {
      playback.pause();
      if (cues.length === 0) return;
      const current = cueIndexAt(cues, state.time);
      let target: number;
      if (direction > 0) {
        target = current + 1;
        if (target >= cues.length) return;
      } else {
        // From between cues, "previous" means the start of the current cue.
        const onCue = current >= 0 && Math.abs(cues[current]! - state.time) <= EPSILON;
        target = onCue ? current - 1 : current;
        if (target < 0) {
          playback.seek(0);
          return;
        }
      }
      playback.seek(cues[target]!);
    },
    setSpeed(speed) {
      if (!(speed > 0) || speed === state.speed) return;
      const now = clock.now();
      state = sample(now);
      reanchor(now);
      if (!state.playing) stopFrames();
      emit({ speed });
    },
    setDuration(duration) {
      const next = Math.max(0, duration);
      if (next === state.duration) return;
      state = { ...playback.getState(), duration: next };
      emit({ time: clamp(state.time) });
      reanchor();
    },
    setCues(next) {
      cues = [...next].sort((a, b) => a - b);
    },
    setLoop(next) {
      if (loop === next) return;
      // Retain the current phase when looping is switched off after many laps.
      if (state.playing) {
        const now = clock.now();
        state = sample(now);
        reanchor(now);
        if (!state.playing) {
          stopFrames();
          notify();
        }
      }
      loop = next;
    },
    dispose() {
      stopFrames();
      listeners.clear();
      state = { ...state, playing: false };
    },
  };
  return playback;
}
