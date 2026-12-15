import assert from "node:assert/strict";
import { test } from "node:test";
import { jitMetrics, motionMetrics, passes, renderMetrics, rounds } from "./gate-metrics.mjs";

const event = (name, ts, tid = 1) => ({ name, ts, pid: 1, tid });
const marks = (name, start, end) => [event("eld:" + name + ":start", start), event("eld:" + name + ":end", end)];

test("JIT requires optimization and a working control, and fails on one warmed bailout", () => {
  const deopt = ts => event("V8.DeoptimizeCode", ts);
  const events = [
    ...marks("warmup", 0, 5), event("V8.MaglevConcurrentFinalize", 1), deopt(2),
    ...Array.from({ length: rounds }, (_, i) => marks("jit" + i, 10 * i + 10, 10 * i + 15)).flat(),
    { ...deopt(11), pid: 2 }, { ...deopt(12), tid: 2 },
    ...marks("control", 100, 110), deopt(101),
  ];
  assert.ok(jitMetrics(events).pass);
  assert.equal(jitMetrics(events).warmup, 1);
  assert.equal(jitMetrics([...events, deopt(71)]).pass, false);
  assert.throws(() => jitMetrics(events.slice(0, -1)), /control/);
  assert.throws(() => jitMetrics(events.filter(e => e.ts !== 1)), /optimize/);
  assert.throws(() => jitMetrics(events.filter(e => e.ts !== 25)));
});

test("p95 render phase accepts 8 ms, rejects a regression and fails closed on missing slices", () => {
  const render = duration => [
    ...marks("render", 0, 500000),
    ...Array.from({ length: 20 }, (_, i) => [
      { ...event("AnimationFrame::Render", i * 20000 + 1), ph: "b" },
      { ...event("AnimationFrame::Render", i * 20000 + 1 + (i === 0 ? 12000 : duration)), ph: "e" },
    ]).flat(),
  ];
  assert.ok(renderMetrics(render(8000), "render", 20).pass);
  assert.equal(renderMetrics(render(8001), "render", 20).pass, false);
  assert.throws(() => renderMetrics(render(100).slice(0, -1), "render", 20), /incomplete/);
});

test("separate compositor, draw, callback, long frame and idle budgets", () => {
  const frame = (name, frameSeqId) => ({ ...event(name, frameSeqId, 2), args: { frameSeqId } });
  const drop = id => frame("DroppedFrame", id);
  const events = [
    ...marks("chart", 0, 250), ...marks("idle", 260, 300),
    ...Array.from({ length: 200 }, (_, i) => [frame("BeginFrame", i + 1), frame("DrawFrame", i + 1)]).flat(),
    { ...drop(4), pid: 2 }, drop(251),
  ];
  const gaps = Array(200).fill(16.7);
  const run = (extra, times = gaps, long = []) => motionMetrics([...events, ...extra], "chart", times, long, 200);
  assert.ok(run([drop(5), drop(5), drop(8)]).pass);
  assert.equal(run([drop(5), drop(6)]).pass, false);
  assert.equal(run([drop(5), drop(7), drop(9)]).pass, false);
  assert.equal(run([], gaps.with(0, 50)).pass, false);
  assert.equal(run([], gaps.map(() => 33.3)).pass, false);
  assert.equal(run([], gaps.map(() => 20)).pass, false);
  assert.equal(run([], gaps, [51]).pass, false);
  assert.equal(run([event("FireAnimationFrame", 270)]).pass, false);
  const half = events.filter(e => e.name !== "DrawFrame" || e.ts % 2 === 0);
  assert.equal(motionMetrics(half, "chart", gaps, [], 200).pass, false);
  assert.throws(() => motionMetrics(marks("chart", 0, 2), "chart", gaps, [], 200), /incomplete/);
});

test("require a majority of seven complete timing rounds per scenario", () => {
  const samples = Array.from({ length: 7 }, (_, i) => ({ pass: i < 4 }));
  assert.ok(passes(samples));
  assert.equal(passes(samples.with(0, { pass: false })), false);
  assert.throws(() => passes(samples.slice(1)));
});
