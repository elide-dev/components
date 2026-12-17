import type { Meta, StoryObj } from "@storybook/react-vite";
import { Send } from "../lib/icons";
import { expect, userEvent, within } from "storybook/test";
import { EvidenceHandoff } from "../components/evidence-handoff";
import { handoff } from "./fixtures/investigation";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";
import { useState } from "react";
import type { EvidenceHandoffProps, HandoffRequest } from "../components/evidence-handoff";

const meta = {
  title: "Software Engineering/Testing/Evidence handoff", component: EvidenceHandoff, args: handoff,
  decorators: [Story => <Report icon={Send} title="Review handoff" subtitle="Test262 · illustrative proposal and reruns"><Story /></Report>],
} satisfies Meta<typeof EvidenceHandoff>;
export default meta;
type Story = StoryObj<typeof meta>;

function Exchange(args: EvidenceHandoffProps) {
  const [received, setReceived] = useState<HandoffRequest>();
  return received ? <div dir="rtl"><EvidenceHandoff {...args} request={received} /></div> :
    <EvidenceHandoff {...args} observations={[]} onApprove={json => setReceived(JSON.parse(json))} />;
}

export const Preview: Story = {
  args: { observations: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText("Preview JSON"));
    await expect(canvas.getByRole("checkbox")).not.toBeChecked();
    releaseFocus();
  },
};

export const Return: Story = {
  render: args => <Exchange {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText("Open approved copy"));
    await expect(canvas.getByText("Verified")).toBeVisible();
    await expect(canvas.queryByRole("checkbox")).toBeNull();
    releaseFocus();
  },
};

export const Expired: Story = { args: { unavailable: "expired" } };
