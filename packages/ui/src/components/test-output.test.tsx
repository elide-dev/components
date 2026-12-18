import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it } from "vitest"
import { TestDetail } from "./test-detail"
import { TestOutput, type TestOutputChunk } from "./test-output"

const output: TestOutputChunk[] = [
  { stream: "stdout", text: "starting ledger\n\u001b[32mready\u001b[0m\n" },
  { stream: "log", text: "posted 3 entries", level: "INFO", logger: "acme.ledger" },
  { stream: "stderr", text: "Error: balance mismatch\n    at post (src/ledger.ts:41:9)\n" },
]

it("numbers every line, marks its stream and draws ANSI colour as text", () => {
  const { container } = render(<TestOutput output={output} />)
  const rows = container.querySelectorAll("li[data-stream]")
  expect([...rows].map(row => row.getAttribute("data-stream"))).toEqual(["stdout", "stdout", "log", "stderr", "stderr"])
  expect(screen.getByText("ready")).toBeVisible()
  expect(container.textContent).not.toContain("\u001b")
  expect(screen.getByText("acme.ledger")).toBeVisible()
})

it("filters by stream and counts search matches", async () => {
  const user = userEvent.setup()
  const { container } = render(<TestOutput output={output} />)
  await user.click(screen.getByRole("button", { name: "stderr" }))
  expect(container.querySelectorAll("li[data-stream]")).toHaveLength(2)
  await user.click(screen.getByRole("button", { name: "All" }))
  await user.type(screen.getByRole("searchbox"), "ledger")
  expect(await screen.findByRole("status")).toHaveTextContent("2")
  expect(container.querySelectorAll("mark")).toHaveLength(2)
})

it("says when there is no output", () => {
  render(<TestOutput output={[]} />)
  expect(screen.getByText("No output")).toBeVisible()
})

it("marks lines an embedded copy left out and links the complete log", () => {
  const { container } = render(<TestOutput href="output/t1.log"
    output={[{ stream: "stdout", text: "first\n" }, { stream: "stdout", text: "", omitted: 120 }, { stream: "stdout", text: "last\n" }]} />)
  expect(container.querySelector("[data-omitted='120']")).toHaveTextContent("120")
  expect(screen.getAllByRole("link", { name: "Open full log" })[0]).toHaveAttribute("href", "output/t1.log")
  // The line after the gap keeps its number in the complete log.
  expect([...container.querySelectorAll("li[data-stream]")].at(-1)).toHaveTextContent("122")
})

it("shows a tail with a link to the rest", () => {
  const many = Array.from({ length: 30 }, (_, i) => `line ${i + 1}`).join("\n") + "\n"
  const { container } = render(<TestOutput output={[{ stream: "stdout", text: many }]} tail={10} moreHref="#test=t1" />)
  expect(container.querySelectorAll("li[data-stream]")).toHaveLength(10)
  expect(screen.getByText("line 30")).toBeVisible()
  expect(screen.getByRole("link", { name: "Open full output" })).toHaveAttribute("href", "#test=t1")
})

it("draws a failing test's result, output and only the sections a host gives", () => {
  render(<TestDetail runner="vitest 3.2.4" backHref="#cases"
    test={{ id: "t1", name: "posts entries", suite: ["Ledger"], file: "src/ledger.test.ts", outcome: "failed", durationMs: 12,
      failure: { message: "balance mismatch", expected: "10", actual: "9" }, output }} />)
  expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Ledger › posts entries")
  expect(screen.getByRole("heading", { name: "Result" })).toBeVisible()
  expect(screen.getByText("balance mismatch")).toBeVisible()
  expect(screen.getByRole("heading", { name: "Output" })).toBeVisible()
  expect(screen.queryByRole("heading", { name: "Trace" })).toBeNull()
  expect(screen.getByText("vitest 3.2.4")).toBeVisible()
  expect(screen.getByRole("link", { name: "← Back to cases" })).toHaveAttribute("href", "#cases")
})
