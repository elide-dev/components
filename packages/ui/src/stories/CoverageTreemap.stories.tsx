import { useState } from "react";
import { ChartNoAxesColumn } from "lucide-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { CoverageTreemap, type CoverageTreemapProps } from "../components/coverage-treemap";
import { SourceInspector, type SourceInspection } from "../components/source-inspector";
import { compilerFiles } from "./fixtures/coverage";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";

const excerpts: Record<string, Pick<SourceInspection, "code" | "startLine" | "marks" | "insights">> = {
  "resolve.ts": {
    code: 'if (exists(local)) return local;\nreturn resolvePackage(name);', startLine: 40,
    marks: [{ id: "miss", start: 41, end: 41, label: "Uncovered · 0 hits" }],
    insights: { coverage: { 40: { hits: 8 }, 41: { hits: 0 } } },
  },
  "parser.ts": {
    code: "if (!token) return null;", startLine: 8,
    marks: [{ id: "miss", start: 8, end: 8, label: "Uncovered · 0 hits" }],
    insights: { coverage: { 8: { hits: 0 } } },
  },
  "cache.ts": {
    code: "return cache.get(key);", startLine: 15,
    marks: [{ id: "hit", start: 15, end: 15, label: "Covered · 3 hits" }],
    insights: { coverage: { 15: { hits: 3 } } },
  },
};

function Explorer(props: CoverageTreemapProps) {
  const [inspection, setInspection] = useState<SourceInspection | null>(null);
  return (
    <Report icon={ChartNoAxesColumn} title="Line coverage" subtitle="Unit tests · Tile area shows executable lines">
      <SourceInspector inspection={inspection} id="coverage-source" backLabel="Back to coverage"
        onBack={() => setInspection(null)} onSelect={activeId => setInspection(s => s && { ...s, activeId })}>
        <CoverageTreemap {...props} onSelect={path => {
          const file = props.files.find(item => item.path === path)!;
          const excerpt = excerpts[path];
          if (excerpt) setInspection({
            ...excerpt, path, revision: "fixture-v1", lang: "ts", activeId: excerpt.marks[0].id,
            origin: `${path} · ${file.covered} / ${file.total} lines covered`,
          });
        }} />
      </SourceInspector>
    </Report>
  );
}

const meta = {
  title: "Software Engineering/Coverage/Treemap",
  component: CoverageTreemap,
  args: { files: compilerFiles, label: "Compiler" },
} satisfies Meta<typeof CoverageTreemap>;
export default meta;
type Story = StoryObj<typeof meta>;

export const ByFile: Story = {
  render: args => <Explorer {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("184 / 200 (92%)")).toBeVisible();
    for (const name of ["84% resolve.ts 63 / 75", "resolve.ts"]) {
      const button = canvas.getByRole("button", { name });
      button.focus();
      await userEvent.keyboard("{Enter}");
      await expect(canvasElement.querySelector("#coverage-source-L41")).toBeVisible();
      await userEvent.click(canvas.getByRole("button", { name: "Back to coverage" }));
      await expect(button).toHaveFocus();
      await expect(button).toHaveAttribute("aria-pressed", "true");
    }
    releaseFocus();
  },
};
export const CoverageRange: Story = {
  render: args => (
    <Report icon={ChartNoAxesColumn} title="Line coverage" subtitle="Tile area shows executable lines · Files ranked by missed lines">
      <CoverageTreemap {...args} />
    </Report>
  ),
  args: { files: [
    ...compilerFiles,
    { path: "emitter.ts", covered: 30, total: 60 },
    { path: "watch.ts", covered: 0, total: 48 },
    { path: "worker.ts", covered: 10, total: 40 },
    { path: "types.d.ts", covered: 0, total: 0 },
    { path: "generated.ts", covered: null, total: null },
  ] },
  play: async ({ canvasElement }) => {
    // Check the rendered palette in either theme, independent of CSS color syntax.
    const canvas = within(canvasElement);
    const context = document.createElement("canvas").getContext("2d")!;
    const pixel = (name: RegExp) => {
      const tile = canvas.getByRole("button", { name });
      context.fillStyle = getComputedStyle(tile).backgroundColor;
      context.fillRect(0, 0, 1, 1);
      return context.getImageData(0, 0, 1, 1).data;
    };
    const [red, orange, yellow, lime, green, emerald] =
      [/^0% /, /^25% /, /^50% /, /^84% /, /^96% /, /^100% /].map(pixel);
    await expect(red[0]).toBeGreaterThan(Math.max(red[1], red[2]));
    await expect(emerald[1]).toBeGreaterThan(Math.max(emerald[0], emerald[2]));
    await expect(new Set([red, orange, yellow, lime, green, emerald].map(String)).size).toBe(6);
  },
};

export const Directories: Story = {
  args: { files: [
    ...compilerFiles.map(file => ({ ...file, path: "src/" + file.path })),
    { path: "worker/pool.ts", covered: 8, total: 90 },
    { path: "worker/init.ts", covered: 0, total: 1 },
    { path: "types.d.ts", covered: 0, total: 0 },
    { path: "generated.ts", covered: null, total: null },
  ] },
};
