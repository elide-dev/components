import { replayAt, replayDuration } from "@elide-dev/code-core/test-report"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useEffect, useState } from "react"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { TestReport, type TestReportProps } from "../components/test-report"
import { appPrefixes, finishedRun, passingRun, runningRun, untimedRun } from "./fixtures/test-run"

const tileFrame = "w-80 rounded-sm border border-border bg-card px-3 py-2.5"

/** Plays the fixture run from nothing, as a host would stream results, then stops in its final state. */
function LiveRun(props: TestReportProps) {
  const length = replayDuration(finishedRun)
  const lead = 600
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const start = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const at = now - start
      setElapsed(at)
      if (at < length + lead) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [length])
  const at = Math.max(0, elapsed - lead)
  const state = elapsed < lead ? "waiting" : at >= length ? "finished" : "running"
  return <TestReport {...props} state={state} tests={state === "waiting" ? [] : state === "finished" ? finishedRun : replayAt(finishedRun, at)}
    elapsedMs={Math.min(elapsed, length + lead)} />
}

const meta = {
  title: "Software Engineering/Testing/Test report",
  component: TestReport,
  parameters: { layout: "padded" },
  decorators: [Story => <div className="mx-auto max-w-3xl"><Story /></div>],
  args: {
    title: "Unit tests",
    project: "elide-compiler",
    environment: ["bun 1.4.4", "linux x64"],
    appPrefixes,
    state: "finished",
    tests: finishedRun,
    elapsedMs: 406,
    startedAt: "2026-12-16T14:02:00Z",
  },
} satisfies Meta<typeof TestReport>

export default meta
type Story = StoryObj<typeof meta>

/** The final report: failures first, with diffs and traces; passing files collapse to one line. */
export const Finished: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText("84.2%")).toBeVisible()
    await expect(canvas.getByRole("heading", { name: /Failures/ })).toHaveTextContent("3")
    await expect(canvas.queryByText("emits ES2022")).toBeNull()
  },
}

/** Part-way through: every file is listed from the start, rows fill in place and failures surface as they happen. */
export const Running: Story = {
  args: { state: "running", tests: runningRun, elapsedMs: 4000 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "10")
    await expect(canvas.getAllByRole("img", { name: "running" })).toHaveLength(1)
  },
}

/** The zero state before any test has been collected. */
export const Waiting: Story = {
  args: { state: "waiting", tests: [], elapsedMs: 300 },
}

/** A run that was cancelled or crashed says where it stopped, in red. */
export const Stopped: Story = {
  args: { state: "stopped", tests: runningRun, elapsedMs: 2600 },
}

export const AllPassed: Story = {
  args: {
    tests: passingRun,
  },
}

/** A host streaming results: from nothing to the final state at the run's own pace. */
export const Live: Story = {
  render: args => <LiveRun {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => expect(canvas.getByText("84.2%")).toBeVisible(), { timeout: 8000 })
  },
}

/** A finished run with start times replays at its own pace; Esc returns to the report. */
export const Replay: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole("button", { name: /Replay/ }))
    const player = canvas.getByRole("group", { name: "Replay" })
    await userEvent.click(within(player).getByRole("button", { name: "Pause" }))
    // Playback may already have passed the first failure before the pause lands; Next adds exactly one.
    await waitFor(() => expect(within(player).getByRole("button", { name: "Play" })).toBeInTheDocument())
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const count = () => Number(canvas.queryByRole("heading", { name: /Failures/ })?.textContent?.match(/\d+/)?.[0] ?? 0)
    const before = count()
    await userEvent.click(within(player).getByRole("button", { name: "Next failure" }))
    await waitFor(() => expect(count()).toBe(before + 1))
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(canvas.getByRole("button", { name: /Replay/ })).toHaveFocus())
  },
}

/** Tools that report no start times get no Replay button. */
export const WithoutReplay: Story = {
  args: { tests: untimedRun },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("button", { name: /Replay/ })).toBeNull()
  },
}

export const RedGreenColorVision: Story = {
  render: args => <div data-eld-color-vision="deuteranopia"><TestReport {...args} /></div>,
}

/** The dashboard tile: verdict, bar and the newest failure, nothing else. */
export const Tile: Story = {
  args: { layout: "tile" },
  render: args => <div className={tileFrame}><TestReport {...args} /></div>,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText("84.2%")).toBeVisible()
    await expect(canvas.getByText("starts the configured number of workers")).toBeVisible()
    await expect(canvas.queryByRole("heading", { name: /Files/ })).toBeNull()
  },
}

/** Several suites side by side, one running. */
export const Dashboard: Story = {
  render: args => (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-3">
      <div className={tileFrame}><TestReport {...args} layout="tile" /></div>
      <div className={tileFrame}><TestReport {...args} layout="tile" title="Integration" project="elide-cli" state="running" tests={runningRun} elapsedMs={4000} /></div>
      <div className={tileFrame}><TestReport {...args} layout="tile" title="Conformance" project="test262" tests={passingRun} /></div>
    </div>
  ),
}

/** Under a host's own heading: marks for a finished group's result, a time only on the slow groups, folded frames. */
export const Compact: Story = {
  args: { title: "", project: "", environment: [], density: "compact", groupTimes: "slow" },
}
