import type { Meta, StoryObj } from "@storybook/react-vite";
import { Boxes } from "../lib/icons";
import { expect, userEvent, within } from "storybook/test";
import { BuildArtifactBrowser } from "../components/build-artifact-browser";
import { artifacts } from "./fixtures/navigation";
import { Report } from "./software-engineering/Report";
import { releaseFocus } from "./fixtures/focus";

const meta = {
  title: "Software Engineering/Build/Artifact browser", component: BuildArtifactBrowser, args: artifacts,
  decorators: [Story => <Report icon={Boxes} title="JVM artifacts" subtitle="Classes, archives and producing tasks"><Story /></Report>],
} satisfies Meta<typeof BuildArtifactBrowser>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Producer: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("treeitem", { name: "PlanCatalog.class" }));
    await userEvent.click(canvas.getByRole("button", { name: /runtime-kit.jar/ }));
    await expect(canvas.getByRole("link", { name: "runtime-kit.jar" })).toHaveAttribute("href", "./examples/runtime-kit.html#build-413-artifact-2");
    releaseFocus();
  },
};
export const Missing: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("treeitem", { name: "RuntimeKitMain.class" }));
    releaseFocus();
  },
};
