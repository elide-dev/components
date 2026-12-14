import type { Meta, StoryObj } from "@storybook/react-vite";
import { Workflow } from "lucide-react";
import { expect, userEvent, within } from "storybook/test";
import { WorkflowDiagram } from "../components/workflow-diagram";
import { workflow, incomplete } from "./fixtures/operations";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";

const meta = {
  title: "Software Engineering/Operations/Workflow diagram", component: WorkflowDiagram, args: workflow,
  decorators: [Story => <Report icon={Workflow} title="Publication gate" subtitle="Build 813 · recorded dependencies and transfers"><Story /></Report>],
} satisfies Meta<typeof WorkflowDiagram>;
export default meta;
type Story = StoryObj<typeof meta>;

export const BlockingPath: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText("Blocking path"));
    await expect(canvas.getByText("Blocked by · Shard B")).toBeVisible();
    await expect(canvas.getByText("Same assertion failed on retry")).toBeVisible();
    releaseFocus();
  },
};

export const MissingTelemetry: Story = {
  args: incomplete,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const list = within(canvas.getByRole("list", { name: "Run steps" }));
    await userEvent.click(list.getByRole("button", { name: /Shard C/ }));
    await userEvent.click(canvas.getByText(/Dependency \(2\)/));
    await expect(canvas.getByText("Retry failed")).toBeVisible();
    releaseFocus();
  },
};
