import type { Meta, StoryObj } from "@storybook/react-vite";
import { userEvent } from "storybook/test";
import { NativeImageMetadata } from "../components/doclet";
import { native } from "./fixtures/doclet";

const meta = {
  title: "Software Engineering/Docs/Doclet/NativeImageMetadata", component: NativeImageMetadata, args: native,
} satisfies Meta<typeof NativeImageMetadata>;
export default meta;
export const RuntimeKit: StoryObj<typeof meta> = {
  play: async ({ canvasElement }) => { await userEvent.click(canvasElement.querySelector("summary")!); },
};
