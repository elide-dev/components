import { afterEach, describe, expect, it, vi } from "vitest";
import { createFrameChannel, createFrameClock, createPlayback, getFrameClock, type FrameSource } from "./timing";

// Wall time can advance during a long callback or lead the native frame timestamp.
function manualFrames() {
  let now = 0;
  let id = 0;
  const callbacks = new Map<number, FrameRequestCallback>();
  const source = {
    now: () => now,
    requestFrame: vi.fn((callback: FrameRequestCallback) => {
      callbacks.set(id, callback);
      return id++;
    }),
    cancelFrame: vi.fn((handle: unknown) => callbacks.delete(handle as number)),
  } satisfies FrameSource;
  return {
    source,
    get pending() { return callbacks.size; },
    elapse(ms: number) { now += ms; },
    frame(timestamp = now) {
      for (const [handle, callback] of [...callbacks]) {
        if (callbacks.delete(handle)) callback(timestamp);
      }
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("frame clock", () => {
  it("runs later phases in this frame and defers recursive or earlier work", () => {
    const native = manualFrames();
    const clock = createFrameClock(native.source);
    const log: string[] = [];
    clock.requestFrame(() => log.push("write"), "write");
    clock.requestFrame(() => {
      log.push("update");
      clock.requestFrame(() => log.push("next update"));
      clock.requestFrame(() => log.push("next read"), "read");
      clock.requestFrame(() => log.push("second write"), "write");
    });
    clock.requestFrame(() => {
      log.push("read");
      clock.requestFrame(() => log.push("second update"));
    }, "read");
    expect(native.pending).toBe(1);
    native.frame();
    expect(log).toEqual(["read", "update", "second update", "write", "second write"]);
    expect(native.pending).toBe(1);
    native.frame();
    expect(log.slice(5)).toEqual(["next read", "next update"]);
    expect(native.pending).toBe(0);
  });

  it.each([0, undefined])("cancels only the final task with a native handle of %s", handle => {
    const requestFrame = vi.fn(() => handle);
    const cancelFrame = vi.fn();
    const clock = createFrameClock({ now: () => 0, requestFrame, cancelFrame });
    const first = clock.requestFrame(vi.fn());
    const second = clock.requestFrame(vi.fn(), "read");
    expect(requestFrame).toHaveBeenCalledOnce();
    clock.cancelFrame(first);
    expect(cancelFrame).not.toHaveBeenCalled();
    clock.cancelFrame(second);
    clock.cancelFrame(second);
    expect(cancelFrame).toHaveBeenCalledExactlyOnceWith(handle);
    clock.requestFrame(vi.fn());
    expect(requestFrame).toHaveBeenCalledTimes(2);
  });

  it("allows cancellation of siblings and later phases during delivery", () => {
    const native = manualFrames();
    const clock = createFrameClock(native.source);
    const skipped = vi.fn();
    clock.requestFrame(() => {
      clock.cancelFrame(sibling);
      clock.cancelFrame(write);
      clock.cancelFrame(clock.requestFrame(skipped));
    });
    const sibling = clock.requestFrame(skipped);
    const write = clock.requestFrame(skipped, "write");
    native.frame();
    expect(skipped).not.toHaveBeenCalled();
    expect(native.pending).toBe(0);
    expect(native.source.requestFrame).toHaveBeenCalledOnce();
  });

  it("shares one timestamp even when earlier work runs long or throws", () => {
    const native = manualFrames();
    const clock = createFrameClock(native.source);
    const report = vi.fn();
    vi.stubGlobal("reportError", report);
    const failure = new Error("failed measurement");
    const seen: number[] = [];
    clock.requestFrame(time => {
      native.elapse(50);
      seen.push(time, clock.now());
      throw failure;
    }, "read");
    clock.requestFrame(time => seen.push(time, clock.now()));
    clock.requestFrame(time => seen.push(time, clock.now()), "write");
    native.frame(0);
    expect(report).toHaveBeenCalledExactlyOnceWith(failure);
    expect(seen).toEqual([0, 0, 0, 0, 0, 0]);
    expect(clock.now()).toBe(50);
    clock.requestFrame(time => seen.push(time));
    native.frame();
    expect(seen.at(-1)).toBe(50);
    expect(native.pending).toBe(0);
  });

  it("coalesces and cancels fallback timers without animation frames", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    vi.stubGlobal("requestAnimationFrame", undefined);
    vi.stubGlobal("cancelAnimationFrame", undefined);
    const clock = createFrameClock();
    const run = vi.fn();
    clock.cancelFrame(clock.requestFrame(run));
    expect(vi.getTimerCount()).toBe(0);
    clock.requestFrame(run);
    clock.requestFrame(run);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(16);
    expect(run.mock.calls).toEqual([[16], [16]]);
    expect(vi.getTimerCount()).toBe(0);
  });
});

it("delivers the latest input in its phase and defers a reentrant push until the next frame", () => {
  const native = manualFrames();
  const clock = createFrameClock(native.source);
  const seen: [number, number][] = [];
  const channel = createFrameChannel<number>((value, time) => {
    seen.push([value, time]);
    if (value === 3) channel.push(4);
  }, "write", clock);
  channel.push(1);
  channel.push(2);
  clock.requestFrame(() => channel.push(3));
  native.frame(10);
  expect(seen).toEqual([[3, 10]]);
  native.frame(20);
  expect(seen).toEqual([[3, 10], [4, 20]]);
  channel.push(5);
  channel.cancel();
  expect(native.pending).toBe(0);
  channel.push(0);
  native.frame(30);
  expect(seen).toEqual([[3, 10], [4, 20], [0, 30]]);
});

it("parks pending work offscreen and draws only the latest sample on the first frame back", () => {
  const native = manualFrames();
  const draw = vi.fn();
  const channel = createFrameChannel<number | undefined>(draw, "write", createFrameClock(native.source));
  channel.push(0);
  channel.setVisible(false);
  for (let i = 1; i <= 1000; i++) channel.push(i);
  expect(native.pending).toBe(0);
  expect(draw).not.toHaveBeenCalled();
  channel.setVisible(true);
  native.frame(5000);
  expect(draw).toHaveBeenCalledExactlyOnceWith(1000, 5000);
  expect(native.pending).toBe(0);
  channel.setVisible(false);
  channel.push(1001);
  channel.cancel();
  channel.setVisible(true);
  expect(native.pending).toBe(0);
  channel.push(undefined);
  native.frame(5016);
  expect(draw).toHaveBeenLastCalledWith(undefined, 5016);
});

it("keeps independent players on one frame without advancing before their play or seek anchors", () => {
  const native = manualFrames();
  vi.stubGlobal("requestAnimationFrame", native.source.requestFrame);
  vi.stubGlobal("cancelAnimationFrame", native.source.cancelFrame);
  vi.spyOn(performance, "now").mockImplementation(native.source.now);
  const players = Array.from({ length: 50 }, () => createPlayback({ duration: 10 }));
  native.elapse(100);
  for (const player of players) player.play();
  players[0]!.subscribe(() => native.elapse(25));
  expect(native.pending).toBe(1);
  native.frame(96);
  expect(players.every(player => player.getState().time === 0)).toBe(true);
  native.elapse(475);
  native.frame();
  expect(players.every(player => player.getState().time === 0.5)).toBe(true);
  players[0]!.seek(5);
  native.frame(620);
  expect(players[0]!.getState().time).toBe(5);
  expect(players[1]!.getState().time).toBe(0.52);
  for (const player of players) player.dispose();
  expect(native.pending).toBe(0);
  expect(getFrameClock().now()).toBe(native.source.now());
});

it("never steps backwards when a browser frame predates re-entry", () => {
  const native = manualFrames();
  const player = createPlayback({ clock: createFrameClock(native.source), duration: 5 });
  player.play();
  player.setVisible(false);
  native.elapse(1500);
  player.setVisible(true);
  expect(player.getState().time).toBe(1.5);
  native.frame(1495);
  expect(player.getState().time).toBe(1.5);
  native.elapse(20);
  native.frame();
  expect(player.getState().time).toBe(1.52);
  player.dispose();
});
