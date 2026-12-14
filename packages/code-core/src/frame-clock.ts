/** Frame time uses the browser's monotonic millisecond timeline. */
export type FramePhase = "read" | "update" | "write";
type Task = (timeMs: number) => void;

/** An asynchronous source, replaceable with a manual driver in tests. */
export interface FrameSource {
  now(): number;
  requestFrame(callback: Task): unknown;
  cancelFrame(handle: unknown): void;
}

export interface FrameClock extends FrameSource {
  /** One shot. Reads precede updates, then writes. The default phase is update. */
  requestFrame(callback: Task, phase?: FramePhase): number;
}

const browser: FrameSource = {
  now: () => typeof performance === "undefined" ? Date.now() : performance.now(),
  requestFrame: run => typeof requestAnimationFrame === "function"
    ? requestAnimationFrame(run) : setTimeout(() => run(browser.now()), 16),
  cancelFrame(handle) {
    if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(handle as number);
    else clearTimeout(handle as ReturnType<typeof setTimeout>);
  },
};

/**
 * Multiplex one outstanding native frame. Each phase snapshots its last ID
 * before running so a task can enqueue a later phase in this frame, but
 * rescheduling itself always waits until the next frame.
 */
export function createFrameClock(source: FrameSource = browser): FrameClock {
  const queues = { read: new Map<number, Task>(), update: new Map<number, Task>(), write: new Map<number, Task>() };
  const phases = Object.values(queues);
  let sequence = 0;
  let timestamp: number | undefined;
  let scheduled = false;
  let pending: unknown;
  const hasWork = () => queues.read.size || queues.update.size || queues.write.size;

  function schedule() {
    if (timestamp === undefined && !scheduled && hasWork()) {
      pending = source.requestFrame(flush);
      scheduled = true;
    }
  }

  function flush(time: number) {
    scheduled = false;
    pending = undefined;
    timestamp = time;
    try {
      for (const queue of phases) {
        const last = sequence;
        for (const [id, task] of queue) {
          if (id > last) break;
          queue.delete(id);
          try {
            task(time);
          } catch (error) {
            // Match independent native callbacks. One failure must not starve siblings.
            if (typeof reportError === "function") reportError(error);
            else setTimeout(() => { throw error; }, 0);
          }
        }
      }
    } finally {
      timestamp = undefined;
      schedule();
    }
  }

  return {
    now: () => timestamp ?? source.now(),
    requestFrame(callback, phase = "update") {
      const id = ++sequence;
      queues[phase].set(id, callback);
      schedule();
      return id;
    },
    cancelFrame(id) {
      if (typeof id !== "number") return;
      for (const queue of phases) if (queue.delete(id)) break;
      if (scheduled && !hasWork()) {
        scheduled = false;
        source.cancelFrame(pending);
        pending = undefined;
      }
    },
  };
}

// UI inlines code-core, while custom elements load the standalone package.
// Share a compatible clock per window even when both copies are on one page.
const key = Symbol.for("@elide-dev/frame-clock/v1");
export function getFrameClock(): FrameClock {
  if (typeof window === "undefined") return createFrameClock();
  const host = window as Window & { [key]?: FrameClock };
  return host[key] ??= createFrameClock();
}

/** Coalesce a burst of input to its latest sample. Cancel drops the retained value. */
export function createFrameChannel<T>(
  consume: (value: T, timeMs: number) => void,
  phase: FramePhase = "update",
  clock?: FrameClock,
) {
  let pending: number | undefined;
  let sample: { value: T } | undefined;
  let visible = true;

  function deliver(time: number) {
    const latest = sample;
    pending = sample = undefined;
    if (latest) consume(latest.value, time);
  }
  function schedule() {
    if (!visible || !sample || pending !== undefined) return;
    clock ??= getFrameClock();
    pending = clock.requestFrame(deliver, phase);
  }
  function unschedule() {
    if (pending !== undefined) clock?.cancelFrame(pending);
    pending = undefined;
  }

  return {
    push(value: T) {
      if (sample) sample.value = value;
      else sample = { value };
      schedule();
    },
    /** Park delivery offscreen and draw only the latest sample on return. */
    setVisible(next: boolean) {
      visible = next;
      if (visible) schedule();
      else unschedule();
    },
    cancel() {
      unschedule();
      sample = undefined;
    },
  };
}

/** Gate drawing on both page and viewport visibility, without React state. */
export function observeVisibility(
  target: Element | null | undefined,
  view: { setVisible(visible: boolean): void },
  onVisibilityChange?: (halfVisible: boolean) => void,
) {
  const page = target?.ownerDocument ?? document;
  let onscreen = true;
  let halfVisible = true;
  function sync() {
    view.setVisible(onscreen && !page.hidden);
    onVisibilityChange?.(halfVisible && !page.hidden);
  }
  let observer: IntersectionObserver | undefined;
  if (target && typeof IntersectionObserver === "function") {
    halfVisible = false;
    observer = new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      onscreen = entry.isIntersecting;
      halfVisible = onscreen && entry.intersectionRatio >= 0.5;
      sync();
    }, { threshold: [0, 0.5] });
    observer.observe(target);
  }
  page.addEventListener("visibilitychange", sync);
  sync();
  return () => {
    observer?.disconnect();
    page.removeEventListener("visibilitychange", sync);
  };
}
