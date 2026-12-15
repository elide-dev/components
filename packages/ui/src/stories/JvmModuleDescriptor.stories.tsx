import type { Meta, StoryObj } from "@storybook/react-vite";
import { userEvent } from "storybook/test";
import { JvmModuleDescriptor } from "../components/doclet";
import { jar } from "./fixtures/doclet";

const meta = {
  title: "Software Engineering/Docs/Doclet/JvmModuleDescriptor", component: JvmModuleDescriptor, args: jar.modules[0]!,
} satisfies Meta<typeof JvmModuleDescriptor>;
export default meta;
export const RuntimeKit: StoryObj<typeof meta> = {
  play: async ({ canvasElement }) => { await userEvent.click(canvasElement.querySelector("summary")!); },
};
