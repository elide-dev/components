import { useEffect, useRef, useState } from "react";
import { FlaskConical } from "lucide-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { CodeBlock } from "../components/code-block";
import { TestGrid, type TestGridProps, type TestResult } from "../components/test-grid";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";

const cases: TestResult[] = [
  { id: "relative", label: "resolves relative imports", outcome: "passed", detail: "14 ms" },
  { id: "local", label: "prefers local modules", outcome: "failed", detail: "28 ms" },
  { id: "comments", label: "ignores comments", outcome: "passed", detail: "6 ms" },
  { id: "cached", label: "reuses cached results", outcome: "passed", detail: "9 ms" },
];

function TestRun(props: TestGridProps) {
  const [inspecting, setInspecting] = useState(false);
  const origin = useRef<HTMLElement | null>(null);
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (inspecting) back.current?.focus();
    else origin.current?.focus();
  }, [inspecting]);

  return (
    <Report icon={FlaskConical} title="Test results" subtitle="Compiler · resolve.test.ts">
      <div hidden={inspecting}>
        <TestGrid {...props} onSelect={id => {
          if (id === "local") {
            origin.current = document.activeElement as HTMLElement;
            setInspecting(true);
          }
        }} />
      </div>
      {inspecting && (
        <>
          <button type="button" ref={back} className="justify-self-start text-sm underline"
            onClick={() => setInspecting(false)}>Back to results</button>
          <strong>Failed · prefers local modules</strong>
          <pre className="rounded-md bg-muted p-3 text-xs whitespace-pre-wrap">{'Expected "./math.ts"\nReceived "./math.js"'}</pre>
          <CodeBlock filename="resolve.test.ts" lang="ts" startLine={30} highlight="31" lineLinks="compiler-"
            code={'const path = resolve("./math");\nexpect(path).toBe("./math.ts");'} />
        </>
      )}
    </Report>
  );
}

const meta = {
  title: "Software Engineering/Testing/Test run",
  component: TestGrid,
  args: { label: "Compiler results", results: cases },
} satisfies Meta<typeof TestGrid>;
export default meta;
type Story = StoryObj<typeof meta>;

export const MixedResults: Story = {
  render: args => <TestRun {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Failed 1" }));
    await expect(canvas.getAllByRole("listitem")).toHaveLength(1);
    const cell = within(canvas.getByRole("toolbar")).getByRole("button");
    cell.focus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByText(/Expected/)).toBeVisible();
    await expect(canvasElement.querySelector("#compiler-L31")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Back to results" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(cell).toHaveFocus();
    await expect(canvas.getAllByRole("listitem")).toHaveLength(1);
    await userEvent.click(canvas.getByRole("button", { name: "All 4" }));
    await expect(canvas.getAllByRole("listitem")).toHaveLength(4);
    releaseFocus();
  },
};

export const AllOutcomes: Story = {
  args: { results: [
    ...cases,
    { id: "network", label: "fetches remote metadata", outcome: "errored" },
    { id: "offline", label: "retries offline", outcome: "skipped" },
    { id: "timeout", label: "times out", outcome: "unreported" },
  ] },
};

export const DenseRun: Story = {
  args: {
    label: "Synthetic suite",
    results: Array.from({ length: 10000 }, (_, i) => ({
      id: String(i), label: `Case ${i + 1}`, outcome: i === 9876 ? "failed" : "passed",
    })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Failed 1" }));
    await expect(canvas.getByText("Case 9877")).toBeVisible();
    await expect(canvas.getAllByRole("listitem")).toHaveLength(1);
    await userEvent.click(canvas.getByRole("button", { name: "All 10,000" }));
    await expect(canvas.getAllByRole("listitem")).toHaveLength(64);
    releaseFocus();
  },
};
