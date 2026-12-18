import { fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it, vi } from "vitest"
import { aggregateTrace, bundledMaps, bundledTrace, exceptionGroupTrace, kotlinTrace, nodeTrace, polyglotException, polyglotText, pythonTrace, rubyTrace } from "../stories/fixtures/test-run"
import { StackTrace } from "./stack-trace"

function copySelection(container: HTMLElement, from: Node, to: Node = from) {
  const range = document.createRange()
  range.setStartBefore(from)
  range.setEndAfter(to)
  getSelection()!.removeAllRanges()
  getSelection()!.addRange(range)
  const setData = vi.fn()
  fireEvent.copy(container.firstElementChild!, { clipboardData: { setData } })
  return setData.mock.calls[0]?.[1] as string | undefined
}

it("shows the project's frames, folds library and runtime frames, and shades qualifiers", async () => {
  const user = userEvent.setup()
  const { container } = render(<StackTrace text={nodeTrace} appPrefixes={["/repo/src"]} />)
  expect(screen.getByText("TypeError")).toBeVisible()
  expect(screen.getByText("spawn")).toBeVisible()
  // Paths are one unbroken run: the folder is only shaded.
  expect(container.textContent).toContain("/repo/src/worker/pool.ts:31:12")
  const fold = screen.getByRole("button", { name: "▸ 2 library and runtime frames" })
  expect(fold).toHaveAttribute("aria-expanded", "false")
  expect(screen.queryByText("processTicksAndRejections")).toBeNull()
  await user.click(fold)
  expect(screen.getByText("processTicksAndRejections")).toBeVisible()
  expect(screen.getByText("Caused by")).toBeVisible()
  expect(screen.getByText("root cause")).toBeVisible()
})

it("copies the runtime's own lines for any selection, including folded frames", () => {
  const { container } = render(<StackTrace text={nodeTrace} appPrefixes={["/repo/src"]} />)
  // The whole trace copies exactly as printed, folded frames included.
  expect(copySelection(container, container.firstElementChild!)).toBe(nodeTrace)
  // A single location copies its whole frame line.
  const location = screen.getByText("pool.test.ts").parentElement!
  expect(copySelection(container, location)).toBe("    at startWorkers (/repo/src/worker/pool.test.ts:9:5)")
})

it("offers the whole original trace through Copy trace", () => {
  render(<StackTrace text={pythonTrace} />)
  expect(screen.getByRole("button", { name: "Copy trace" })).toBeInTheDocument()
})

it("reads Python chains outermost first, with source lines and the marked expression", () => {
  const { container } = render(<StackTrace text={pythonTrace} appPrefixes={["/repo"]} />)
  const headlines = container.querySelectorAll("[data-lines]")
  expect(headlines[0]!.textContent).toContain("app.errors.ResolveError: could not resolve 'util'")
  expect(screen.getByText("table[name.lower()]")).toBeVisible()
  expect(screen.getByText("KeyError")).toBeVisible()
})

it("shades JVM packages and says how many frames are shared with the trace above", () => {
  render(<StackTrace text={kotlinTrace} appPrefixes={["org.example"]} />)
  expect(screen.getByText("java.io.")).toBeVisible()
  expect(screen.getByText("12 frames shared with above")).toBeVisible()
  expect(screen.getByText("Suppressed")).toBeVisible()
})

it("labels each frame's language where a polyglot trace changes language", () => {
  const { rerender } = render(<StackTrace exception={polyglotException} appPrefixes={["src/", "app/"]} />)
  const labels = () => screen.getAllByRole("generic").filter(node => node.title && /Script|Python|Kotlin/.test(node.title)).map(node => node.textContent)
  expect(labels()).toEqual(["ts", "py", "kt"])
  rerender(<StackTrace text={polyglotText} appPrefixes={["src/", "app/"]} />)
  expect(labels()).toEqual(["ts", "py", "kt"])
  expect(screen.getByText("12:9-31")).toBeVisible()
})

it("keeps single-language traces free of language labels and shows unrecognised text as written", () => {
  const { rerender } = render(<StackTrace text={nodeTrace} />)
  expect(screen.queryByTitle("TypeScript")).toBeNull()
  rerender(<StackTrace text="Segmentation fault (core dumped)" />)
  expect(within(document.body).getByText("Segmentation fault (core dumped)")).toBeVisible()
})

it("reads Ruby with its method separators and block scopes", () => {
  render(<StackTrace text={rubyTrace} appPrefixes={["/repo"]} />)
  expect(screen.getByText("NoMethodError")).toBeVisible()
  expect(screen.getAllByText("block in")[0]).toBeVisible()
  expect(screen.getAllByText((_, node) => node?.textContent === "User#full_name").length).toBeGreaterThan(0)
  expect(screen.getByText("Caused by")).toBeVisible()
})

it("numbers the errors an exception group or AggregateError collects", () => {
  const { rerender } = render(<StackTrace text={exceptionGroupTrace} appPrefixes={["/repo"]} />)
  expect(screen.getByText("Grouped error 1")).toBeVisible()
  expect(screen.getByText("Grouped error 2")).toBeVisible()
  expect(screen.queryByText("root cause")).toBeNull()
  rerender(<StackTrace text={aggregateTrace} appPrefixes={["/repo/src"]} />)
  expect(screen.getByText("Grouped error 2")).toBeVisible()
  expect(screen.getByText("fetchTwo")).toBeVisible()
})

it("shows source-mapped frames at their original source, with the compiled position in the tooltip", () => {
  const { container } = render(<StackTrace text={bundledTrace} sourceMaps={bundledMaps} appPrefixes={["/repo/src"]} />)
  expect(container.textContent).toContain("/repo/src/report.ts:25:5")
  expect(container.textContent).toContain("/repo/src/report.ts:31:5")
  expect(screen.getAllByTitle(/Compiled at \/repo\/dist\/report\.js:2:7/)).toHaveLength(1)
  // A broken map is skipped and the trace is shown as printed.
  render(<StackTrace text={bundledTrace} sourceMaps={{ "/repo/dist/report.js": "{" }} />)
  expect(document.body.textContent).toContain("/repo/dist/report.js:2:7")
})

it("in a compact trace folds every frame behind their count and names a type by its leaf", async () => {
  const user = userEvent.setup()
  const { container, rerender } = render(<StackTrace text={kotlinTrace} density="compact" />)
  const type = container.querySelector<HTMLElement>("[title]")!
  expect(type.title).toContain(".")
  expect(type.title.endsWith(`.${type.textContent}`)).toBe(true)
  expect(type).toHaveAttribute("tabindex", "0")
  const fold = screen.getAllByRole("button", { name: /^▸ \d+ frames$/ })[0]!
  const rows = container.querySelectorAll("[data-lines]").length
  await user.click(fold)
  expect(container.querySelectorAll("[data-lines]").length).toBeGreaterThan(rows)
  await user.click(screen.getAllByRole("button", { name: "▾ Fewer frames" })[0]!)
  expect(container.querySelectorAll("[data-lines]")).toHaveLength(rows)
  // Folded or not, a copy of the whole trace is the runtime's own text.
  const whole = copySelection(container, container.firstElementChild!)
  const full = render(<StackTrace text={kotlinTrace} />)
  expect(whole).toBe(copySelection(full.container, full.container.firstElementChild!))
  full.unmount()
  rerender(<StackTrace text={kotlinTrace} density="compact" expanded />)
  expect(screen.queryByRole("button", { name: /^▸ \d+ frames$/ })).toBeNull()
})
