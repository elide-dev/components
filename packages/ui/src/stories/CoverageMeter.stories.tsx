import { coverageReport } from "@elide-dev/code-core/coverage";
import { ChartNoAxesColumn } from "../lib/icons";
import type { CSSProperties } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { CodeBlock } from "../components/code-block";
import { CoverageMeter, CoverageMeterHeader } from "../components/coverage-meter";
import { Disclosure } from "../lib/disclosure";
import { CoverageSummary } from "../components/coverage-summary";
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

const thresholds = { low: 0.5, high: 0.9 };

export const ByFile: Story = {
  render: () => {
    const { summary } = coverageReport(compilerFiles);
    if (summary.kind !== "value") throw new Error("Expected measured compiler coverage");
    return (
      <Report icon={ChartNoAxesColumn} title="Coverage" subtitle="Compiler · Unit tests">
        <CoverageSummary label="Coverage" thresholds={thresholds} metrics={[
          { label: "Lines", covered: summary.covered, total: summary.total },
          { label: "Branches", covered: 61, total: 84 },
          { label: "Functions", covered: 17, total: 38 },
        ]} />
        <div className="grid gap-0.5" style={{ "--eld-coverage-scale": Math.max(...files.map(file => file.total ?? 0)) } as CSSProperties}>
          <CoverageMeterHeader />
          {files.map(file => <CoverageMeter key={file.label} {...file} thresholds={thresholds} />)}
        </div>
        <Disclosure summary="Inspect uncovered code">
          <CodeBlock filename="resolve.ts" lang="ts" startLine={40} lineLinks="coverage"
            code={'if (exists(local)) return local\nreturn resolvePackage(name)'}
            insights={{ coverage: { 40: { hits: 8 }, 41: { hits: 0 } } }} />
        </Disclosure>
      </Report>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("92")).toBeVisible();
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
