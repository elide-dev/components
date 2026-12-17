import { expect, test } from "bun:test"
import {
  canReplay, failureCues, flooredPercent, remainingMs, replayAt, replayDuration, runSummary, testFailures, testFiles, type TestCase,
} from "../src/test-report.ts"

const run: TestCase[] = [
  { id: "a", name: "parses", file: "src/grammar.test.ts", outcome: "passed", startMs: 0, durationMs: 10 },
  { id: "b", name: "recovers", file: "src/grammar.test.ts", outcome: "failed", startMs: 10, durationMs: 30, failure: { message: "x" } },
  { id: "c", name: "spawns", file: "src/pool.test.ts", outcome: "errored", startMs: 5, durationMs: 15, failure: { message: "y" } },
  { id: "d", name: "retries", file: "src/pool.test.ts", outcome: "skipped" },
]

test("summarises outcomes and excludes skipped tests from the pass rate", () => {
  const summary = runSummary(run)
  expect(summary).toMatchObject({ total: 4, done: 4, ran: 3 })
  expect(summary.counts).toMatchObject({ passed: 1, failed: 1, errored: 1, skipped: 1, pending: 0 })
  expect(summary.passRate).toBeCloseTo(1 / 3)
  expect(flooredPercent(0.8429)).toBe(0.842)
  expect(flooredPercent(0.99999)).toBe(0.999)
  expect(flooredPercent(1)).toBe(1)
})

test("groups files in collection order with their own counts and time", () => {
  const files = testFiles(run)
  expect(files.map(file => [file.file, file.counts.failed, file.counts.errored, file.durationMs])).toEqual([
    ["src/grammar.test.ts", 1, 0, 40], ["src/pool.test.ts", 0, 1, 15],
  ])
})

test("orders failures by when they happened", () => {
  expect(testFailures(run).map(test => test.id)).toEqual(["c", "b"])
  expect(failureCues(run)).toEqual([20, 40])
})

test("replays the run at any moment", () => {
  expect(canReplay(run)).toBe(true)
  expect(canReplay([{ id: "x", name: "x", file: "x", outcome: "passed" }])).toBe(false)
  expect(replayDuration(run)).toBe(40)
  const at = (t: number) => replayAt(run, t).map(test => test.outcome ?? (test.running ? "running" : "pending"))
  expect(at(0)).toEqual(["running", "pending", "pending", "pending"])
  expect(at(12)).toEqual(["passed", "running", "running", "pending"])
  expect(at(25)).toEqual(["passed", "running", "errored", "skipped"])
  expect(at(40)).toEqual(["passed", "failed", "errored", "skipped"])
})

test("estimates time left only once the pace means something", () => {
  expect(remainingMs({ total: 100, done: 5 }, 5000)).toBeNull()
  expect(remainingMs({ total: 100, done: 20 }, 1000)).toBeNull()
  expect(remainingMs({ total: 100, done: 20 }, 4000)).toBe(16000)
})
