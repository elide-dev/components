import { createFrameChannel } from "./frame-clock.js";

/**
 * Coalesce small, nonvisual work into a later main-thread task. Only a wakeup
 * crosses the port, so values stay local. Close the port pair when done.
 */
export function createTaskChannel<T>(consume: (value: T) => void) {
  let ports: MessageChannel | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: { value: T } | undefined;
  let disposed = false;

  function deliver() {
    timer = undefined;
    const job = pending;
    pending = undefined;
    if (job) consume(job.value);
  }

  function cancel() {
    pending = undefined;
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    if (ports) ports.port1.onmessage = null;
    ports?.port1.close();
    ports?.port2.close();
    ports = undefined;
  }

  return {
    push(value: T) {
      if (disposed) return;
      if (pending) {
        pending.value = value;
        return;
      }
      pending = { value };
      if (typeof MessageChannel === "undefined") {
        timer = setTimeout(deliver, 0);
        return;
      }
      if (!ports) {
        ports = new MessageChannel();
        ports.port1.onmessage = deliver;
      }
      ports.port2.postMessage(null);
    },
    cancel,
    dispose() {
      disposed = true;
      cancel();
    },
  };
}

/**
 * Take ownership of a dedicated Worker with one response per input. Post at
 * most one job at a time and keep only the latest replacement. A newer input
 * supersedes even a result already waiting to draw. Only dispose terminates
 * an active computation. Pass transferable buffers for large binary payloads.
 */
export function createWorkerChannel<Input, Output>(
  worker: Worker,
  onResult: (output: Output, timeMs: number) => void,
  onError: (error: Error) => void,
) {
  const results = createFrameChannel(onResult);
  let next: { input: Input; transfer: Transferable[] } | undefined;
  let busy = false;
  let stale = false;
  let disposed = false;

  // Defer the structured clone and transfer out of the current render task.
  const send = createTaskChannel<void>(() => {
    if (busy || !next) return;
    const job = next;
    next = undefined;
    busy = true;
    stale = false;
    try {
      worker.postMessage(job.input, job.transfer);
    } catch (error) {
      busy = false;
      onError(error instanceof Error ? error : new Error(String(error)));
    }
  });

  function cancel() {
    stale = true;
    next = undefined;
    send.cancel();
    results.cancel();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancel();
    worker.onmessage = worker.onerror = worker.onmessageerror = null;
    worker.terminate();
  }

  worker.onmessage = (event: MessageEvent<Output>) => {
    if (!busy || disposed) return;
    busy = false;
    if (next) send.push();
    else if (!stale) results.push(event.data);
  };
  worker.onerror = event => {
    dispose();
    onError(new Error(event.message || "Worker failed"));
  };
  worker.onmessageerror = () => {
    dispose();
    onError(new Error("Cannot deserialize worker response"));
  };

  return {
    push(input: Input, transfer: Transferable[] = []) {
      if (disposed) return;
      results.cancel();
      next = { input, transfer };
      if (!busy) send.push();
    },
    setVisible: results.setVisible,
    cancel,
    dispose,
  };
}
