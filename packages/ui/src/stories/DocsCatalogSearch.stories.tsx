import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { DocsCatalogSearch, DocsCatalogSwitcher } from "../components/doclet";

const meta = {
  title: "Software Engineering/Docs/Doclet catalog", component: DocsCatalogSearch,
  args: {
    label: "Search all modules", empty: "No matching declarations",
    entries: [
      { label: "find(String)", module: "runtime", kind: "method", href: "#find", summary: "Looks up a build plan." },
      { label: "PlanBuilder", module: "sdk", kind: "class", href: "#builder", summary: "Creates a plan." },
    ],
  },
} satisfies Meta<typeof DocsCatalogSearch>;
export default meta;
export const Search: StoryObj<typeof meta> = {
  render: args => <div className="mx-auto grid max-w-2xl gap-3">
    <DocsCatalogSwitcher label="Versions and modules" versions={[{ label: "2.0", href: "#v2" }, { label: "1.0", href: "#v1" }]}
      modules={[{ label: "Runtime", href: "#runtime" }, { label: "SDK", href: "#sdk" }]} />
    <DocsCatalogSearch {...args} />
  </div>,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByRole("searchbox"), "plan");
    await expect(canvas.getByText("Looks up a build plan.")).toBeVisible();
    await expect(canvas.getByText("Creates a plan.")).toBeVisible();
  },
};
