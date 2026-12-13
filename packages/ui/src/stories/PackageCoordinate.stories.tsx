import type { Meta, StoryObj } from "@storybook/react-vite";
import { Package } from "lucide-react";
import { expect, userEvent, within } from "storybook/test";
import { PackageCoordinate } from "../components/package-coordinate";
import { gson, scoped } from "./fixtures/engineering";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";

const meta = {
  title: "Software Engineering/Dependencies/Package coordinate", component: PackageCoordinate, args: gson,
  decorators: [Story => <Report icon={Package} title="Dependency" subtitle="Package identity and provenance"><Story /></Report>],
} satisfies Meta<typeof PackageCoordinate>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Maven: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText(gson.coordinate));
    await expect(canvas.getByRole("link", { name: "Manifest" })).toBeVisible();
    releaseFocus();
  },
};
export const ScopedNpm: Story = {
  args: scoped,
  render: args => (
    <div dir="rtl">
      <PackageCoordinate {...args} />
      <div dir="ltr" className="mt-4 grid gap-2 border-t border-border pt-3 text-xs wrap-anywhere">
        <p id="lock" className="target:bg-info-soft">Lock entry · {args.resolved}</p>
        <p id="sbom" className="target:bg-info-soft">SBOM · {args.coordinate}</p>
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByText(scoped.coordinate));
    releaseFocus();
  },
};
