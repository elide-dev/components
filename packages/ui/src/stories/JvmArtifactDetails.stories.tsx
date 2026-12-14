import type { Meta, StoryObj } from "@storybook/react-vite";
import { userEvent } from "storybook/test";
import { JvmArtifactDetails } from "../components/doclet";
import { jar } from "./fixtures/doclet";

const meta = {
  title: "Software Engineering/Docs/Doclet/JvmArtifactDetails", component: JvmArtifactDetails, args: jar,
  decorators: [Story => <div className="mx-auto max-w-[44rem]"><Story /></div>],
} satisfies Meta<typeof JvmArtifactDetails>;
export default meta;
export const Build: StoryObj<typeof meta> = {
  play: async ({ canvasElement }) => { await userEvent.click(canvasElement.querySelector("summary")!); },
};
