import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { ApiKindGlyph, ApiMember, NullnessBadge } from "../components/doclet";

const meta = {
  title: "Software Engineering/Docs/Doclet member", component: ApiMember,
  args: {
    anchor: "find(java.lang.String)",
    description: "Looks up a build plan by its stable identifier.",
    tokens: [
      { kind: "keyword", text: "public ", hiddenInSummary: true },
      { kind: "type", text: "BuildPlan", href: "#BuildPlan" },
      { kind: "name", text: " find" }, { kind: "punct", text: "(" },
      { kind: "type", text: "String" }, { kind: "param", text: " id", hiddenInSummary: true },
      { kind: "punct", text: ")" },
    ],
    annotations: [{ label: "Thread-safe", origin: "net.jcip.annotations.ThreadSafe" }],
    facts: [
      { label: "id", value: "Plan identifier", nullness: "Non-null", source: "@NullMarked on example.runtime" },
      { label: "Returns", value: "The matching plan, if any", nullness: "Nullable" },
    ],
  },
} satisfies Meta<typeof ApiMember>;
export default meta;
export const Overload: StoryObj<typeof meta> = {
  render: args => <div className="mx-auto grid max-w-2xl gap-3">
    <div className="flex flex-wrap items-center gap-2"><ApiKindGlyph kind="class" />PlanCatalog
      <NullnessBadge nullness="Non-null by default" source="org.jspecify.annotations.NullMarked" /></div>
    <ApiMember {...args} />
  </div>,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvasElement.querySelector("summary")!);
    await expect(canvas.getByRole("link", { name: "BuildPlan" })).toBeVisible();
  },
};
