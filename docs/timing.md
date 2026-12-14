# Scheduling component work

The framework-independent `@elide-dev/components/timing` entry exposes the same window clock used by terminal recordings, code scenes, charts, the table of contents and `<eld-playback>`. It schedules a native frame only while there is work. Importing the entry starts no timers, observers or workers.

| Work | API | Execution |
| --- | --- | --- |
| One measurement, update or paint | `getFrameClock().requestFrame` | The next eligible phase on the main thread |
| Pointer or scroll samples | `createFrameChannel` | Latest value per phase, once per frame |
| Small deferred operations | `createTaskChannel` | Later main-thread task via MessageChannel, with a timer fallback |
| Costly computation | `createWorkerChannel` | A dedicated browser worker, with the latest result delivered in the update phase |
| Optional background preparation | `scheduleIdle` | Main-thread idle callback with a deadline |

Use CSS for decorative transitions and native scroll timelines. Keep user actions such as clicks, keyboard navigation and explicit seeks immediate. For a deadline such as dismissing clipboard feedback, use a timer.

## Use one reference time

Frame time is in milliseconds. Playback position and duration are in seconds. Starting two timelines inside one callback gives them the same anchor. They still have independent rates, cues and controls.

```ts
import { createPlayback, getFrameClock } from "@elide-dev/components/timing";

const clock = getFrameClock();
const left = createPlayback({ duration: 10, clock });
const right = createPlayback({ duration: 10, clock });
const start = clock.requestFrame(() => {
  left.play();
  right.play();
});

function disconnect() {
  clock.cancelFrame(start);
  left.dispose();
  right.dispose();
}
```

Callbacks run in registration order within **read**, **update**, then **write**. The default is update. A read can enqueue an update or a write in the same frame. Work requested for the current or an earlier phase waits for the next frame. Every callback gets the same timestamp, including calls to `clock.now()` during delivery. Outside a frame, `now()` reads the live clock. Use `createFrameClock(source)` for an isolated clock with a manual or host-provided source.

## Coalesce input before measuring

```ts
import { createFrameChannel, observeVisibility } from "@elide-dev/components/timing";

function track(plot: HTMLElement, select: (fraction: number) => void) {
  const update = createFrameChannel<number>(select);
  const pointer = createFrameChannel<number>(clientX => {
    const { left, width } = plot.getBoundingClientRect();
    if (width) update.push(Math.max(0, Math.min(1, (clientX - left) / width)));
  }, "read");
  const stop = observeVisibility(plot, pointer);
  const move = (event: PointerEvent) => pointer.push(event.clientX);
  plot.addEventListener("pointermove", move);
  return () => {
    stop();
    plot.removeEventListener("pointermove", move);
    pointer.cancel();
    update.cancel();
  };
}
```

Capture the input value during the event. Measure layout once in the read phase. Cancel queued pointer work when a click or keyboard action supersedes it. See [ChartFrame](../packages/ui/src/lib/chart-frame.tsx) for the full selection behavior.

## Keep time when drawing stops

`observeVisibility(element, view)` combines viewport intersection and document visibility. Call its returned cleanup function on disconnect. With no IntersectionObserver support the document visibility check still applies. In React pass a stable `viewport` ref to `usePlayback`. Hosts with their own visibility signal can call `view.setVisible(false)` and `view.setVisible(true)` directly.

A hidden playing timeline retains an absolute time anchor. It schedules no playback frames and sends no intermediate notifications. `getState()` samples the logical position on demand. On return it publishes one current snapshot, including elapsed time, speed changes, loop boundaries and completion. There is no replay or interpolation through missed frames. Explicit pauses stay paused, scenes still honor breakpoints and skipped terminal markers do not fire in a burst. Visible-only autoplay requires half visibility to start and honors reduced motion.

Hidden frame and worker channels retain the latest undrawn sample. They deliver it at the next eligible phase after re-entry. The visibility signal gates these updates only. A parent can still render its children for unrelated reasons.

## Send computation to a worker

A MessageChannel yields to a later task on the same thread. Use a Worker when the computation itself would block input or rendering. The [production example](../apps/elements/src/worker.tsx) sends generated chart ProtoJSON records to a [worker module](../apps/elements/src/totals.worker.ts) that totals each time slot across regions, retaining zeros and gaps.

```ts
import type { ChartPropsJson, SparklinePropsJson } from "@elide-dev/components/chart-proto";
import { createWorkerChannel, observeVisibility } from "@elide-dev/components/timing";

function connect(host: HTMLElement, draw: (result: SparklinePropsJson) => void) {
  const worker = new Worker(new URL("./totals.worker.ts", import.meta.url), { type: "module" });
  const totals = createWorkerChannel<ChartPropsJson, SparklinePropsJson>(worker, draw, console.error);
  const stop = observeVisibility(host, totals);
  return {
    update: totals.push,
    disconnect() {
      stop();
      totals.dispose();
    },
  };
}
```

Each channel takes ownership of a dedicated worker. Send exactly one response per input. The channel keeps at most one active job and one pending replacement. New input supersedes a result even if it has already arrived and is waiting to draw. Use these channels for replaceable snapshots, and a separate ordered queue when every event must be processed.

Posting happens in a later task. Keep inputs immutable until sent. To transfer a binary record, call `push(bytes, [bytes.buffer])` with an owned ArrayBuffer. Transferred buffers detach when posted. `cancel()` drops pending input and suppresses stale output while letting the active job finish. `dispose()` releases ports and terminates the worker. Worker failures are reported to the error callback. The host chooses the worker module and any fallback. No component starts a worker implicitly.
