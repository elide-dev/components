import type { Meta, StoryObj } from "@storybook/react-vite";
import { NullnessBadge } from "../components/doclet";
import { parameter } from "./fixtures/doclet";

const meta = {
  title: "Software Engineering/Docs/Doclet/NullnessBadge", component: NullnessBadge, args: parameter,
} satisfies Meta<typeof NullnessBadge>;
export default meta;
export const RuntimeKit: StoryObj<typeof meta> = {};
