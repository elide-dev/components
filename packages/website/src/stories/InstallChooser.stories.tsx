import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { InstallChooser } from "../components/website-demos";
import { methods } from "./fixtures/website";

const meta = {
  title: "Website/Demos/InstallChooser",
  component: InstallChooser,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { label: "Install method", methods },
} satisfies Meta<typeof InstallChooser>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("tab", { name: "GitHub Actions" }));
    await expect(canvas.getByText("uses: elide-dev/setup-elide@v4")).toBeVisible();
  },
};

export const Preselected: Story = { args: { methods: methods.slice(2) } };
