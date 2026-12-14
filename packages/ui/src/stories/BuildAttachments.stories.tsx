import type { Meta, StoryObj } from "@storybook/react-vite";
import { BuildAttachments } from "../components/doclet";
import { files } from "./fixtures/doclet";

const meta = {
  title: "Software Engineering/Docs/Doclet/BuildAttachments", component: BuildAttachments, args: { attachments: files },
  decorators: [Story => <div className="mx-auto max-w-[46rem]"><Story /></div>],
} satisfies Meta<typeof BuildAttachments>;
export default meta;
export const RuntimeKit: StoryObj<typeof meta> = {};
