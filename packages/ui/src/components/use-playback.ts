import * as React from "react";
import { observeVisibility, createPlayback, type Playback, type PlaybackClock, type PlaybackState } from "../lib/timing";

export interface UsePlaybackOptions {
  duration: number;
  /** Initial time source. Omit to share the page's clock. */
  clock?: PlaybackClock;
  /** Defer drawing while this element is outside the viewport. */
  viewport?: React.RefObject<Element | null>;
  /** Reports half-visible status for opt-in autoplay. */
  onVisibilityChange?: (visible: boolean) => void;
  cues?: readonly number[];
  loop?: boolean;
  speed?: number | undefined;
  /** Initial position (e.g. the poster frame). Later changes are applied with `seek`. */
  time?: number;
  /**
   * While playing, whether a time-only change is worth a render. The clock
   * ticks every animation frame; a consumer whose output changes less often
   * (a recording between output events) returns false to skip the render.
   * State changes other than time always render.
   */
  commit?: ((committed: PlaybackState, next: PlaybackState) => boolean) | undefined;
}

/**
 * Binds a `Playback` clock to React state. The clock is created once; option
 * changes are pushed into it. Hidden views retain their timeline without rendering.
 */
export function usePlayback(options: UsePlaybackOptions): [PlaybackState, Playback] {
  // Created once, lazily; later option changes are pushed in by the effects below.
  const [playback] = React.useState(() =>
    createPlayback({
      duration: options.duration,
      clock: options.clock,
      cues: options.cues,
      loop: options.loop,
      speed: options.speed,
      time: options.time,
    }),
  );
  const [state, setState] = React.useState(() => playback.getState());

  const visibility = React.useRef(options.onVisibilityChange);
  const commit = React.useRef(options.commit);
  React.useEffect(() => {
    commit.current = options.commit;
    visibility.current = options.onVisibilityChange;
  }, [options.commit, options.onVisibilityChange]);

  React.useEffect(() => {
    let committed = playback.getState();
    setState(committed);
    const unsubscribe = playback.subscribe((next, resumed) => {
      // (`ended` only changes with `playing`.)
      const timeOnly =
        next.playing &&
        committed.playing &&
        next.speed === committed.speed &&
        next.duration === committed.duration;
      if (!resumed && timeOnly && commit.current && !commit.current(committed, next)) return;
      committed = next;
      setState(next);
    });
    return () => {
      unsubscribe();
      playback.pause();
    };
  }, [playback]);

  React.useEffect(() => observeVisibility(options.viewport?.current, playback,
    visible => visibility.current?.(visible)), [playback, options.viewport]);

  React.useEffect(() => playback.setDuration(options.duration), [playback, options.duration]);
  React.useEffect(() => playback.setLoop(options.loop ?? false), [playback, options.loop]);
  React.useEffect(() => {
    if (options.speed) playback.setSpeed(options.speed);
  }, [playback, options.speed]);
  const cueKey = options.cues?.join(",") ?? "";
  React.useEffect(() => {
    playback.setCues(cueKey ? cueKey.split(",").map(Number) : []);
  }, [playback, cueKey]);

  return [state, playback];
}

/**
 * Whether the user asks for reduced motion, read at call time (false during
 * SSR). Read it when deciding to start motion, not from state that settles a
 * commit later, so autoplay can't slip through on the first render.
 */
export function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}
