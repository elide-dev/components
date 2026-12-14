import type { Meta, StoryObj } from "@storybook/react-vite";
import { userEvent } from "storybook/test";
import { DocsCatalogSwitcher } from "../components/doclet";
import { switcher } from "./fixtures/doclet";

const meta = {
  title: "Software Engineering/Docs/Doclet/DocsCatalogSwitcher", component: DocsCatalogSwitcher, args: switcher,
} satisfies Meta<typeof DocsCatalogSwitcher>;
export default meta;
export const RuntimeKit: StoryObj<typeof meta> = {
  play: async ({ canvasElement }) => { await userEvent.click(canvasElement.querySelector("summary")!); },
};
