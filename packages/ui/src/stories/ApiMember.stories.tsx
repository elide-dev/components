import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { ApiMember } from "../components/doclet";
import { fullMember, longMember, member, pythonMember, typescriptMember } from "./fixtures/doclet";

const meta = {
  title: "Software Engineering/Docs/Doclet/ApiMember", component: ApiMember, args: { ...member, bordered: true, language: "jvm" },
  decorators: [Story => <div className="mx-auto max-w-[44rem]"><Story /></div>],
} satisfies Meta<typeof ApiMember>;
export default meta;
export const Overload: StoryObj<typeof meta> = {
  args: { defaultOpen: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("link", { name: "BuildPlan" })).toBeVisible();
  },
};
export const Collapsed: StoryObj<typeof meta> = {};

/** Every part a member can carry: scope tags, deprecation, typed and defaulted facts, exceptions and references. */
export const Complete: StoryObj<typeof meta> = {
  args: { ...fullMember, defaultOpen: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("null-marked")).toBeVisible();
    await expect(canvas.getByText("Deprecated for removal")).toBeVisible();
    await expect(canvas.getByText("unchecked")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "PlanCatalog.names()" })).toBeVisible();
  },
};

/** Without the border, for a member that sits in a list that already frames it. */
export const Unframed: StoryObj<typeof meta> = { args: { defaultOpen: true, bordered: false } };

/** A declaration too long for one line puts each parameter on its own line under the name, at the same type size. */
export const LongDeclaration: StoryObj<typeof meta> = {
  args: { ...longMember, defaultOpen: true },
  play: async ({ canvasElement }) => {
    const code = canvasElement.querySelector("header code")!;
    await expect(code).toHaveAttribute("data-stacked");
    await expect(code.querySelectorAll("[data-part=param]")).toHaveLength(4);
    // The annotations, type parameters and return type fold away so the name leads; focus opens them.
    await expect(code).toHaveAttribute("data-folded");
    await expect(code.querySelector("[data-part=lead]")).toHaveTextContent(/resolve\($/);
  },
};

/** The same structure carries a Python docstring: typed and keyword-only arguments, raises and a warning. */
export const Python: StoryObj<typeof meta> = {
  args: { ...pythonMember, defaultOpen: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTitle("Python")).toBeVisible();
    await expect(within(canvasElement).getAllByText("keyword-only")).toHaveLength(2);
  },
};
/** And a TypeScript declaration: optional parameters, unions and a promise result. */
export const TypeScript: StoryObj<typeof meta> = { args: { ...typescriptMember, defaultOpen: true } };

/** Collapsed, a long member is its name and as many parameter names as fit, with a mark for the rest. */
export const LongCollapsed: StoryObj<typeof meta> = {
  args: { ...longMember },
  play: async ({ canvasElement }) => {
    const code = canvasElement.querySelector("summary code")!;
    await expect(code.querySelector(":scope > [data-token=name]")).toHaveTextContent("resolve");
    // Names stay; what was written around them is behind the two marks.
    await expect(code.querySelectorAll(":scope > [data-token=param]")).toHaveLength(4);
    await expect(code.querySelector("[data-mark=rest] [data-full]")).toHaveTextContent(/throws IOException/);
    await expect(code.querySelector("[data-mark=list] [data-full]")).toHaveTextContent(/@Pattern/);
  },
};

/** A deprecated member takes the caution color on its whole frame, collapsed or open. */
export const DeprecatedCollapsed: StoryObj<typeof meta> = { args: { ...fullMember } };
