import { afterEach, expect, it, vi } from "vitest";
import { createTaskChannel, createWorkerChannel } from "./timing";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("runs the latest main-thread task in a later turn, preserving local values", async () => {
  const seen: unknown[] = [];
  const value = { callback: () => 1 };
  let finish!: () => void;
  const done = new Promise<void>(resolve => { finish = resolve; });
  const channel = createTaskChannel<typeof value | null>(current => {
    seen.push(current);
    if (current) channel.push(null);
    else finish();
  });
  try {
    channel.push(null);
    channel.push(value);
    await Promise.resolve();
    expect(seen).toHaveLength(0);
    await done;
    expect(seen).toEqual([value, null]);
    expect(seen[0]).toBe(value);
  } finally {
    channel.dispose();
  }
});

function setup() {
  // Deterministic task fallback. The browser fixture exercises actual ports and a worker.
  vi.stubGlobal("MessageChannel", undefined);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
  const worker = { postMessage: vi.fn(), terminate: vi.fn() } as unknown as Worker;
  const receive = vi.fn();
  const error = vi.fn();
  const channel = createWorkerChannel<number, string>(worker, receive, error);
  const respond = (data: string) => worker.onmessage?.(new MessageEvent("message", { data }));
  const dispatch = () => vi.advanceTimersByTime(0);
  const draw = () => vi.advanceTimersToNextFrame();
  return { worker, channel, receive, error, respond, dispatch, draw };
}

it("bounds the queue during slow computations and suppresses stale results right up to drawing", () => {
  const { worker, channel, receive, respond, dispatch, draw } = setup();
  const bytes = new ArrayBuffer(16);
  channel.push(0);
  channel.push(1, [bytes]);
  expect(worker.postMessage).not.toHaveBeenCalled();
  dispatch();
  expect(worker.postMessage).toHaveBeenCalledWith(1, [bytes]);
  for (let i = 2; i <= 500; i++) channel.push(i);
  dispatch();
  expect(worker.postMessage).toHaveBeenCalledTimes(1);
  respond("obsolete");
  dispatch();
  expect(worker.postMessage).toHaveBeenCalledTimes(2);
  expect(worker.postMessage).toHaveBeenLastCalledWith(500, []);
  respond("superseded before paint");
  channel.push(501);
  draw();
  expect(receive).not.toHaveBeenCalled();
  respond("current");
  draw();
  expect(receive).toHaveBeenCalledExactlyOnceWith("current", performance.now());
  channel.dispose();
});

it("keeps computation running while hidden and only draws the current result on return", () => {
  const { channel, worker, receive, dispatch, respond, draw } = setup();
  channel.push(1);
  dispatch();
  respond("one");
  channel.setVisible(false);
  draw();
  channel.push(2);
  dispatch();
  respond("two");
  expect(worker.postMessage).toHaveBeenCalledTimes(2);
  expect(vi.getTimerCount()).toBe(0);
  expect(receive).not.toHaveBeenCalled();
  channel.setVisible(true);
  draw();
  expect(receive).toHaveBeenCalledExactlyOnceWith("two", performance.now());
  channel.dispose();
});

it("cancels waiting, running and undrawn work and releases the owned worker exactly once", () => {
  const { worker, channel, receive, respond, dispatch, draw } = setup();
  channel.push(1);
  channel.cancel();
  dispatch();
  expect(worker.postMessage).not.toHaveBeenCalled();
  channel.push(2);
  dispatch();
  channel.cancel();
  respond("late");
  draw();
  channel.push(3);
  dispatch();
  respond("undrawn");
  channel.dispose();
  channel.dispose();
  channel.push(4);
  draw();
  expect(worker.postMessage).toHaveBeenCalledTimes(2);
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(worker.onmessage).toBeNull();
  expect(receive).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});

it("recovers from a rejected transfer and releases resources on a fatal worker error", () => {
  const { worker, channel, error, dispatch } = setup();
  vi.mocked(worker.postMessage).mockImplementationOnce(() => { throw new Error("invalid transfer"); });
  channel.push(1);
  dispatch();
  expect(error).toHaveBeenCalledWith(new Error("invalid transfer"));
  channel.push(2);
  dispatch();
  expect(worker.postMessage).toHaveBeenCalledTimes(2);
  worker.onerror?.(new ErrorEvent("error", { message: "worker failed" }));
  expect(error).toHaveBeenLastCalledWith(new Error("worker failed"));
  expect(worker.terminate).toHaveBeenCalledOnce();
});
