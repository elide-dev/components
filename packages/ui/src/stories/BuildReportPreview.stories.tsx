import type { Meta, StoryObj } from "@storybook/react-vite";
import { BuildReportPreview } from "../components/doclet";
import { report } from "./fixtures/doclet";

const meta = {
  title: "Software Engineering/Docs/Doclet/BuildReportPreview", component: BuildReportPreview, args: report,
  decorators: [Story => <div className="mx-auto max-w-[46rem]"><Story /></div>],
} satisfies Meta<typeof BuildReportPreview>;
export default meta;
export const RuntimeKit: StoryObj<typeof meta> = {};
