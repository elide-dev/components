import { coverageReport } from "@elide-dev/code-core/coverage";
import { ChartNoAxesColumn } from "lucide-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { CodeBlock } from "../components/code-block";
import { CoverageMeter } from "../components/coverage-meter";
import { StatStrip } from "../components/stat-strip";
import { Report } from "./software-engineering/Report";
import { compilerFiles } from "./fixtures/coverage";

const files = compilerFiles.map(({ path, ...counts }) => ({ label: path, ...counts }));

const meta = {
  title: "Software Engineering/Coverage/Line report",
  component: CoverageMeter,
  args: files[1]!,
} satisfies Meta<typeof CoverageMeter>;
export default meta;
type Story = StoryObj<typeof meta>;

export const SingleFile: Story = {};

export const ByFile: Story = {
  render: () => {
    const { summary } = coverageReport(compilerFiles);
    if (summary.kind !== "value") throw new Error("Expected measured compiler coverage");
    return (
      <Report icon={ChartNoAxesColumn} title="Line coverage" subtitle="Compiler · Unit tests">
        <StatStrip stats={[
          { label: "Coverage", value: `${100 * summary.fraction}%` },
          { label: "Covered lines", value: summary.covered },
          { label: "Missed lines", value: summary.missed },
        ]} />
        {files.map(file => <CoverageMeter key={file.label} {...file} />)}
        <details className="min-w-0 text-sm">
          <summary className="cursor-pointer font-medium">Inspect uncovered line in resolve.ts</summary>
          <CodeBlock filename="resolve.ts" lang="ts" startLine={40} lineLinks="coverage"
            code={'if (exists(local)) return local;\nreturn resolvePackage(name);'}
            insights={{ coverage: { 40: { hits: 8 }, 41: { hits: 0 } } }} />
        </details>
      </Report>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("92%")).toBeVisible();
    await expect(canvas.getByText("184")).toBeVisible();
    await expect(canvas.getByRole("meter", { name: "resolve.ts" }))
      .toHaveAttribute("aria-valuetext", "63 of 75 lines covered (84%)");
  },
};

export const MissingReport: Story = {
  args: { label: "Compiler", covered: null, total: null },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("meter")).toBeNull();
  },
};

export const EdgeCases: Story = {
  render: () => (
    <Report icon={ChartNoAxesColumn} title="Line coverage" subtitle="Partial upload">
      <CoverageMeter label="src/resolution/platforms/experimental/fallback-resolver.ts" covered={0} total={12} />
      <CoverageMeter label="types.d.ts" covered={0} total={0} />
      <CoverageMeter label="generated.ts" covered={null} total={null} />
    </Report>
  ),
};
