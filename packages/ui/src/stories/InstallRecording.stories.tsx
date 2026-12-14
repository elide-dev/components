import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, userEvent, within } from "storybook/test";
import { Activity } from "lucide-react";
import { coldInstall, warmInstall } from "@elide-dev/code-core/fixtures/installs";
import { InstallRecording } from "./software-engineering/InstallRecording";
import { Report } from "./software-engineering/Report";

const meta = {
  title: "Software Engineering/Operations/Install recording",
  render: ({ cache }) => <Report icon={Activity} title="Install recording"
    subtitle={`Elide 1.6.3 · ${cache} project cache · recorded locally · read-only`}>
    <InstallRecording key={cache} records={cache === "Cold" ? coldInstall : warmInstall} />
  </Report>,
  args: { cache: "Cold" },
  argTypes: { cache: { control: "radio", options: ["Cold", "Warm"] } },
} satisfies Meta<{ cache: string }>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Cold: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fireEvent.input(canvas.getByRole("slider"), { target: { value: "1790" } });
    await expect(await canvas.findByText("24 / 50")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Previous event" }));
    await expect(await canvas.findByText("23 / 50")).toBeVisible();
  },
};

export const Warm: Story = {
  args: { cache: "Warm" },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("skipped")).toBeVisible();
  },
};
