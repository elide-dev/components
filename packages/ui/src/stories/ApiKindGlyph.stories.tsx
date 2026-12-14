import type { Meta, StoryObj } from "@storybook/react-vite";
import { ApiKindGlyph } from "../components/doclet";

const meta = {
  title: "Software Engineering/Docs/Doclet/ApiKindGlyph", component: ApiKindGlyph, args: { kind: "class" },
} satisfies Meta<typeof ApiKindGlyph>;
export default meta;
export const RuntimeKit: StoryObj<typeof meta> = {};
export const Kinds: StoryObj<typeof meta> = {
  render: () => <div className="grid gap-2">{["class", "record", "annotation", "enum", "interface", "exception"].map(kind =>
    <div key={kind} className="flex items-center gap-2 font-mono"><ApiKindGlyph kind={kind} />{kind}</div>)}</div>,
};
