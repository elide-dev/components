import type { Meta, StoryObj } from "@storybook/react-vite";
import { GitFork } from "../lib/icons";
import { expect, userEvent, within } from "storybook/test";
import { DependencyPathViewer } from "../components/dependency-path-viewer";
import { dependencies } from "./fixtures/investigation";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";

const meta = {
  title: "Software Engineering/Dependencies/Dependency paths", component: DependencyPathViewer, args: dependencies,
  decorators: [Story => <Report icon={GitFork} title="Why is Gson here?" subtitle="Resolved classpath · console 2.0"><Story /></Report>],
} satisfies Meta<typeof DependencyPathViewer>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Shared: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByText("Direct")).toHaveLength(2);
    await expect(canvas.getByText("Pinned by the platform")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "report-codec 3.2" }));
    await userEvent.click(canvas.getByText("Back"));
    await expect(canvas.getByText("com.google.code.gson:gson:2.13.1")).toBeVisible();
    releaseFocus();
  },
};

export const Cycle: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByRole("searchbox"), "gson");
    await userEvent.click(canvas.getByRole("button", { name: /Dependents \+/ }));
    await expect(canvas.getByText("Cycle")).toBeVisible();
    releaseFocus();
  },
};
