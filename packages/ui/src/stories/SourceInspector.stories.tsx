import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { SourceInspector, type SourceInspection } from "../components/source-inspector";

const source: SourceInspection = {
  path: "resolve.ts", revision: "e61c8af", lang: "ts", startLine: 37,
  origin: "Compiler unit tests · 63 / 75 lines covered",
  code: `export function resolve(name: string) {
  const local = join(root, name);

  if (exists(local)) return local;
  return resolvePackage(name);
}`,
  insights: {
    coverage: { 40: { hits: 8, branches: { covered: 1, total: 2 } }, 41: { hits: 0 } },
    profile: { total: 10, lines: { 40: { self: 3, total: 7 } } },
  },
  marks: [
    { id: "miss", start: 41, end: 41, label: "Uncovered · 0 hits" },
    { id: "branch", start: 40, end: 40, label: "1 of 2 branches · 8 hits · 3 self samples" },
    { id: "warning", start: 40, end: 41, label: "Check the fallback path", severity: "warning" },
  ],
  activeId: "miss",
};

function Example({ initial }: { initial: SourceInspection }) {
  const [inspection, setInspection] = useState<SourceInspection | null>(initial);
  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-border bg-card p-4 shadow-xs">
      <SourceInspector inspection={inspection} backLabel="Back to coverage" onBack={() => setInspection(null)}
        onSelect={activeId => setInspection({ ...initial, activeId })}>
        <button type="button" onClick={() => setInspection(initial)}>Inspect resolve.ts</button>
      </SourceInspector>
    </div>
  );
}

const meta = {
  title: "Software Engineering/Testing/Source inspector",
  component: SourceInspector,
  args: { inspection: source, onSelect: () => {}, onBack: () => {} },
  render: args => <Example initial={args.inspection!} />,
} satisfies Meta<typeof SourceInspector>;
export default meta;
type Story = StoryObj<typeof meta>;

export const MarkedRanges: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Next" }));
    await expect(canvas.getByText(/8 hits · 3 self samples/)).toBeVisible();
    await userEvent.keyboard("{Enter}");
    await expect(canvasElement.querySelectorAll('[data-decor="warning"]')).toHaveLength(2);
    await userEvent.click(canvas.getByRole("button", { name: "Previous" }));
    await userEvent.click(canvas.getByRole("button", { name: "Previous" }));
  },
};
export const MissingRevision: Story = { args: { inspection: { ...source, revision: null } } };
