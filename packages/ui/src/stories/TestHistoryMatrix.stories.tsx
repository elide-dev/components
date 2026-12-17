import type { Meta, StoryObj } from "@storybook/react-vite";
import { History } from "lucide-react";
import { expect, userEvent, within } from "storybook/test";
import { TestHistoryMatrix } from "../components/test-history-matrix";
import { Disclosure } from "../lib/disclosure";
import { history } from "./fixtures/engineering";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";

const meta = {
  title: "Software Engineering/Testing/Test history matrix", component: TestHistoryMatrix, args: history,
  decorators: [Story => <Report icon={History} title="Suite history" subtitle="JavaScript imports · Linux x64"><Story /></Report>],
} satisfies Meta<typeof TestHistoryMatrix>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Retries: Story = {
  render: args => <><TestHistoryMatrix {...args} />
    <Disclosure summary="Attempt logs" className="mt-2">
      <p id="strict-811-1">Timed out after 45 ms</p><p id="strict-811-2">Import succeeded</p>
    </Disclosure></>,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const cell = canvas.getByRole("button", { name: /strict · #811/ });
    await userEvent.click(cell);
    await userEvent.click(canvas.getByRole("button", { name: "Duration" }));
    await expect(cell).toHaveAttribute("aria-pressed", "true");
    const inspect = canvas.getByRole("button", { name: "Inspect attempts" });
    await userEvent.click(inspect);
    await userEvent.click(canvas.getByRole("button", { name: /Retry Passed/ }));
    await expect(canvas.getByRole("link", { name: "Retry log" })).toHaveAttribute("href", "#strict-811-2");
    await userEvent.click(canvas.getByRole("button", { name: "Back to history" }));
    await expect(inspect).toHaveFocus();
    await userEvent.click(canvas.getByRole("button", { name: "Outcome" }));
    releaseFocus();
  },
};

function largeSuite() {
  return Array.from({ length: 10000 }, (_, i) => {
    const id = "case-" + i;
    const label = "module-" + i + ".js";
    return {
      id, label,
      observations: history.runs.map(run => ({
        runId: run.id, runLabel: run.label, durationMs: (i + Number(run.id)) % 51,
        result: { id: id + "-" + run.id, label, outcome: "passed" as const },
        original: { id: "1", label: "First run" },
      })),
    };
  });
}

export const LargeSuite: Story = {
  loaders: [async () => ({ rows: largeSuite() })],
  render: (args, { loaded }) => <TestHistoryMatrix {...args} cases={[...args.cases, ...loaded["rows"]]} />,
};
