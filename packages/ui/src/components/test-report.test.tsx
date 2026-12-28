import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it } from "vitest"
import { appPrefixes, finishedRun, passingRun, runningRun } from "../stories/fixtures/test-run"
import { caseSegments } from "../lib/case-segments"
import { TestReport, type TestCase } from "./test-report"

const base = { title: "Unit tests", project: "elide-compiler", environment: ["bun 1.4.4", "linux x64"], appPrefixes }

it("starts empty and waits for tests", () => {
  render(<TestReport {...base} state="waiting" tests={[]} elapsedMs={300} />)
  expect(screen.getByText("Waiting for tests")).toBeVisible()
  expect(screen.queryByRole("heading", { name: /Cases/ })).toBeNull()
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0")
})

it("grows while running without moving rows, and surfaces failures as they happen", () => {
  render(<TestReport {...base} state="running" tests={runningRun} elapsedMs={4000} />)
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "10")
  expect(screen.getByText("10 of 21")).toBeVisible()
  expect(screen.getByText("10 of 21").parentElement).toHaveTextContent("10 of 21, 1 errored, 2 failed")
  expect(screen.getByText("about 5 s left")).toBeVisible()
  expect(screen.getByRole("heading", { name: /Failures/ })).toHaveTextContent("Failures3")
  expect(screen.getAllByRole("img", { name: "running" })).toHaveLength(1)
  expect(screen.getAllByRole("img", { name: "not run yet" })).toHaveLength(10)
  // Every file is listed from the start, in collection order.
  const files = screen.getByRole("heading", { name: /Cases/ }).parentElement!
  expect(within(files).getAllByRole("button", { expanded: true }).map(node => node.querySelector("bdi")!.textContent)).toEqual([
    "src/parser/grammar.test.ts", "src/resolve/imports.test.ts", "src/worker/pool.test.ts", "src/emit/js.test.ts", "src/cli/flags.test.ts",
  ])
  expect(screen.queryByRole("button", { name: /Replay/ })).toBeNull()
})

it("settles into the final report: failures, a floored pass rate and collapsed passing files", () => {
  render(<TestReport {...base} state="finished" tests={finishedRun} elapsedMs={406} startedAt="2026-12-16T14:02:00Z" />)
  const verdict = screen.getByText("2 failed").parentElement!
  expect(verdict).toHaveTextContent("1 errored, 2 failed, 2 skipped of 21")
  // 16 of 19 that ran is 84.21%: floored, never rounded up.
  expect(screen.getByText("84.2%")).toHaveAttribute("title", "16 of 19 run, skipped excluded · 2 skipped")
  expect(screen.queryByText("emits ES2022")).toBeNull()
  expect(screen.getByText("6 passed")).toBeVisible()
  // Only the differing words of a diff are marked.
  expect(screen.getByText("true").tagName).toBe("MARK")
  expect(screen.getByText("false").tagName).toBe("MARK")
  expect(screen.getByText("Caused by")).toBeVisible()
})

it("replays a finished run at its own pace and returns to the report", async () => {
  const user = userEvent.setup()
  render(<TestReport {...base} state="finished" tests={finishedRun} elapsedMs={406} />)
  await user.click(screen.getByRole("button", { name: /Replay/ }))
  const player = screen.getByRole("group", { name: "Replay" })
  await user.click(within(player).getByRole("button", { name: "Pause" }))
  await user.click(within(player).getByRole("button", { name: "Next failure" }))
  expect(screen.getByRole("heading", { name: /Failures/ })).toHaveTextContent("Failures1")
  await act(async () => { await user.keyboard("{Escape}") })
  expect(screen.queryByRole("group", { name: "Replay" })).toBeNull()
  expect(screen.getByRole("heading", { name: /Failures/ })).toHaveTextContent("Failures3")
})

it("says where a stopped run stopped and when everything passed", () => {
  const { rerender } = render(<TestReport {...base} state="stopped" tests={runningRun} elapsedMs={2600} />)
  expect(screen.getByText("stopped after 10 of 21")).toBeVisible()
  rerender(<TestReport {...base} state="finished" tests={passingRun} elapsedMs={406} />)
  expect(screen.getByText("All 19 passed")).toBeVisible()
  expect(screen.getByText("100%")).toBeVisible()
})

it("draws a tile with only the verdict, the bar and the newest failure", () => {
  render(<TestReport {...base} layout="tile" state="finished" tests={finishedRun} elapsedMs={406} />)
  expect(screen.getByText("84.2%")).toBeVisible()
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "21")
  // Failures end in the order they happened: the worker pool error ended last.
  expect(screen.getByText("starts the configured number of workers")).toBeVisible()
  expect(screen.queryByText("recovers from a missing brace")).toBeNull()
  expect(screen.queryByRole("heading")).toHaveTextContent("Unit tests")
  expect(screen.queryByRole("button", { name: /Replay/ })).toBeNull()
})

it("boxes a large run in an overview grid and opens a failing group to its failures first", async () => {
  const user = userEvent.setup()
  const tests: TestCase[] = Array.from({ length: 70 }, (_, index) => ({
    id: `t${index}`, name: `case ${index}`, file: index < 35 ? "src/a.test.ts" : "src/b.test.ts",
    outcome: index === 40 ? "failed" : "passed", durationMs: 1,
  }))
  render(<TestReport title="Tests" state="finished" tests={tests} />)
  expect(screen.getByRole("toolbar", { name: "Every test" }).querySelectorAll("[data-id]")).toHaveLength(70)
  const [a, b] = screen.getAllByRole("button", { expanded: false }).filter(node => node.hasAttribute("data-group-head"))
  await user.click(b!)
  const group = within(b!.parentElement!)
  expect(group.getAllByText(/^case \d+$/).map(node => node.textContent)).toEqual(["case 40"])
  await user.click(group.getByRole("button", { name: "Show 34 more" }))
  expect(group.getAllByText(/^case \d+$/)).toHaveLength(35)
  expect(group.getAllByText(/^case \d+$/)[0]).toHaveTextContent("case 40")
  // A box's header opens its whole group.
  await user.click(within(screen.getByRole("toolbar", { name: "Every test" })).getByRole("button", { name: "b.test.ts" }))
  expect(b).toHaveAttribute("aria-expanded", "true")
  expect(b).toHaveFocus()
  expect(a).toHaveAttribute("aria-expanded", "false")
})

it("lands an addressed case on its failure with its group open, and links a tile's newest failure", async () => {
  const tests: TestCase[] = [
    { id: "a1", file: "src/a.test.ts", name: "adds", outcome: "passed", durationMs: 1 },
    { id: "a2", file: "src/a.test.ts", name: "subtracts", outcome: "failed", durationMs: 2, failure: { message: "expected 1 to be 2" } },
    { id: "b1", file: "src/b.test.ts", name: "multiplies", outcome: "passed", durationMs: 1 },
  ];
  const { container, rerender } = render(<TestReport title="" state="finished" tests={tests} selectedId="b1" />);
  const row = container.querySelector<HTMLElement>('[data-case="b1"]');
  expect(row).not.toBeNull();
  expect(row).toHaveFocus();
  expect(row).toHaveAttribute("aria-current", "true");
  rerender(<TestReport title="" state="finished" tests={tests} selectedId="a2" />);
  expect(container.querySelector('[data-failure="a2"]')).toHaveFocus();
  rerender(<TestReport title="" state="finished" tests={tests} layout="tile" href={id => `tests/#case=${id}`} />);
  expect(screen.getByRole("link", { name: "subtracts" })).toHaveAttribute("href", "tests/#case=a2");
});

const caseRun = (files: Record<string, readonly NonNullable<TestCase["outcome"]>[]>): TestCase[] =>
  Object.entries(files).flatMap(([file, outcomes]) => outcomes.map((outcome, i) => ({ id: `${file}#${i}`, name: `t${i}`, file, outcome })))

it("draws one segment per case, worst first, as wide as its tests", async () => {
  const tests = caseRun({
    "b.test.ts": ["passed", "passed", "passed"], "a.test.ts": ["passed", "failed"],
    "c.test.ts": ["skipped"], "d.test.ts": ["errored", "passed", "passed", "passed"],
  })
  expect(caseSegments(tests).map(s => [s.group, s.state, s.tests])).toEqual([
    ["d.test.ts", "errored", 4], ["a.test.ts", "failed", 2], ["c.test.ts", "skipped", 1], ["b.test.ts", "passed", 3],
  ])
  render(<TestReport title="Tests" state="finished" tests={tests} bar="cases" groupHref={group => `#tests/group=${group}`} />)
  const bar = screen.getByRole("group", { name: "Tests by case" })
  expect(bar).toHaveAccessibleDescription("2 of 4 cases have failures; 10 of 10, 1 errored, 1 failed")
  const links = within(bar).getAllByRole("link")
  expect(links.map(link => link.getAttribute("href"))).toEqual(["#tests/group=d.test.ts", "#tests/group=a.test.ts", "#tests/group=c.test.ts", "#tests/group=b.test.ts"])
  expect(links[1]).toHaveAccessibleName("a.test.ts: failed assertion, 2 tests")
  expect(links.filter(link => link.tabIndex === 0)).toHaveLength(1)
  links[0]!.focus()
  await userEvent.keyboard("{ArrowRight}")
  expect(links[1]).toHaveFocus()
  await userEvent.keyboard("{End}")
  expect(links[3]).toHaveFocus()
  expect(links[3]!.tabIndex).toBe(0)
})

it("merges neighbouring cases of one colour past 150 cases", () => {
  const files = Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`f${String(i).padStart(3, "0")}.ts`, [i < 3 ? "failed" : "passed"] as NonNullable<TestCase["outcome"]>[]]))
  const segments = caseSegments(caseRun(files))
  expect(segments.map(s => [s.state, s.cases])).toEqual([["failed", 3], ["passed", 197]])
})

it("colours the pass rate by the tests' verdict", () => {
  const { rerender } = render(<TestReport title="Tests" state="finished" tests={caseRun({ "a.ts": ["passed", "passed"] })} />)
  const all = screen.getByText("100%").className
  rerender(<TestReport title="Tests" state="finished" tests={caseRun({ "a.ts": ["passed", "failed"] })} />)
  const failed = screen.getByText("50.0%").className
  rerender(<TestReport title="Tests" state="finished" tests={caseRun({ "a.ts": ["passed", "errored", "failed"] })} />)
  const errored = screen.getByText("33.3%").className
  expect(new Set([all, failed, errored]).size).toBe(3)
})

it("in compact density marks a finished group, keys it to a card and times only the slow ones", () => {
  const { container } = render(<TestReport {...base} title="" project="" environment={[]} density="compact" groupTimes="slow" latest={false}
    state="finished" tests={finishedRun} elapsedMs={9000} />)
  const heads = [...container.querySelectorAll<HTMLElement>('button[data-eld-card^="test-group:"]')]
  expect(heads.length).toBeGreaterThan(1)
  expect(screen.queryByText(/^\d+ passed$/)).toBeNull()
  // The pass rate says what it leaves out, and a keyboard reaches it.
  const rate = screen.getByText("84.2%")
  expect(rate).toHaveAttribute("tabindex", "0")
  expect(rate.title).toContain("2 skipped")
  expect(screen.getAllByRole("button", { name: /^▸ \d+ frames$/ }).length).toBeGreaterThan(0)
})

it("shortens a large verdict and announces the exact count once", () => {
  const tests = Array.from({ length: 1201 }, (_, i) => ({
    id: String(i), name: "test " + i, file: "a.ts", outcome: "passed" as const,
  }))
  render(<TestReport {...base} state="finished" layout="tile" tests={tests} />)
  expect(screen.getByText("1.2k")).toBeVisible()
  expect(screen.getByRole("status")).toHaveTextContent(/^All 1,201 passed$/)
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1201")
})
