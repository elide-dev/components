import type { Meta, StoryObj } from "@storybook/react-vite";
import { AnnotationBadge } from "../components/doclet";
import { annotation } from "./fixtures/doclet";

const meta = {
  title: "Software Engineering/Docs/Doclet/AnnotationBadge", component: AnnotationBadge, args: annotation,
} satisfies Meta<typeof AnnotationBadge>;
export default meta;
export const RuntimeKit: StoryObj<typeof meta> = {};
