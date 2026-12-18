import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, within } from "storybook/test"
import { StackTrace } from "../components/stack-trace"
import { aggregateTrace, bundledMaps, bundledTrace, exceptionGroupTrace, kotlinTrace, nodeTrace, polyglotException, polyglotText, pythonTrace, rubyTrace } from "./fixtures/test-run"

const meta = {
  title: "Software Engineering/Testing/Stack trace",
  component: StackTrace,
  parameters: { layout: "padded" },
  decorators: [Story => <div className="mx-auto max-w-3xl"><Story /></div>],
  args: { appPrefixes: ["/repo/src"] },
} satisfies Meta<typeof StackTrace>

export default meta
type Story = StoryObj<typeof meta>

/** Node with a cause: the project's frames stay, library and runtime frames fold, and any selection copies the original lines. */
export const JavaScript: Story = {
  args: { text: nodeTrace },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const fold = canvas.getByRole("button", { name: /library and runtime frames/ })
    await userEvent.click(fold)
    await expect(fold).toHaveAttribute("aria-expanded", "true")
    await expect(canvas.getByText("processTicksAndRejections")).toBeVisible()
  },
}

/** Python chains read outermost first, with the source line and the marked expression. */
export const Python: Story = {
  args: { text: pythonTrace, appPrefixes: ["/repo"] },
}

/** JVM packages are shaded so the class name leads; frames shared with the trace above are counted. */
export const Kotlin: Story = {
  args: { text: kotlinTrace, appPrefixes: ["org.example"] },
}

/** Elide's structured exception: each frame says its language where the language changes. */
export const Polyglot: Story = {
  args: { exception: polyglotException, appPrefixes: ["src/", "app/"] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTitle("Python")).toHaveTextContent("py")
  },
}

/** The same trace in Elide's printed tree form. */
export const PolyglotText: Story = {
  args: { text: polyglotText, appPrefixes: ["src/", "app/"] },
}

/** Ruby: `#` marks instance methods, blocks say which method they run in, and gems fold away. */
export const Ruby: Story = {
  args: { text: rubyTrace, appPrefixes: ["/repo"] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText("NoMethodError")).toBeVisible()
    await expect(canvas.getByText("block in")).toBeVisible()
  },
}

/** A Python exception group lists each error it collects, numbered as Python prints them. */
export const ExceptionGroup: Story = {
  args: { text: exceptionGroupTrace, appPrefixes: ["/repo"] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText("Grouped error 1")).toBeVisible()
    await expect(canvas.getByText("Grouped error 2")).toBeVisible()
  },
}

/** A JavaScript AggregateError, with the errors it collected. */
export const AggregateError: Story = {
  args: { text: aggregateTrace, appPrefixes: ["/repo/src"] },
}

/** With a source map, bundled frames show and copy their TypeScript source; the compiled position is in the tooltip. */
export const SourceMapped: Story = {
  args: { text: bundledTrace, sourceMaps: bundledMaps, appPrefixes: ["/repo/src"] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByText("report.ts")).toHaveLength(2)
  },
}

/** Output that is not a recognised trace is shown exactly as written. */
export const Unrecognised: Story = {
  args: { text: "Segmentation fault (core dumped)\nexit code 139" },
}

/** In a list of failures: the type by its own name and the frames behind their count. */
export const Compact: Story = {
  args: { text: kotlinTrace, appPrefixes: ["org.example"], density: "compact" },
}
