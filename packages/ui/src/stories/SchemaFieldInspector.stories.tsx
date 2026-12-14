import type { Meta, StoryObj } from "@storybook/react-vite";
import { Braces } from "lucide-react";
import { expect, userEvent, within } from "storybook/test";
import { SchemaFieldInspector } from "../components/schema-field-inspector";
import { schemas } from "./fixtures/investigation";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";

const meta = {
  title: "Software Engineering/Docs/Schema fields", component: SchemaFieldInspector, args: schemas,
  decorators: [Story => <Report icon={Braces} title="SparklineProps" subtitle="Catalog schema · hypothetical v2 migration"><Story /></Report>],
} satisfies Meta<typeof SchemaFieldInspector>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Presence: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /reference/ }));
    await expect(canvas.getByText("Absent")).toBeVisible();
    await expect(canvas.getByText(/Explicit/)).toBeVisible();
    releaseFocus();
  },
};

export const Removed: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /className/ }));
    await expect(canvas.getByText("Unavailable")).toBeVisible();
    releaseFocus();
  },
};
