import type { Meta, StoryObj } from "@storybook/react-vite";
import { ApiSignature } from "../components/doclet";
import { member } from "./fixtures/doclet";

const meta = {
  title: "Software Engineering/Docs/Doclet/ApiSignature", component: ApiSignature, args: { tokens: member.tokens },
} satisfies Meta<typeof ApiSignature>;
export default meta;
export const RuntimeKit: StoryObj<typeof meta> = {};
export const Compact: StoryObj<typeof meta> = { args: { compact: true } };
