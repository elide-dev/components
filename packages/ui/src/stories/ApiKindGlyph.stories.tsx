import type { Meta, StoryObj } from "@storybook/react-vite";
import { ApiKindGlyph } from "../components/doclet";
import { entries } from "./fixtures/doclet";

const example = entries.find(entry => entry.kind === "exception")!;
const meta = {
  title: "Software Engineering/Docs/Doclet/ApiKindGlyph", component: ApiKindGlyph, args: { kind: example.kind },
} satisfies Meta<typeof ApiKindGlyph>;
export default meta;
export const RuntimeKit: StoryObj<typeof meta> = {
  render: args => <a className="inline-flex items-center gap-2 font-mono hover:underline" href={example.href}>
    <ApiKindGlyph {...args} />{example.label}
  </a>,
};
export const Kinds: StoryObj<typeof meta> = {
  render: () => <div className="grid gap-2">{["class", "record", "annotation", "enum", "interface", "exception"].map(kind =>
    <div key={kind} className="flex items-center gap-2 font-mono"><ApiKindGlyph kind={kind} />{kind}</div>)}</div>,
};
