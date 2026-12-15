import assert from "node:assert/strict";
import { renderTimes, traceWindow } from "./browser.mjs";

export const rounds = 7;
const refreshMs = 1000 / 60;

function windowEvents(events, name, mainThread = true) {
  const { start, end } = traceWindow(events, name);
  return events.filter(e => e.pid === start.pid && (!mainThread || e.tid === start.tid) &&
    e.ts >= start.ts && e.ts < end.ts);
}

export function jitMetrics(events) {
  const warmup = windowEvents(events, "warmup");
  const optimizations = warmup.filter(e => e.name === "V8.OptimizeConcurrentFinalize" ||
    e.name === "V8.MaglevConcurrentFinalize").length;
  assert.ok(optimizations, "V8 did not optimize during warmup");
  const count = list => list.filter(e => e.name === "V8.DeoptimizeCode").length;
  const control = count(windowEvents(events, "control"));
  assert.ok(control, "V8 deoptimization control failed");
  const deopts = Array.from({ length: rounds }, (_, i) => count(windowEvents(events, "jit" + i)));
  return { optimizations, warmup: count(warmup), control, deopts, pass: deopts.every(n => n === 0) };
}

export function renderMetrics(events, name, expected) {
  const renderMs = renderTimes(events, name);
  assert.equal(renderMs.length, expected, name + " incomplete render trace");
  const p95 = renderMs.toSorted((a, b) => a - b)[Math.ceil(expected * 0.95) - 1];
  return { renderMs, p95, pass: p95 <= 8 };
}

// Callback gaps and compositor drops can describe the same missed refresh.
// Budget each independently, without charging the same stall twice.
export function motionMetrics(events, name, intervals, longFrames, expectedDraws) {
  const frames = windowEvents(events, name, false);
  const ids = type => new Set(frames.filter(e => e.name === type).map(e => e.args.frameSeqId));
  const begun = ids("BeginFrame");
  const drawn = ids("DrawFrame");
  const dropped = ids("DroppedFrame");
  assert.ok(begun.size >= intervals.length && drawn.size > 0, name + " incomplete compositor trace");
  assert.ok([...begun, ...drawn, ...dropped].every(Number.isInteger), "Invalid frame sequence");
  assert.ok(intervals.length && intervals.every(ms => Number.isFinite(ms) && ms > 0));
  const missed = intervals.map(ms => Math.max(0, Math.round(ms / refreshMs) - 1));
  const lost = missed.reduce((a, b) => a + b, 0);
  const consecutive = missed.some(n => n > 1) || [...dropped].some(id => dropped.has(id + 1));
  const cadence = intervals.length * 1000 / intervals.reduce((a, b) => a + b, 0);
  const delivery = Math.min(cadence / 60, intervals.length / (intervals.length + lost), 1 - dropped.size / begun.size,
    expectedDraws ? drawn.size / expectedDraws : 1);
  const idle = windowEvents(events, "idle").filter(e => e.name === "FireAnimationFrame").length;
  return {
    intervals, longFrames, begun: begun.size, drawn: drawn.size, dropped: [...dropped], lost,
    cadence, delivery, consecutive, idle, pass: delivery >= 0.99 && !consecutive && !longFrames.length && !idle,
  };
}

export function passes(samples) {
  assert.equal(samples.length, rounds);
  return samples.filter(s => s.pass).length > rounds / 2;
}
