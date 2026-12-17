import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { DocsCatalogSwitcher } from "../components/doclet";
import { switcher } from "./fixtures/doclet";

const meta = {
  title: "Software Engineering/Docs/Doclet/DocsCatalogSwitcher", component: DocsCatalogSwitcher, args: switcher,
} satisfies Meta<typeof DocsCatalogSwitcher>;
export default meta;
export const RuntimeKit: StoryObj<typeof meta> = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("link", { name: "Latest" })).toHaveAttribute("aria-current", "page");
    await expect(canvas.getByRole("link", { name: "Java" })).toHaveAttribute("aria-current", "page");
    await expect(canvas.getByRole("link", { name: "1.0" })).not.toHaveAttribute("aria-current");
  },
};
/** A catalog with one module offers only versions. */
export const VersionsOnly: StoryObj<typeof meta> = { args: { modules: [], currentModule: undefined } };
